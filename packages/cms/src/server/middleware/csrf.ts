import { MiddlewareHandler } from 'hono';
import { getCsrfTokenFromRequest, validateCsrfToken } from '../utils/csrf';
import { logger } from '../utils/logger';

const MUTATION_METHODS = ['POST', 'PUT', 'DELETE', 'PATCH'];
const EXEMPT_PATHS = [
  '/api/v1/auth/login',
  '/api/v1/auth/logout',
  '/api/v1/auth/refresh',
  '/api/v1/auth/register',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/media/upload', // Multipart uploads handled separately
];

export const csrfMiddleware: MiddlewareHandler = async (c, next) => {
  const path = c.req.path;
  const method = c.req.method;

  // Skip CSRF for safe methods
  if (!MUTATION_METHODS.includes(method)) {
    return next();
  }

  // Skip for exempt paths
  if (EXEMPT_PATHS.some(p => path.startsWith(p))) {
    return next();
  }

  // Skip for multipart form data (file uploads)
  const contentType = c.req.header('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    return next();
  }

  // API key clients are not browsers and cannot hold CSRF tokens
  if (c.get('authType') === 'api_key') {
    return next();
  }

  const token = getCsrfTokenFromRequest(c.req);
  
  if (!token) {
    logger.warn('csrf.middleware', 'Missing CSRF token', { 
      path, 
      method, 
      requestId: c.get('requestId') 
    });
    return c.json({ error: 'CSRF token required' }, 403);
  }

  if (!validateCsrfToken(token)) {
    logger.warn('csrf.invalid', 'Invalid CSRF token', { 
      path, 
      method, 
      requestId: c.get('requestId') 
    });
    return c.json({ error: 'Invalid CSRF token' }, 403);
  }

  await next();
};