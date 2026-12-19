import { MiddlewareHandler } from 'hono';
import { rateLimit, getClientIp, RateLimitResult } from '../utils/rate-limit';
import { logger } from '../utils/logger';
import { withSpan } from '../tracing';

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100,
  keyPrefix: 'api',
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 20,
  keyPrefix: 'auth',
});

// Translation catalogs are public and fetched on every admin/theme mount, so
// they get their own bucket below the general API limit.
const i18nTranslationsLimiter = rateLimit({
  windowMs: 60 * 1000,
  maxRequests: 60,
  keyPrefix: 'i18n',
});

export const rateLimitMiddleware: MiddlewareHandler = async (c, next) => {
  const path = c.req.path;
  const ip = getClientIp(c);
  const requestId = c.get('requestId');

  return withSpan(
    'ratelimit.check',
    { attributes: { 'okcms.ratelimit.scope': path.startsWith('/api/v1/auth/') ? 'auth' : 'api' } },
    async (span) => {
      const result: RateLimitResult = path.startsWith('/api/v1/auth/')
        ? authLimiter(ip)
        : path.startsWith('/api/v1/i18n/translations')
          ? i18nTranslationsLimiter(ip)
          : apiLimiter(ip);

      // Add rate limit headers
      c.header('X-RateLimit-Limit', String(result.total));
      c.header('X-RateLimit-Remaining', String(result.remaining));
      c.header('X-RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)));
      span.setAttribute('okcms.ratelimit.remaining', result.remaining);

      if (!result.allowed) {
        span.setAttribute('okcms.ratelimit.blocked', true);
        logger.warn('ratelimit.exceeded', 'Rate limit exceeded', {
          ip,
          path,
          requestId,
        });
        return c.json({
          error: 'Too many requests',
          retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000),
        }, 429);
      }

      await next();
    }
  );
};
