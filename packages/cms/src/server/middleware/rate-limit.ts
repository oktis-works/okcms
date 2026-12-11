import { MiddlewareHandler } from 'hono';
import { rateLimit, getClientIp, RateLimitResult } from '../utils/rate-limit';
import { logger } from '../utils/logger';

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

export const rateLimitMiddleware: MiddlewareHandler = async (c, next) => {
  const path = c.req.path;
  const ip = getClientIp(c);
  const requestId = c.get('requestId');

  let result: RateLimitResult;

  if (path.startsWith('/api/v1/auth/')) {
    result = authLimiter(ip);
  } else {
    result = apiLimiter(ip);
  }

  // Add rate limit headers
  c.header('X-RateLimit-Limit', String(result.total));
  c.header('X-RateLimit-Remaining', String(result.remaining));
  c.header('X-RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)));

  if (!result.allowed) {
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
};
