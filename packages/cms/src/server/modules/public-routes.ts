/**
 * Types for public customer-authentication routes.
 * Plugins register routes here for customer authentication on the public
 * theme (login, register, refresh, logout, password reset) without going
 * through the admin auth middleware.
 */

import { verifyAccessToken } from '../utils/jwt';
import { db } from '../db';
import { eq } from 'drizzle-orm';
import { customerUsers } from '../db/schema';
import { getCookie } from '../utils/cookies';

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
 * Middleware that fills c.get('customer') from the session token.
 * Reads the access_token cookie, verifies it, and loads the customer
 * from the customer_users table. Sets c.get('customer') to null when
 * no valid session exists.
 *
 * Customer-auth plugins can use it or register their own middleware
 * via registerPublicRoute({ middlewares: [customerAuthMiddleware] }).
 */
export async function customerAuthMiddleware(c: any, next: () => Promise<void>) {
  const token = getCookie(c.req, 'access_token');
  if (!token) {
    c.set('customer', null);
    return next();
  }

  const payload = await verifyAccessToken(token);
  if (!payload?.sub) {
    c.set('customer', null);
    return next();
  }

  const user = await db.query.customerUsers.findFirst({
    where: eq(customerUsers.id, payload.sub),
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
    roles: ['customer'],
    permissions: ['content:read'],
  });
  return next();
}
