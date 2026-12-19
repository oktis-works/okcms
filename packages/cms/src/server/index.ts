import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { prettyJSON } from 'hono/pretty-json';
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { logger } from './utils/logger';
import { authMiddleware } from './middleware/auth';
import { csrfMiddleware } from './middleware/csrf';
import { rateLimitMiddleware } from './middleware/rate-limit';
import { auditMiddleware } from './middleware/audit';
import { clientIpMiddleware } from './middleware/client-ip';
import { apiRoutes } from './modules/api';
import { staticRoutes } from './modules/static';
import { ssrRoutes } from './modules/ssr';
import { getPublicRoutes } from './modules/public-routes';
import { startJobs, stopJobs } from './jobs';
import { db, testConnection } from './db';
import { applyRuntimeSettings } from './services/settings';
import { loadActivePlugins } from './plugins/loader';
import { closePool } from './db';
import { registerCustomerAuthRoutes } from './customer-auth-routes';
import { corsOrigins, isProduction, mailTransport } from './config';
import { startThemeWatcher } from './theme-runtime';
import { startAutoPersist, createCollaborationWebSocketHandler, authorizeCollaborationAccess } from './collaboration';
import { recordRequest, recordWs, renderMetrics } from './utils/metrics';
import { buildOpenApiDocument } from './openapi';
import { SpanKind, SpanStatusCode } from '@opentelemetry/api';
import {
  currentTraceContext,
  extractTraceContext,
  initTracing,
  injectTraceContext,
  normalizeRoute,
  parseTraceparent,
  shutdownTracing,
  withSpan,
} from './tracing';

const app = new Hono();

const allowedOrigins = corsOrigins();

// Global middleware
app.use('*', prettyJSON());
app.use('*', cors({
  origin: (origin) => {
    if (!origin) return allowedOrigins[0];
    return allowedOrigins.includes(origin) ? origin : undefined;
  },
  credentials: true,
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Preview-Token', 'X-API-Key'],
  exposeHeaders: ['Set-Cookie'],
}));

// Apply baseline browser hardening to every response. CSP remains configurable
// because installed themes and plugins may need additional trusted origins.
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (isProduction()) {
    const contentSecurityPolicy = process.env.OKCMS_CSP || [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "img-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "connect-src 'self' https: wss:",
      "font-src 'self' data: https:",
    ].join('; ');
    c.header('Content-Security-Policy', contentSecurityPolicy);
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (c.req.method === 'GET' && c.req.path.startsWith('/api/v1/')) {
    const maxAge = Number.parseInt(process.env.OKCMS_API_CACHE_SECONDS || '0', 10);
    c.header('Cache-Control', maxAge > 0
      ? `private, max-age=${maxAge}, must-revalidate`
      : 'no-store');
  }
});

// Resolve the client IP before anything that rate-limits or audits requests.
app.use('*', clientIpMiddleware);

