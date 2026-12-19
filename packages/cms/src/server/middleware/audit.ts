import { MiddlewareHandler } from 'hono';
import { db } from '../db';
import { auditLogs } from '../db/schema';
import { logger } from '../utils/logger';
import { withSpan } from '../tracing';

const AUDIT_METHODS = ['POST', 'PUT', 'DELETE', 'PATCH'];
const AUDIT_PATHS = [
  '/api/v1/content',
  '/api/v1/users',
  '/api/v1/roles',
  '/api/v1/media',
  '/api/v1/settings',
  '/api/v1/themes',
  '/api/v1/plugins',
  '/api/v1/webhooks',
  '/api/v1/api-keys',
  '/api/v1/taxonomies',
  '/api/v1/menus',
  '/api/v1/field-groups',
];

export const auditMiddleware: MiddlewareHandler = async (c, next) => {
  const method = c.req.method;
  const path = c.req.path;
  const requestId = c.get('requestId');
  const user = c.get('user');

  // Only audit mutations on tracked paths
  if (!AUDIT_METHODS.includes(method) || !AUDIT_PATHS.some(p => path.startsWith(p))) {
    return next();
  }

  // Capture request body for audit
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    body = null;
  }

  const startTime = Date.now();

  try {
    await next();
  } finally {
    const duration = Date.now() - startTime;
    const status = c.res.status;
    const isError = status >= 400;

    // Determine entity type and ID from path
    const entityMatch = path.match(/\/api\/v1\/([^/]+)(?:\/([^/]+))?/);
    const entityType = entityMatch?.[1] || 'unknown';
    const entityId = entityMatch?.[2] || null;

    // Log audit entry
    try {
      await withSpan(
        'audit.write',
        { attributes: { 'okcms.audit.entity': entityType, 'http.request.method': method, 'http.response.status_code': status } },
        async () => {
          await db.insert(auditLogs).values({
            userId: user?.id || null,
            action: `${method} ${entityType}`,
            entityType,
            entityId,
            metadata: {
              method,
              path,
              status,
              duration,
              body: body ? JSON.parse(JSON.stringify(body)) : null,
              query: c.req.query(),
            },
            ipAddress: c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown',
            userAgent: c.req.header('user-agent') || 'unknown',
            requestId,
          });
        }
      );
    } catch (error) {
      logger.error('audit.log', 'Failed to write audit log', error as Error);
    }

    if (isError) {
      logger.warn('audit.operation', 'Operation failed', {
        entityType,
        entityId,
        method,
        path,
        status,
        duration,
        userId: user?.id,
        requestId,
      });
    }
  }
};