import { logger } from './logger';
import { trustProxy } from '../config';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();
const CLEANUP_INTERVAL = 60 * 1000; // 1 minute

// Cleanup expired entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt < now) {
      store.delete(key);
    }
  }
}, CLEANUP_INTERVAL);

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  total: number;
}

export function rateLimit(options: RateLimitOptions) {
  const { windowMs, maxRequests, keyPrefix = 'rl' } = options;

  return (key: string): RateLimitResult => {
    const fullKey = `${keyPrefix}:${key}`;
    const now = Date.now();
    const entry = store.get(fullKey);

    if (!entry || entry.resetAt < now) {
      const resetAt = now + windowMs;
      store.set(fullKey, { count: 1, resetAt });
      return {
        allowed: true,
        remaining: maxRequests - 1,
        resetAt,
        total: maxRequests,
      };
    }

    if (entry.count >= maxRequests) {
      logger.warn('ratelimit.exceeded', 'Rate limit exceeded', { key: fullKey, count: entry.count });
      return {
        allowed: false,
        remaining: 0,
        resetAt: entry.resetAt,
        total: maxRequests,
      };
    }

    entry.count++;
    return {
      allowed: true,
      remaining: maxRequests - entry.count,
      resetAt: entry.resetAt,
      total: maxRequests,
    };
  };
}

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5,
  keyPrefix: 'login',
});

export const apiRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100,
  keyPrefix: 'api',
});

/**
 * Prefer the IP resolved by `clientIpMiddleware` (socket address or trusted
 * proxy headers). Falls back to headers and finally to loopback so every
 * process still has a stable local bucket.
 */
interface ClientIpContext {
  get?: (key: string) => unknown;
  req?: { headers?: Headers; header?: (name: string) => string | undefined };
  headers?: Headers | { get?: (name: string) => string | undefined };
  header?: (name: string) => string | undefined;
}

export function getClientIp(c: any): string {
  const fromContext = c?.get?.('clientIp');
  if (typeof fromContext === 'string' && fromContext) return fromContext;

  const req = c?.req ?? c;

  if (trustProxy()) {
    const headers = req.headers ?? c.headers;
    const header = req.header ?? c.header;
    
    const forwarded = headers?.get?.('x-forwarded-for') || header?.('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();

    const realIp = headers?.get?.('x-real-ip') || header?.('x-real-ip');
    if (realIp) return realIp;
  }

  return '127.0.0.1';
}
