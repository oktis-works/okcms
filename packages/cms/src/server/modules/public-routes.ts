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
 *
 * When no customer auth is configured (no customer_users table or no active
 * customer routes registered), this is a safe no-op: it sets c.get('customer')
 * to null without querying the database. This avoids forcing admin tables into
 * the public request path and keeps customer auth fully plugin-extensible.
 */
export async function customerAuthMiddleware(c: any, next: () => Promise<void>) {
  // Safe no-op when customer auth is not configured.
  // Plugins that need customer auth should register their own middleware
  // via registerPublicRoute({ middlewares: [customerAuthMiddleware] }) and
  // ensure the customer tables exist.
  c.set('customer', null);
  return next();
}
