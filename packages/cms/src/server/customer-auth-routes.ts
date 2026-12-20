import { eq } from 'drizzle-orm';
import { db } from './db';
import { customerUsers, customerSessions, customerPasswordResetTokens } from './db/schema';
import { logger } from './utils/logger';
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from './utils/jwt';
import { hashPassword, verifyPassword } from './utils/password';
import { AUTH_COOKIES } from './utils/cookies';

function setCookieOnResponse(c: any, name: string, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === 'production';
  c.header('Set-Cookie', `${name}=${value}; httpOnly; secure=${secure}; sameSite=lax; path=/; maxAge=${maxAge}`, { append: true });
}

function deleteCookieOnResponse(c: any, name: string) {
  const secure = process.env.NODE_ENV === 'production';
  c.header('Set-Cookie', `${name}=; httpOnly; secure=${secure}; sameSite=lax; path=/; maxAge=0`, { append: true });
}

export function registerCustomerAuthRoutes(registerPublicRoute: (route: { method: 'get' | 'post' | 'put' | 'patch' | 'delete'; path: string; handler: any; middlewares?: Array<any> }) => void): void {
  async function handleLogin(c: any) {
    const { email, password } = await c.req.json();
    if (!email || !password) return c.json({ error: 'Email and password are required' }, 400);
    const user = await db.query.customerUsers.findFirst({ where: eq(customerUsers.email, email) });
    if (!user || user.status !== 'ACTIVE') return c.json({ error: 'Invalid credentials' }, 401);
    if (!(await verifyPassword(password, user.passwordHash))) return c.json({ error: 'Invalid credentials' }, 401);
    const accessToken = await signAccessToken({ sub: user.id, email: user.email, roles: ['customer'], permissions: ['content:read'] });
    const refreshToken = await signRefreshToken({ sub: user.id, email: user.email, roles: ['customer'], permissions: ['content:read'] });
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.insert(customerSessions).values({ id: crypto.randomUUID(), userId: user.id, token: refreshToken, type: 'customer', expiresAt });
    setCookieOnResponse(c, AUTH_COOKIES.ACCESS_TOKEN, accessToken, 15 * 60);
    setCookieOnResponse(c, AUTH_COOKIES.REFRESH_TOKEN, refreshToken, 7 * 24 * 60 * 60);
    return c.json({ accessToken, refreshToken, customer: { id: user.id, email: user.email, name: user.name, avatarUrl: user.avatarUrl, locale: user.locale, timezone: user.timezone, roles: ['customer'], permissions: ['content:read'] } });
  }

  async function handleRegister(c: any) {
    const { email, password, name, locale, timezone } = await c.req.json();
    if (!email || !password) return c.json({ error: 'Email and password are required' }, 400);
    const existing = await db.query.customerUsers.findFirst({ where: eq(customerUsers.email, email) });
    if (existing) return c.json({ error: 'Email already registered' }, 409);
    const passwordHash = await hashPassword(password);
    const [user] = await db.insert(customerUsers).values({ email, passwordHash, name: name ?? null, locale: locale ?? 'en', timezone: timezone ?? 'UTC', status: 'ACTIVE' }).returning();
    const accessToken = await signAccessToken({ sub: user.id, email: user.email, roles: ['customer'], permissions: ['content:read'] });
    const refreshToken = await signRefreshToken({ sub: user.id, email: user.email, roles: ['customer'], permissions: ['content:read'] });
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.insert(customerSessions).values({ id: crypto.randomUUID(), userId: user.id, token: refreshToken, type: 'customer', expiresAt });
    setCookieOnResponse(c, AUTH_COOKIES.ACCESS_TOKEN, accessToken, 15 * 60);
    setCookieOnResponse(c, AUTH_COOKIES.REFRESH_TOKEN, refreshToken, 7 * 24 * 60 * 60);
    return c.json({ accessToken, refreshToken, customer: { id: user.id, email: user.email, name: user.name, avatarUrl: user.avatarUrl, locale: user.locale, timezone: user.timezone, roles: ['customer'], permissions: ['content:read'] } }, 201);
  }

  async function handleRefresh(c: any) {
    const cookieHeader = c.req.header('cookie') || '';
    const match = cookieHeader.match(/refresh_token=([^;]+)/);
    if (!match) return c.json({ error: 'Refresh token required' }, 401);
    const payload = await verifyRefreshToken(match[1]);
    if (!payload?.sub) return c.json({ error: 'Invalid refresh token' }, 401);
    const session = await db.query.customerSessions.findFirst({ where: eq(customerSessions.token, match[1]) });
    if (!session || session.expiresAt < new Date() || session.type !== 'customer') return c.json({ error: 'Session expired' }, 401);
    const user = await db.query.customerUsers.findFirst({ where: eq(customerUsers.id, payload.sub) });
    if (!user || user.status !== 'ACTIVE') return c.json({ error: 'User not found or inactive' }, 401);
    await db.delete(customerSessions).where(eq(customerSessions.id, session.id));
    const newAccessToken = await signAccessToken({ sub: user.id, email: user.email, roles: ['customer'], permissions: ['content:read'] });
    const newRefreshToken = await signRefreshToken({ sub: user.id, email: user.email, roles: ['customer'], permissions: ['content:read'] });
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.insert(customerSessions).values({ id: crypto.randomUUID(), userId: user.id, token: newRefreshToken, type: 'customer', expiresAt: newExpiresAt });
    setCookieOnResponse(c, AUTH_COOKIES.ACCESS_TOKEN, newAccessToken, 15 * 60);
    setCookieOnResponse(c, AUTH_COOKIES.REFRESH_TOKEN, newRefreshToken, 7 * 24 * 60 * 60);
    return c.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  }

  async function handleLogout(c: any) {
    const cookieHeader = c.req.header('cookie') || '';
    const match = cookieHeader.match(/refresh_token=([^;]+)/);
    if (match) {
      await db.delete(customerSessions).where(eq(customerSessions.token, match[1]));
    }
    deleteCookieOnResponse(c, AUTH_COOKIES.ACCESS_TOKEN);
    deleteCookieOnResponse(c, AUTH_COOKIES.REFRESH_TOKEN);
    return c.json({ ok: true });
  }

  async function handleForgotPassword(c: any) {
    const { email } = await c.req.json();
    if (!email) return c.json({ error: 'Email is required' }, 400);
    const user = await db.query.customerUsers.findFirst({ where: eq(customerUsers.email, email) });
    if (!user) return c.json({ ok: true });
    const token = crypto.randomUUID();
    const tokenHash = await hashPassword(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await db.insert(customerPasswordResetTokens).values({ userId: user.id, tokenHash, expiresAt });
    return c.json({ ok: true });
  }

  async function handleResetPassword(c: any) {
    const { token, password } = await c.req.json();
    if (!token || !password) return c.json({ error: 'Token and password are required' }, 400);
    const resetToken = await db.query.customerPasswordResetTokens.findFirst({ where: eq(customerPasswordResetTokens.tokenHash, token) });
    if (!resetToken || resetToken.expiresAt < new Date() || resetToken.usedAt) return c.json({ error: 'Invalid or expired token' }, 401);
    const passwordHash = await hashPassword(password);
    await db.update(customerUsers).set({ passwordHash, updatedAt: new Date() }).where(eq(customerUsers.id, resetToken.userId));
    await db.update(customerPasswordResetTokens).set({ usedAt: new Date() }).where(eq(customerPasswordResetTokens.id, resetToken.id));
    await db.delete(customerSessions).where(eq(customerSessions.userId, resetToken.userId));
    deleteCookieOnResponse(c, AUTH_COOKIES.ACCESS_TOKEN);
    deleteCookieOnResponse(c, AUTH_COOKIES.REFRESH_TOKEN);
    return c.json({ ok: true });
  }

  registerPublicRoute({ method: 'post', path: '/customer/login', handler: handleLogin });
  registerPublicRoute({ method: 'post', path: '/customer/register', handler: handleRegister });
  registerPublicRoute({ method: 'post', path: '/customer/refresh', handler: handleRefresh });
  registerPublicRoute({ method: 'post', path: '/customer/logout', handler: handleLogout });
  registerPublicRoute({ method: 'post', path: '/customer/forgot-password', handler: handleForgotPassword });
  registerPublicRoute({ method: 'post', path: '/customer/reset-password', handler: handleResetPassword });
  logger.info('customer.auth.plugin', 'Customer auth routes registered', {
    routes: ['/customer/login', '/customer/register', '/customer/refresh', '/customer/logout', '/customer/forgot-password', '/customer/reset-password'],
  });
}
