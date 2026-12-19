import { MiddlewareHandler } from 'hono';
import { verifyAccessToken } from '../utils/jwt';
import { getCookie } from '../utils/cookies';
import { logger } from '../utils/logger';
import { db } from '../db';
import { users, apiKeys, apiKeyLogs } from '../db/schema';
import { eq, and, isNull, sql } from 'drizzle-orm';
import { addSpanAttributes, withSpan } from '../tracing';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  status: string;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}

declare module 'hono' {
  interface ContextVariableMap {
    user: AuthUser;
    requestId: string;
    traceId: string;
    authType: 'session' | 'api_key';
  }
}

const PUBLIC_PATHS = [
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/i18n/translations',
  '/api/v1/i18n/webhooks/weblate',
  '/api/v1/settings/groups/public',
];

async function buildAuthUser(userId: string): Promise<AuthUser | null> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      status: true,
      locale: true,
      timezone: true,
    },
    with: {
      userRoles: {
        with: {
          role: {
            with: {
              rolePermissions: {
                with: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user) return null;

  const roles = user.userRoles.map((ur) => ur.role.slug);
  const permissionSet = new Set<string>();
  for (const ur of user.userRoles) {
    for (const rp of ur.role.rolePermissions) {
      permissionSet.add(`${rp.permission.resource}:${rp.permission.action}`);
    }
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    status: user.status,
    locale: user.locale,
    timezone: user.timezone,
    roles,
    permissions: Array.from(permissionSet),
  };
}

async function authenticateApiKey(rawKey: string): Promise<AuthUser | null> {
  const keyPrefix = rawKey.slice(0, 14);

  const record = await db.query.apiKeys.findFirst({
    where: and(eq(apiKeys.keyPrefix, keyPrefix), isNull(apiKeys.revokedAt)),
  });

  if (!record) return null;

  if (record.expiresAt && record.expiresAt < new Date()) {
    logger.warn('auth.apikey.expired', 'API key expired', { keyId: record.id });
    return null;
  }

  let valid = false;
  try {
    valid = await Bun.password.verify(rawKey, record.keyHash);
  } catch {
    valid = false;
  }

  if (!valid) return null;

  await db
    .update(apiKeys)
    .set({ useCount: sql`${apiKeys.useCount} + 1`, lastUsedAt: new Date() })
    .where(eq(apiKeys.id, record.id));

  return buildAuthUser(record.userId);
}

export const authMiddleware: MiddlewareHandler = (c, next) =>
  withSpan('auth.authenticate', {}, async (span) => {
  const path = c.req.path;

  // Skip auth for public paths. `/auth/register` is public only for the
  // first-user bootstrap; the route decides whether the caller needs a
  // session + `users:write` permission.
  if (PUBLIC_PATHS.some((p) => path.startsWith(p))) {
    span.setAttribute('okcms.auth.result', 'public');
    if (path.startsWith('/api/v1/auth/register')) {
      const token = getCookie(c.req, 'access_token');
      if (token) {
        const payload = await verifyAccessToken(token);
        if (payload) {
          const existing = await buildAuthUser(payload.sub);
          if (existing?.status === 'ACTIVE') c.set('user', existing);
        }
      }
    }
    return next();
  }

  // API key authentication (X-API-Key header or Bearer okcms_ token)
  const headerKey = c.req.header('X-API-Key');
  const bearer = c.req.header('Authorization')?.replace(/^Bearer\s+/i, '');
  const rawApiKey = headerKey || (bearer?.startsWith('okcms_') ? bearer : undefined);

  if (rawApiKey) {
    const apiUser = await authenticateApiKey(rawApiKey);

    if (!apiUser) {
      span.setAttribute('okcms.auth.result', 'invalid_api_key');
      logger.warn('auth.middleware', 'Invalid API key', { path, requestId: c.get('requestId') });
      return c.json({ error: 'Invalid API key' }, 401);
    }

    if (apiUser.status !== 'ACTIVE') {
      span.setAttribute('okcms.auth.result', 'inactive');
      return c.json({ error: 'Account deactivated' }, 403);
    }

    c.set('user', apiUser);
    c.set('authType', 'api_key');
    span.setAttribute('okcms.auth.result', 'ok');
    span.setAttribute('okcms.auth.type', 'api_key');
    await next();

    // Fire-and-forget usage log
    try {
      const record = await db.query.apiKeys.findFirst({
        where: eq(apiKeys.keyPrefix, rawApiKey.slice(0, 14)),
        columns: { id: true },
      });
      if (record) {
        await db.insert(apiKeyLogs).values({
          apiKeyId: record.id,
          endpoint: `${c.req.method} ${path}`.slice(0, 200),
          statusCode: c.res.status,
        });
      }
    } catch {
      // logging is best-effort
    }
    return;
  }

  const accessToken = getCookie(c.req, 'access_token');

  if (!accessToken) {
    span.setAttribute('okcms.auth.result', 'no_token');
    logger.warn('auth.middleware', 'No access token', { path, requestId: c.get('requestId') });
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const payload = await verifyAccessToken(accessToken);

  if (!payload) {
    span.setAttribute('okcms.auth.result', 'invalid_token');
    logger.warn('auth.middleware', 'Invalid access token', { path, requestId: c.get('requestId') });
    return c.json({ error: 'Invalid or expired token' }, 401);
  }

  const authUser = await buildAuthUser(payload.sub);

  if (!authUser) {
    span.setAttribute('okcms.auth.result', 'user_not_found');
    logger.warn('auth.middleware', 'User not found', { userId: payload.sub, requestId: c.get('requestId') });
    return c.json({ error: 'User not found' }, 401);
  }

  if (authUser.status !== 'ACTIVE') {
    span.setAttribute('okcms.auth.result', 'inactive');
    logger.warn('auth.middleware', 'Inactive user', { userId: authUser.id, requestId: c.get('requestId') });
    return c.json({ error: 'Account deactivated' }, 403);
  }

  c.set('user', authUser);
  c.set('authType', 'session');
  span.setAttribute('okcms.auth.result', 'ok');
  span.setAttribute('okcms.auth.type', 'session');
  await next();
  });

export function hasPermission(user: AuthUser, permission: string): boolean {
  return user.permissions.includes(permission) || user.roles.includes('admin');
}

export function requirePermission(permission: string): MiddlewareHandler {
  return async (c, next) => {
    const user = c.get('user');
    if (!hasPermission(user, permission)) {
      addSpanAttributes({ 'okcms.auth.result': 'forbidden', 'okcms.auth.permission': permission });
      logger.warn('auth.forbidden', 'Permission denied', {
        userId: user.id,
        permission,
        requestId: c.get('requestId'),
      });
      return c.json({ error: 'Forbidden' }, 403);
    }
    await next();
  };
}

export function requireRole(role: string): MiddlewareHandler {
  return async (c, next) => {
    const user = c.get('user');
    if (!user.roles.includes(role)) {
      addSpanAttributes({ 'okcms.auth.result': 'forbidden', 'okcms.auth.role': role });
      logger.warn('auth.forbidden', 'Role required', {
        userId: user.id,
        role,
        requestId: c.get('requestId'),
      });
      return c.json({ error: 'Forbidden' }, 403);
    }
    await next();
  };
}
