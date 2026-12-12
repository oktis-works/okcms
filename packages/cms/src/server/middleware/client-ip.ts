import { MiddlewareHandler } from 'hono';
import { trustProxy } from '../config';

declare module 'hono' {
  interface ContextVariableMap {
    clientIp: string;
  }
}

/**
 * Resolve the client IP once per request.
 *
 * - With a reverse proxy (`TRUST_PROXY`, the default) the forwarded headers win.
 * - Otherwise the socket address reported by the Bun server is used.
 *
 * This avoids every browser sharing a single `unknown` rate-limit bucket.
 */
export const clientIpMiddleware: MiddlewareHandler = async (c, next) => {
  let ip: string | undefined;

  if (trustProxy()) {
    ip =
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
      c.req.header('x-real-ip')?.trim();
  }

  if (!ip) {
    try {
      // Bun passes the server instance as the Hono `env` argument.
      const server = c.env as { requestIP?: (request: Request) => { address?: string } | null } | undefined;
      ip = server?.requestIP?.(c.req.raw)?.address;
    } catch {
      // requestIP is not available in every runtime (tests, adapters).
    }
  }

  c.set('clientIp', ip || '127.0.0.1');
  await next();
};
