import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { setAuthCookies, clearAuthCookies, getCookie, AUTH_COOKIES } from '../utils/cookies';
import { hashPassword, verifyPassword } from '../utils/password';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { generateCsrfToken } from '../utils/csrf';
import { loginRateLimit } from '../utils/rate-limit';
import { db } from '../db';
import { users, sessions, passwordResetTokens, userRoles, roles } from '../db/schema';
import { randomBytes, createHash } from 'crypto';
import { sendPasswordResetEmail } from '../services/mailer';
import { eq, sql } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { hasPermission } from '../middleware/auth';
import { fireWebhookEvent } from '../utils/webhook-events';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(255).optional(),
});

export const authRoutes = new Hono()
  // POST /api/v1/auth/login
  .post('/login', zValidator('json', loginSchema), async (c) => {
    const { email, password, rememberMe } = c.req.valid('json');
    const ip = c.get('clientIp') || '127.0.0.1';
    const requestId = c.get('requestId');

    // Rate limit by IP and email
    const ipResult = loginRateLimit(`ip:${ip}`);
    const emailResult = loginRateLimit(`email:${email}`);
    
    if (!ipResult.allowed || !emailResult.allowed) {
      logger.warn('auth.login.rate_limit', 'Login rate limit exceeded', { ip, email, requestId });
      return c.json({ error: 'Too many login attempts' }, 429);
    }

    // Find user
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (!user) {
      logger.warn('auth.login.failed', 'User not found', { email, requestId });
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Verify password
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      logger.warn('auth.login.failed', 'Invalid password', { userId: user.id, requestId });
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    if (user.status !== 'ACTIVE') {
      logger.warn('auth.login.blocked', 'Inactive user attempted login', { userId: user.id, requestId });
      return c.json({ error: 'Account deactivated' }, 403);
    }

    // Fetch roles and permissions
    const userWithRoles = await db.query.users.findFirst({
      where: eq(users.id, user.id),
      with: {
        userRoles: {
          with: {
            role: {
              with: {
                rolePermissions: {
                  with: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    const roles = userWithRoles?.userRoles.map(ur => ur.role.slug) || [];
    const permissionSet = new Set<string>();
    for (const ur of userWithRoles?.userRoles || []) {
      for (const rp of ur.role.rolePermissions) {
        permissionSet.add(`${rp.permission.resource}:${rp.permission.action}`);
      }
    }
    const permissions = Array.from(permissionSet);

    // Generate tokens
    const accessToken = await signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      permissions,
    });
    const refreshToken = await signRefreshToken({
      sub: user.id,
      email: user.email,
      roles,
      permissions,
    });
    const csrfToken = generateCsrfToken();

    const accessExpiryMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 15 * 60 * 1000;

    // Store refresh token in database
    await db.insert(sessions).values({
      userId: user.id,
      token: refreshToken,
      type: 'refresh',
      data: { roles, permissions },
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    // Update last login
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));

    // Set cookies
    setAuthCookies(c.res.headers, accessToken, refreshToken, csrfToken, accessExpiryMs);

    await fireWebhookEvent('user.login', { userId: user.id, email: user.email });
    logger.info('auth.login.success', 'User logged in', { userId: user.id, requestId });

    return c.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        locale: user.locale,
        timezone: user.timezone,
        roles,
        permissions,
      },
    });
  })

  // POST /api/v1/auth/logout
  .post('/logout', async (c) => {
    const refreshToken = getCookie(c.req, AUTH_COOKIES.REFRESH_TOKEN);
    const requestId = c.get('requestId');

    if (refreshToken) {
      await db.delete(sessions).where(eq(sessions.token, refreshToken));
    }

    clearAuthCookies(c.res.headers);

    logger.info('auth.logout', 'User logged out', { requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/auth/refresh
  .post('/refresh', async (c) => {
    const refreshToken = getCookie(c.req, AUTH_COOKIES.REFRESH_TOKEN);
    const requestId = c.get('requestId');

    if (!refreshToken) {
      return c.json({ error: 'No refresh token' }, 401);
    }

    // Verify refresh token
    const payload = await verifyRefreshToken(refreshToken);
    if (!payload) {
      clearAuthCookies(c.res.headers);
      return c.json({ error: 'Invalid refresh token' }, 401);
    }

    // Check if session exists in database
    const session = await db.query.sessions.findFirst({
      where: eq(sessions.token, refreshToken),
    });

    if (!session || session.expiresAt < new Date()) {
      clearAuthCookies(c.res.headers);
      return c.json({ error: 'Session expired' }, 401);
    }

    // Generate new tokens
    const newAccessToken = await signAccessToken({
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles,
      permissions: payload.permissions,
    });
    const newRefreshToken = await signRefreshToken({
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles,
      permissions: payload.permissions,
    });
    const csrfToken = generateCsrfToken();

    // Update session with new refresh token
    await db.update(sessions)
      .set({ token: newRefreshToken, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) })
      .where(eq(sessions.token, refreshToken));

    setAuthCookies(c.res.headers, newAccessToken, newRefreshToken, csrfToken, 15 * 60 * 1000);

    logger.info('auth.token.refresh', 'Tokens refreshed', { userId: payload.sub, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/auth/me
  .get('/me', async (c) => {
    const user = c.get('user');
    return c.json({ user });
  })

  // PATCH /api/v1/auth/me - Update the signed-in user's own profile
  .patch('/me', zValidator('json', z.object({
    name: z.string().min(1).max(255).optional(),
    avatarUrl: z.string().url().max(2048).nullable().optional(),
    locale: z.string().min(2).max(10).optional(),
    timezone: z.string().min(1).max(100).optional(),
  })), async (c) => {
    const current = c.get('user');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const [updated] = await db.update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, current.id))
      .returning();

    logger.info('auth.profile.updated', 'Profile updated', { userId: current.id, requestId });

    const { passwordHash: _, ...safeUser } = updated;
    return c.json({ user: { ...current, ...safeUser, passwordHash: undefined } });
  })

  // POST /api/v1/auth/me/password - Change the signed-in user's own password
  .post('/me/password', zValidator('json', z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8),
  })), async (c) => {
    const current = c.get('user');
    const { currentPassword, newPassword } = c.req.valid('json');
    const requestId = c.get('requestId');

    const record = await db.query.users.findFirst({ where: eq(users.id, current.id) });
    if (!record) {
      return c.json({ error: 'User not found' }, 404);
    }

    const valid = await verifyPassword(currentPassword, record.passwordHash);
    if (!valid) {
      return c.json({ error: 'Current password is invalid' }, 400);
    }

    const passwordHash = await hashPassword(newPassword);
    await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, current.id));

    logger.info('auth.password.changed', 'Password changed by the user', { userId: current.id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/auth/register
  // Public only while the instance has no users (bootstrap); afterwards it
  // requires a session with `users:write`.
  .post('/register', zValidator('json', registerSchema), async (c) => {
    const { email, password, name } = c.req.valid('json');
    const requestId = c.get('requestId');

    const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    const isFirstUser = Number(countRow?.count ?? 0) === 0;

    if (!isFirstUser) {
      const actor = c.get('user');
      if (!actor) return c.json({ error: 'Unauthorized' }, 401);
      if (!hasPermission(actor, 'users:write')) return c.json({ error: 'Forbidden' }, 403);
    }

    // Check if email exists
    const existing = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (existing) {
      return c.json({ error: 'Email already registered' }, 409);
    }

    const passwordHash = await hashPassword(password);

    const [newUser] = await db.insert(users).values({
      email,
      passwordHash,
      name,
      status: 'ACTIVE',
    }).returning();

    // The first user receives the admin role so the instance is usable.
    if (isFirstUser) {
      const adminRole = await db.query.roles.findFirst({
        where: eq(roles.slug, 'admin'),
      });
      if (adminRole) {
        await db.insert(userRoles).values({ userId: newUser.id, roleId: adminRole.id });
      }
    }

    logger.info('auth.register', 'User registered', { userId: newUser.id, requestId, isFirstUser });

    return c.json({
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
      },
    }, 201);
  })

  // POST /api/v1/auth/forgot-password
  .post('/forgot-password', zValidator('json', z.object({ email: z.string().email() })), async (c) => {
    const { email } = c.req.valid('json');
    const requestId = c.get('requestId');

    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    // Always return success to prevent email enumeration
    if (user) {
      const token = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(token).digest('hex');

      await db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });

      const adminUrl = process.env.APP_URL || 'http://localhost:3000';
      const resetUrl = `${adminUrl}/admin/reset-password?token=${token}`;
      const sent = await sendPasswordResetEmail(user.email, resetUrl);

      logger.info('auth.forgot_password', 'Password reset requested', {
        userId: user.id,
        requestId,
        emailSent: sent,
      });

      return c.json({
        success: true,
        ...(process.env.EXPOSE_RESET_TOKEN === 'true' ? { resetToken: token } : {}),
      });
    }

    return c.json({ success: true });
  })

  // POST /api/v1/auth/reset-password
  .post('/reset-password', zValidator('json', z.object({
    token: z.string(),
    password: z.string().min(8),
  })), async (c) => {
    const { token, password } = c.req.valid('json');
    const requestId = c.get('requestId');

    const tokenHash = createHash('sha256').update(token).digest('hex');

    const record = await db.query.passwordResetTokens.findFirst({
      where: eq(passwordResetTokens.tokenHash, tokenHash),
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return c.json({ error: 'Invalid or expired reset token' }, 400);
    }

    const passwordHash = await hashPassword(password);

    await db.update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, record.userId));

    await db.update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, record.id));

    // Invalidate every active session for this user
    await db.delete(sessions).where(eq(sessions.userId, record.userId));

    logger.info('auth.reset_password', 'Password reset completed', { userId: record.userId, requestId });

    return c.json({ success: true });
  });