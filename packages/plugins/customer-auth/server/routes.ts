import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { db } from '@okcms/cms/server/db';
import { hashPassword, verifyPassword } from '@okcms/cms/server/utils/password';
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from '@okcms/cms/server/utils/jwt';
import { getCookie, setCookie } from '@okcms/cms/server/utils/cookies';
import { customerUsers, customerSessions, customerPasswordResetTokens } from '@okcms/cms/server/db/schema';
import { logger } from '@okcms/cms/server/utils/logger';

const customerAuth = new Hono();

// POST /customer/login
customerAuth.post('/login', async (c) => {
  const { email, password } = await c.req.json();

  if (!email || !password) {
    return c.json({ error: 'Email and password are required' }, 400);
  }

  const user = await db.query.customerUsers.findFirst({
    where: eq(customerUsers.email, email),
  });

  if (!user || user.status !== 'ACTIVE') {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const accessToken = await signAccessToken({
    sub: user.id,
    email: user.email,
    roles: ['customer'],
    permissions: ['content:read'],
  });
  const refreshToken = await signRefreshToken({
    sub: user.id,
    email: user.email,
    roles: ['customer'],
    permissions: ['content:read'],
  });

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.insert(customerSessions).values({
    userId: user.id,
    token: refreshToken,
    type: 'customer',
    expiresAt,
  });

  setCookie(c, 'access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });
  setCookie(c, 'refresh_token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });

  logger.info('customer.auth.login', 'Customer logged in', { userId: user.id });

  return c.json({
    accessToken,
    refreshToken,
    customer: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      locale: user.locale,
      timezone: user.timezone,
      roles: ['customer'],
      permissions: ['content:read'],
    },
  });
});

// POST /customer/register
customerAuth.post('/register', async (c) => {
  const { email, password, name, locale, timezone } = await c.req.json();

  if (!email || !password) {
    return c.json({ error: 'Email and password are required' }, 400);
  }

  const existing = await db.query.customerUsers.findFirst({
    where: eq(customerUsers.email, email),
  });

  if (existing) {
    return c.json({ error: 'Email already registered' }, 409);
  }

  const passwordHash = await hashPassword(password);

  const [user] = await db.insert(customerUsers).values({
    email,
    passwordHash,
    name: name ?? null,
    locale: locale ?? 'pt-BR',
    timezone: timezone ?? 'UTC',
    status: 'ACTIVE',
  }).returning();

  const accessToken = await signAccessToken({
    sub: user.id,
    email: user.email,
    roles: ['customer'],
    permissions: ['content:read'],
  });
  const refreshToken = await signRefreshToken({
    sub: user.id,
    email: user.email,
    roles: ['customer'],
    permissions: ['content:read'],
  });

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.insert(customerSessions).values({
    userId: user.id,
    token: refreshToken,
    type: 'customer',
    expiresAt,
  });

  setCookie(c, 'access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });
  setCookie(c, 'refresh_token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });

  logger.info('customer.auth.register', 'Customer registered', { userId: user.id });

  return c.json({
    accessToken,
    refreshToken,
    customer: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      locale: user.locale,
      timezone: user.timezone,
      roles: ['customer'],
      permissions: ['content:read'],
    },
  }, 201);
});

// POST /customer/refresh
customerAuth.post('/refresh', async (c) => {
  const refreshToken = getCookie(c.req, 'refresh_token');

  if (!refreshToken) {
    return c.json({ error: 'Refresh token required' }, 401);
  }

  const payload = await verifyRefreshToken(refreshToken);
  if (!payload?.sub) {
    return c.json({ error: 'Invalid refresh token' }, 401);
  }

  const session = await db.query.customerSessions.findFirst({
    where: eq(customerSessions.token, refreshToken),
  });

  if (!session || session.expiresAt < new Date() || session.type !== 'customer') {
    return c.json({ error: 'Session expired' }, 401);
  }

  const user = await db.query.customerUsers.findFirst({
    where: eq(customerUsers.id, payload.sub),
  });

  if (!user || user.status !== 'ACTIVE') {
    return c.json({ error: 'User not found or inactive' }, 401);
  }

  // Rotate refresh token
  await db.delete(customerSessions).where(eq(customerSessions.id, session.id));

  const newAccessToken = await signAccessToken({
    sub: user.id,
    email: user.email,
    roles: ['customer'],
    permissions: ['content:read'],
  });
  const newRefreshToken = await signRefreshToken({
    sub: user.id,
    email: user.email,
    roles: ['customer'],
    permissions: ['content:read'],
  });

  const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.insert(customerSessions).values({
    userId: user.id,
    token: newRefreshToken,
    type: 'customer',
    expiresAt: newExpiresAt,
  });

  setCookie(c, 'access_token', newAccessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });
  setCookie(c, 'refresh_token', newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });

  return c.json({
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  });
});

// POST /customer/logout
customerAuth.post('/logout', async (c) => {
  const refreshToken = getCookie(c.req, 'refresh_token');

  if (refreshToken) {
    await db.delete(customerSessions).where(eq(customerSessions.token, refreshToken));
  }

  setCookie(c, 'access_token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  setCookie(c, 'refresh_token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  return c.json({ ok: true });
});

// POST /customer/forgot-password
customerAuth.post('/forgot-password', async (c) => {
  const { email } = await c.req.json();

  if (!email) {
    return c.json({ error: 'Email is required' }, 400);
  }

  const user = await db.query.customerUsers.findFirst({
    where: eq(customerUsers.email, email),
  });

  // Always return success to prevent email enumeration
  if (!user) {
    return c.json({ ok: true });
  }

  const token = crypto.randomUUID();
  const tokenHash = await hashPassword(token);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db.insert(customerPasswordResetTokens).values({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  logger.info('customer.auth.forgot-password', 'Password reset token generated', { userId: user.id });

  return c.json({ ok: true });
});

// POST /customer/reset-password
customerAuth.post('/reset-password', async (c) => {
  const { token, password } = await c.req.json();

  if (!token || !password) {
    return c.json({ error: 'Token and password are required' }, 400);
  }

  const resetToken = await db.query.customerPasswordResetTokens.findFirst({
    where: eq(customerPasswordResetTokens.tokenHash, token),
  });

  if (!resetToken || resetToken.expiresAt < new Date() || resetToken.usedAt) {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }

  const passwordHash = await hashPassword(password);

  await db.update(customerUsers)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(customerUsers.id, resetToken.userId));

  await db.update(customerPasswordResetTokens)
    .set({ usedAt: new Date() })
    .where(eq(customerPasswordResetTokens.id, resetToken.id));

  // Invalidate all sessions for this user
  await db.delete(customerSessions).where(eq(customerSessions.userId, resetToken.userId));

  setCookie(c, 'access_token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
  setCookie(c, 'refresh_token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });

  logger.info('customer.auth.reset-password', 'Password reset completed', { userId: resetToken.userId });

  return c.json({ ok: true });
});

export function registerCustomerAuthRoutes(registerPublicRoute: (route: { method: 'get' | 'post' | 'put' | 'patch' | 'delete'; path: string; handler: any; middlewares?: Array<any> }) => void): void {
  const handler = (c: any) => customerAuth.fetch(c.req.raw as Request) as any;

  registerPublicRoute({ method: 'post', path: '/customer/login', handler });
  registerPublicRoute({ method: 'post', path: '/customer/register', handler });
  registerPublicRoute({ method: 'post', path: '/customer/refresh', handler });
  registerPublicRoute({ method: 'post', path: '/customer/logout', handler });
  registerPublicRoute({ method: 'post', path: '/customer/forgot-password', handler });
  registerPublicRoute({ method: 'post', path: '/customer/reset-password', handler });

  logger.info('customer.auth.plugin', 'Customer auth routes registered', {
    routes: [
      '/customer/login',
      '/customer/register',
      '/customer/refresh',
      '/customer/logout',
      '/customer/forgot-password',
      '/customer/reset-password',
    ],
  });
}