// Request logging and root HTTP span
app.use('*', async (c, next) => {
  const start = Date.now();
  const requestId = crypto.randomUUID();
  const method = c.req.method;
  const incomingTrace = c.req.header('traceparent');
  const parsedIncoming = parseTraceparent(incomingTrace);
  const initialRoute = normalizeRoute(c.req.path);

  await withSpan(
    `${method} ${initialRoute}`,
    {
      kind: SpanKind.SERVER,
      context: parsedIncoming
        ? extractTraceContext({ traceparent: incomingTrace, tracestate: c.req.header('tracestate') })
        : undefined,
      attributes: {
        'http.request.method': method,
        'http.route': initialRoute,
        'okcms.request_id': requestId,
      },
    },
    async (span) => {
      c.set('requestId', requestId);
      c.set('traceId', parsedIncoming?.traceId ?? requestId.replaceAll('-', '').slice(0, 32));

      try {
        await next();
      } finally {
        const duration = Date.now() - start;
        const matchedRoute = typeof (c.req as any).routePath === 'string' ? (c.req as any).routePath : undefined;
        const routeTemplate = normalizeRoute(c.req.path, matchedRoute);
        span.updateName(`${method} ${routeTemplate}`);
        span.setAttribute('http.route', routeTemplate);
        span.setAttribute('http.response.status_code', c.res.status);
        span.setAttribute('okcms.duration_ms', duration);
        if (c.res.status >= 500) {
          span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${c.res.status}` });
        }

        const traceId = currentTraceContext()?.traceId ?? c.get('traceId');
        c.set('traceId', traceId);
        logger.info('http.request', `${method} ${c.req.path}`, {
          status: c.res.status,
          duration,
          requestId,
          traceId,
          ip: c.get('clientIp'),
          userAgent: c.req.header('user-agent'),
        });
        if (c.req.path !== '/metrics') {
          recordRequest(method, routeTemplate, c.res.status, duration);
        }
        c.header('X-Request-ID', requestId);
        c.header('X-Trace-ID', traceId);
      }
    }
  );
});

// Rate limiting
app.use('/api/v1/*', rateLimitMiddleware);

// Auth middleware for protected routes
app.use('/api/v1/*', authMiddleware);

// CSRF protection for mutations
app.use('/api/v1/*', csrfMiddleware);

// Audit logging
app.use('/api/v1/*', auditMiddleware);

// Health check (before the SSR catch-all, otherwise it renders a page)
app.get('/health', (c) =>
  withSpan('health.check', { attributes: { 'okcms.health.kind': 'liveness' } }, () =>
    c.json({ status: 'ok', timestamp: new Date().toISOString() })
  )
);
app.get('/health/ready', (c) =>
  withSpan('health.check', { attributes: { 'okcms.health.kind': 'readiness' } }, async () => {
    try {
      await testConnection();
      return c.json({ status: 'ready', database: 'ok', timestamp: new Date().toISOString() });
    } catch {
      return c.json({ status: 'not_ready', database: 'unavailable', timestamp: new Date().toISOString() }, 503);
    }
  })
);
app.get('/metrics', (c) => c.body(renderMetrics(), 200, { 'Content-Type': 'text/plain; version=0.0.4' }));
app.get('/api/openapi.json', (c) => c.json(buildOpenApiDocument()));

// Mount routes
app.route('/api/v1', apiRoutes);
app.route('/', staticRoutes);

app.route('/', ssrRoutes);

// 404 handler
app.notFound((c) => c.json({ error: 'Not found' }, 404));

// Error handler
app.onError((err, c) => {
  logger.fatal('http.error', 'Unhandled error', err, {
    path: c.req.path,
    method: c.req.method,
    requestId: c.get('requestId'),
    traceId: currentTraceContext()?.traceId ?? c.get('traceId'),
  });
  return c.json({ error: 'Internal server error' }, 500);
});

// Start server
const port = parseInt(process.env.PORT || '3000', 10);

async function ensureSitemaps(): Promise<void> {
  const dir = resolve(process.env.SITEMAP_STORAGE_DIR || './storage/sitemaps');
  if (existsSync(join(dir, 'robots.txt')) && existsSync(join(dir, 'sitemap-index.xml'))) {
    return;
  }

  try {
    const { generateSitemaps } = await import('./modules/seo');
    await generateSitemaps();
    logger.info('seo.sitemap.bootstrap', 'Initial sitemaps generated', { dir });
  } catch (error) {
    logger.warn('seo.sitemap.bootstrap', 'Could not generate initial sitemaps', {
      error: (error as Error).message,
    });
  }
}

function validateProductionConfig(): void {
  if (!isProduction()) return;

  if (mailTransport() === 'http' && !process.env.RESEND_API_KEY) {
    throw new Error(
      'RESEND_API_KEY is required in production. Set MAIL_TRANSPORT=log to explicitly disable e-mail delivery.'
    );
  }

  if (!process.env.APP_URL) {
    logger.warn('config', 'APP_URL is not set; using http://localhost:3000 for links, cookies and sitemaps');
  }
}

async function start(options: { skipJobs?: boolean; skipSitemaps?: boolean } = {}) {
  const { skipJobs = false, skipSitemaps = false } = options;
  const bootStarted = Date.now();

  const timed = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    const stepStarted = Date.now();
    try {
      const result = await withSpan(`server.${name}`, { kind: SpanKind.INTERNAL }, () => fn());
      logger.info('server.timing', `${name} completed in ${Date.now() - stepStarted}ms`);
      return result;
    } catch (error) {
      logger.warn('server.timing', `${name} failed after ${Date.now() - stepStarted}ms`, {
        error: (error as Error).message,
      });
      throw error;
    }
  };

  try {
    if (initTracing()) {
      logger.info('tracing.started', 'OpenTelemetry tracing enabled');
    }
    validateProductionConfig();

    // Test database connection
    const dbConnected = await timed('testConnection', testConnection);
    if (!dbConnected) {
      throw new Error('Database connection failed');
    }
    logger.info('db.connection', 'Database connected successfully');

    // Apply persisted settings (storage drivers, etc.)
    await timed('applyRuntimeSettings', applyRuntimeSettings);

    // Load enabled plugins and their hooks
    await timed('loadActivePlugins', loadActivePlugins);

    // Wrap public/customer route handlers so each has a named span inside the
    // HTTP request span without exposing credentials.
    const wrapRouteHandler = (routePath: string, method: string, handler: any) => {
      const kind = routePath.startsWith('/customer/') ? 'customer.auth' : 'plugin.public_route';
      return (c: any) =>
        withSpan(
          kind,
          { attributes: { 'http.route': routePath, 'http.request.method': method.toUpperCase() } },
          () => handler(c)
        );
    };

    // Mount public customer auth routes registered by plugins via registerPublicRoute.
    // Must be mounted after plugins are loaded so their routes are available.
    for (const route of getPublicRoutes()) {
      const middlewares = route.middlewares ?? [];
      const path = route.path as any;
      const handler = wrapRouteHandler(route.path, route.method, route.handler);
      switch (route.method) {
        case 'get':
          app.get(path, ...middlewares, handler);
          break;
        case 'post':
          app.post(path, ...middlewares, handler);
          break;
        case 'put':
          app.put(path, ...middlewares, handler);
          break;
        case 'patch':
          app.patch(path, ...middlewares, handler);
          break;
        case 'delete':
          app.delete(path, ...middlewares, handler);
          break;
      }
    }

    // Built-in customer auth routes (fallback for plugin system compatibility).
    // These provide /customer/login, /customer/register, /customer/refresh,
    // /customer/logout, /customer/forgot-password, /customer/reset-password
    // for public themes without requiring a separate backend.
    registerCustomerAuthRoutes((route: { method: string; path: string; handler: any; middlewares?: Array<any> }) => {
      const middlewares = route.middlewares ?? [];
      const path = route.path as any;
      const handler = wrapRouteHandler(route.path, route.method, route.handler);
      switch (route.method) {
        case 'get':
          app.get(path, ...middlewares, handler);
          break;
        case 'post':
          app.post(path, ...middlewares, handler);
          break;
        case 'put':
          app.put(path, ...middlewares, handler);
          break;
        case 'patch':
          app.patch(path, ...middlewares, handler);
          break;
        case 'delete':
          app.delete(path, ...middlewares, handler);
          break;
      }
    });

    // Development: keep theme bundles in sync with their sources.
    startThemeWatcher();

    const collaborationWsHandler = createCollaborationWebSocketHandler();

    // Start HTTP server with WebSocket support
    // We handle collaboration WebSocket upgrades in the fetch handler
    const server = Bun.serve({
      fetch: async (request: Request) => {
        // Check for WebSocket upgrade for collaboration
        const url = new URL(request.url);
        if (url.pathname.startsWith('/api/v1/collaboration/')) {
          const upgradeHeader = request.headers.get('upgrade');
          if (upgradeHeader === 'websocket') {
            const contentId = url.pathname.replace('/api/v1/collaboration/', '');
            // Upgrades bypass Hono middleware, so the span starts here.
            return withSpan(
              'collaboration.upgrade',
              {
                kind: SpanKind.SERVER,
                attributes: {
                  'http.request.method': request.method,
                  'http.route': '/api/v1/collaboration/:id',
                  'okcms.collab.content_id': contentId,
                },
              },
              async (span) => {
                // Verify authentication
                const token = url.searchParams.get('token') || request.headers.get('cookie')?.split(';').find(c => c.trim().startsWith('access_token='))?.split('=')[1];
                if (!token) {
                  span.setAttribute('okcms.auth.result', 'missing_token');
                  recordWs('upgrade_unauthorized');
                  return new Response('Unauthorized', { status: 401 });
                }

                const authorized = await withSpan('collaboration.authorize', () =>
                  authorizeCollaborationAccess(token)
                );
                if (!authorized) {
                  span.setAttribute('okcms.auth.result', 'forbidden');
                  recordWs('upgrade_forbidden');
                  return new Response('Forbidden', { status: 403 });
                }

                // Upgrade to WebSocket with contentId and trace context in data
                const carrier = injectTraceContext({});
                const success = server.upgrade(request, {
                  data: { contentId, traceparent: carrier.traceparent },
                });
                if (success) {
                  recordWs('upgrade');
                  return undefined; // Upgrade successful, Bun handles the rest
                }
                span.setStatus({ code: SpanStatusCode.ERROR, message: 'WebSocket upgrade failed' });
                return new Response('Upgrade failed', { status: 500 });
              }
            );
          }
        }
        // Regular HTTP request
        return app.fetch(request);
      },
      port,
      hostname: '0.0.0.0',
      websocket: collaborationWsHandler,
    });

    // Start auto-persist for collaboration documents
    startAutoPersist(30000);

    const totalMs = Date.now() - bootStarted;
    logger.info('server.started', `Server running on http://localhost:${port} (booted in ${totalMs}ms)`);

    // Background initialization (does not block HTTP readiness):
    // jobs and sitemaps start after the server is already accepting requests.
    if (!skipJobs) {
      startJobs().catch((error) => {
        logger.fatal('jobs.start', 'Failed to start job scheduler', error as Error);
      });
    } else {
      logger.info('jobs.started', 'Job scheduler skipped (--skip-jobs)');
    }

    if (!skipSitemaps) {
      ensureSitemaps().catch((error) => {
        logger.warn('seo.sitemap.bootstrap', 'Could not generate initial sitemaps', {
          error: (error as Error).message,
        });
      });
    } else {
      logger.info('seo.sitemap.bootstrap', 'Sitemap generation skipped (--skip-sitemaps)');
    }

    // Graceful shutdown
    const shutdown = async () => {
      await withSpan('server.shutdown', { kind: SpanKind.INTERNAL }, async () => {
        logger.info('server.shutdown', 'Shutting down...');
        await withSpan('server.shutdown.jobs', () => stopJobs());
        await withSpan('server.shutdown.db', () => closePool());
        server.stop();
      });
      await shutdownTracing();
      process.exit(0);
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

  } catch (error) {
    logger.fatal('server.start', 'Failed to start server', error as Error);
    process.exit(1);
  }
}

if (import.meta.main) {
  start({
    skipJobs: process.env.OKCMS_SKIP_JOBS === '1',
    skipSitemaps: process.env.OKCMS_SKIP_SITEMAPS === '1',
  });
}

export { app, start };
export type AppType = typeof app;
