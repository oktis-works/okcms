import type { Plugin } from '../../../../cms/src/plugin-sdk';
import { registerCustomerAuthRoutes } from './routes';

export const slug = 'customer-auth';

export async function onLoad(api: {
  registerPublicRoute: (route: {
    method: 'get' | 'post' | 'put' | 'patch' | 'delete';
    path: string;
    handler: any;
    middlewares?: Array<any>;
  }) => void;
  log: (level: 'debug' | 'info' | 'warn' | 'error', context: string, message: string, data?: Record<string, unknown>) => void;
}): Promise<void> {
  // Register public customer auth routes (login, register, refresh, logout, password reset).
  // These are mounted by the CMS before the SSR catch-all so they work on the public theme.
  registerCustomerAuthRoutes(api.registerPublicRoute);

  api.log('info', 'customer-auth.plugin', 'Customer Auth plugin loaded', {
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

export default {
  slug,
  onLoad,
} as Plugin;
