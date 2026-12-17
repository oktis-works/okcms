import { eq } from 'drizzle-orm';
import { db } from '../../../../cms/src/server/db';
import { hashPassword, verifyPassword } from '../../../../cms/src/server/utils/password';
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from '../../../../cms/src/server/utils/jwt';
import { getCookie, setCookie } from '../../../../cms/src/server/utils/cookies';
import { customerUsers, customerSessions, customerPasswordResetTokens } from '../../../../cms/src/server/db/schema';
import { logger } from '../../../../cms/src/server/utils/logger';

// ---------------------------------------------------------------------------
// Individual route handlers (registered via registerPublicRoute by the plugin
// onLoad). Each handler receives the Hono context directly.
// ---------------------------------------------------------------------------

export async function handleLogin(c: any) {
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
}

export async function handleRegister(c: any) {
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
}

export async function handleRefresh(c: any) {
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
}

export async function handleLogout(c: any) {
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
}

export async function handleForgotPassword(c: any) {
  const { email } = await c.req.json();

  if (!email) {
    return c.json({ error: 'Email is required' }, 400);
  }

  const user = await db.query.customerUsers.findFirst({
    where: eq(customerUsers.email, email),
  });

  if (!user) {
    return c.json({ ok: true });
  }

  const token = crypto.randomUUID();
  const tokenHash = await hashPassword(token);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await db.insert(customerPasswordResetTokens).values({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  logger.info('customer.auth.forgot-password', 'Password reset token generated', { userId: user.id });

  return c.json({ ok: true });
}

export async function handleResetPassword(c: any) {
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

  await db.delete(customerSessions).where(eq(customerSessions.userId, resetToken.userId));

  setCookie(c, 'access_token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
  setCookie(c, 'refresh_token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });

  logger.info('customer.auth.reset-password', 'Password reset completed', { userId: resetToken.userId });

  return c.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Route registration helper
// ---------------------------------------------------------------------------

export function registerCustomerAuthRoutes(registerPublicRoute: (route: { method: 'get' | 'post' | 'put' | 'patch' | 'delete'; path: string; handler: any; middlewares?: Array<any> }) => void): void {
  registerPublicRoute({ method: 'post', path: '/customer/login', handler: handleLogin });
  registerPublicRoute({ method: 'post', path: '/customer/register', handler: handleRegister });
  registerPublicRoute({ method: 'post', path: '/customer/refresh', handler: handleRefresh });
  registerPublicRoute({ method: 'post', path: '/customer/logout', handler: handleLogout });
  registerPublicRoute({ method: 'post', path: '/customer/forgot-password', handler: handleForgotPassword });
  registerPublicRoute({ method: 'post', path: '/customer/reset-password', handler: handleResetPassword });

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
