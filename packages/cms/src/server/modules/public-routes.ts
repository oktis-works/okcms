import { Hono } from 'hono';
import type { ContextVariableMap } from 'hono';

/**
 * Types for public customer-authentication routes.
 * Plugins register routes here for customer authentication on the public
 * theme (login, register, refresh, logout, password reset) without going
 * through the admin auth middleware.
 */

export interface CustomerUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}

/**
 * Public route context - exposes the authenticated customer, when present.
 */
declare module 'hono' {
  interface ContextVariableMap {
    customer: CustomerUser | null;
    requestId: string;
  }
}

/**
 * Public route registry. Plugins call registerPublicRoute to add customer
 * authenticated routes to the public theme.
 */
export interface PublicRouteDefinition {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  handler: (c: any) => any;
  middlewares?: Array<any>;
}

const publicRoutes: PublicRouteDefinition[] = [];

/**
 * Registers a public customer route. Called by plugins during onLoad.
 */
export function registerPublicRoute(route: PublicRouteDefinition) {
  publicRoutes.push(route);
}

/**
 * Returns every registered public route.
 */
export function getPublicRoutes(): PublicRouteDefinition[] {
  return [...publicRoutes];
}

/**
 * Optional middleware that fills c.get('customer') from the session token.
 * Customer-auth plugins can use it or their own middleware.
 */
export async function customerAuthMiddleware(c: any, next: () => Promise<void>) {
  // Simple implementation: read the access_token cookie and validate it.
  const { getCookie } = await import('../utils/cookies');
  const { verifyAccessToken } = await import('../utils/jwt');
  const { db } = await import('../db');
  const { users, sessions } = await import('../db/schema');
  const { eq } = await import('drizzle-orm');

  const token = getCookie(c.req, 'access_token');
  if (!token) {
    c.set('customer', null);
    return next();
  }

  try {
    const payload = await verifyAccessToken(token);
    if (!payload) {
      c.set('customer', null);
      return next();
    }

    const session = await db.query.sessions.findFirst({
      where: eq(sessions.token, getCookie(c.req, 'refresh_token') || ''),
    });

    if (!session || session.expiresAt < new Date() || session.type !== 'customer') {
      c.set('customer', null);
      return next();
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.sub),
    });

    if (!user || user.status !== 'ACTIVE') {
      c.set('customer', null);
      return next();
    }

    c.set('customer', {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      locale: user.locale,
      timezone: user.timezone,
      roles: payload.roles || ['customer'],
      permissions: payload.permissions || ['content:read'],
    });
  } catch {
    c.set('customer', null);
  }

  return next();
}
