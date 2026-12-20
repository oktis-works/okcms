import { Hono } from 'hono';
import { isProduction } from '../config';
import { isHeadlessTheme, renderTheme, resolveTemplateKey } from '../theme-runtime';
import { buildPageData } from '../page-data';
import { logger } from '../utils/logger';
import { getCookie } from '../utils/cookies';
import { verifyAccessToken, TokenPayload } from '../utils/jwt';
import { customerAuthMiddleware } from './public-routes';
import { db } from '../db';
import { users, previewTokens } from '../db/schema';
import { eq } from 'drizzle-orm';
import { currentTraceContext, tracedFetch, withSpan } from '../tracing';

export const ssrRoutes = new Hono()

  // Customer auth middleware: populates c.get('customer') from access_token cookie
  // so SSR pageData includes the authenticated customer.
  .use('*', async (c, next) => {
    await customerAuthMiddleware(c, next);
  })

  // Preview mode
  .get('/preview/:token', async (c) => {
    const token = c.req.param('token');
    
    // Validate preview token
    const tokenData = await withSpan(
      'ssr.preview.validate',
      { attributes: { 'okcms.ssr.preview': true } },
      () =>
        db.query.previewTokens.findFirst({
          where: eq(previewTokens.token, token),
          with: {
            content: { columns: { id: true, status: true } },
            theme: { columns: { id: true, slug: true } },
          },
        })
    );

    if (!tokenData || tokenData.expiresAt < new Date()) {
      return c.html(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Invalid preview token</title>
        </head>
        <body style="font-family: system-ui, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; text-align: center;">
          <h1>Invalid preview token</h1>
          <p>The preview token is invalid or expired.</p>
          <p><a href="/">Back to home</a></p>
        </body>
        </html>
      `, 404);
    }

    // Mark token as used if not multi-use
    if (!tokenData.isMultiUse && !tokenData.usedAt) {
      await db.update(previewTokens)
        .set({ usedAt: new Date() })
        .where(eq(previewTokens.id, tokenData.id));
    }

    // Render with preview token
    return renderPage(c, '/', { preview: true, previewToken: token });
  })

  // Catch-all for SSR pages (?preview=<token> or X-Preview-Token header)
  .get('*', async (c) => {
    // A path with a file extension is an asset request, not a page. Rendering a
    // page here would answer 500 (or HTML) for a missing .css/.js file.
    if (/\.[a-zA-Z0-9]+$/.test(c.req.path)) {
      return c.json({ error: 'Not found' }, 404);
    }

    const previewToken = c.req.query('preview') || c.req.header('X-Preview-Token');

    if (previewToken) {
      const tokenData = await db.query.previewTokens.findFirst({
        where: eq(previewTokens.token, previewToken),
      });

      if (tokenData && tokenData.expiresAt > new Date()) {
        if (!tokenData.isMultiUse && !tokenData.usedAt) {
          await db.update(previewTokens).set({ usedAt: new Date() }).where(eq(previewTokens.id, tokenData.id));
        }
        return renderPage(c, c.req.path, { preview: true, previewToken });
      }
    }

    return renderPage(c, c.req.path);
  });

import type { Context } from 'hono';


async function proxyToThemeDev(c: Context): Promise<Response | null> {
  if (isProduction()) return null;
  const base = process.env.OKCMS_THEME_DEV_URL;
  if (!base) return null;

  try {
    const target = new URL(c.req.url);
    const url = `${base.replace(/\/$/, '')}${target.pathname}${target.search}`;
    const headers = new Headers(c.req.raw.headers);
    headers.delete('host');
    const init: RequestInit = { method: c.req.method, headers, redirect: 'manual' };
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      init.body = await c.req.arrayBuffer();
    }

    const response = await tracedFetch(url, init, { system: 'theme-dev', operation: 'proxy_page', propagate: true });
    if (response.status >= 500) return null;
    return new Response(response.body, {
      status: response.status,
      headers: response.headers,
    });
  } catch {
    return null;
  }
}

async function renderPage(c: Context, path: string, options: { preview?: boolean; previewToken?: string } = {}): Promise<Response> {
  const startTime = Date.now();
  const locale = extractLocaleFromPath(path) || 'en';

  return withSpan(
    'ssr.render',
    {
      attributes: {
        'okcms.ssr.locale': locale,
        'okcms.ssr.preview': Boolean(options.preview || options.previewToken),
      },
    },
    async (span) => {
      // In development, render through the Vite dev server so SSR components and
      // CSS use the same HMR pipeline as the browser.
      if (!options.preview && !options.previewToken) {
        const proxied = await proxyToThemeDev(c);
        if (proxied) {
          span.setAttribute('okcms.ssr.mode', 'dev_proxy');
          return proxied;
        }
      }
      const requestId = c.get('requestId') || crypto.randomUUID();

      try {
        // Get user if authenticated
        let user: TokenPayload | null = null;
        const accessToken = getCookie(c.req, 'access_token');
        if (accessToken) {
          user = await withSpan('ssr.auth_user', {}, () => verifyAccessToken(accessToken));
        }

        // Fetch user profile if authenticated
        let userData = null;
        if (user) {
          const dbUser = await db.query.users.findFirst({
            where: eq(users.id, user.sub),
            with: {
              userRoles: {
                with: {
                  role: {
                    with: {
                      rolePermissions: { with: { permission: true } },
                    },
                  },
                },
              },
            },
          });

          if (dbUser && dbUser.status === 'ACTIVE') {
            const roles = dbUser.userRoles.map(ur => ur.role.slug);
            const permissionSet = new Set<string>();
            for (const ur of dbUser.userRoles) {
              for (const rp of ur.role.rolePermissions) {
                permissionSet.add(`${rp.permission.resource}:${rp.permission.action}`);
              }
            }

            userData = {
              id: dbUser.id,
              email: dbUser.email,
              name: dbUser.name,
              avatarUrl: dbUser.avatarUrl,
              roles,
              permissions: Array.from(permissionSet),
            };
          }
        }

        // Get active theme. Headless projects expose API + Admin only and answer
        // public page requests with 404 instead of rendering a fallback theme.
        const activeTheme = await withSpan('ssr.active_theme', {}, () => getActiveTheme());
        span.setAttribute('okcms.theme', activeTheme);
        if (isHeadlessTheme(activeTheme)) {
          span.setAttribute('okcms.ssr.headless', true);
          return c.json({ error: 'Not found' }, 404);
        }

        // Build page data with preview token (customer from customerAuthMiddleware)
        const searchParams = new URL(c.req.url).searchParams;
        const pageData = await withSpan(
          'ssr.page_data',
          { attributes: { 'okcms.ssr.locale': locale } },
          () => buildPageData(path, userData, c.get('customer') ?? null, locale, options.previewToken, searchParams)
        );

        // Render theme
        const templateKey = resolveTemplateKey(path, pageData.page, locale);
        span.setAttribute('okcms.ssr.template', templateKey);
        const html = await withSpan(
          'ssr.theme_render',
          { attributes: { 'okcms.theme': activeTheme, 'okcms.ssr.template': templateKey } },
          () => renderTheme(activeTheme, pageData, templateKey)
        );

        const duration = Date.now() - startTime;
        const traceId = currentTraceContext()?.traceId ?? c.get('traceId') ?? requestId.replaceAll('-', '').slice(0, 32);
        logger.info('ssr.render', `SSR render completed`, { path, locale, duration, requestId, traceId });

        // Add preview headers
        const headers: Record<string, string> = {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Request-ID': requestId,
          'X-Trace-ID': traceId,
          'X-Render-Time': `${duration}ms`,
        };

        if (options.preview) {
          headers['X-Preview-Mode'] = 'true';
          headers['X-Preview-Token'] = options.previewToken || '';
        }

        return c.html(html, 200, headers);
      } catch (error) {
        const duration = Date.now() - startTime;
        logger.error('ssr.render', `SSR render failed`, error as Error, { path, duration, requestId });

        // Return error page
        const errorHtml = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Error - OkCMS</title>
        <style>
          body { font-family: system-ui, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; text-align: center; }
          .error { color: #dc2626; }
        </style>
      </head>
      <body>
        <h1 class="error">Error rendering the page</h1>
        <p>An internal error occurred. Please try again later.</p>
        <p><small>Request ID: ${requestId}</small></p>
      </body>
      </html>
    `;

        return c.html(errorHtml, 500);
      }
    }
  );
}

function extractLocaleFromPath(path: string): string | null {
  const segments = path.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  // Check if first segment is a valid locale
  const possibleLocale = segments[0];
  // In production, validate against active locales
  const validLocales = ['pt-BR', 'en', 'es-ES', 'fr-FR', 'de-DE', 'it-IT', 'pt-PT', 'ru-RU', 'zh-CN', 'ja-JP', 'ko-KR', 'ar-SA', 'he-IL', 'fa-IR'];
  if (validLocales.includes(possibleLocale)) {
    return possibleLocale;
  }

  return null;
}

async function getActiveTheme(): Promise<string> {
  const theme = await db.query.themes.findFirst({
    where: eq(themes.status, 'ACTIVE'),
    columns: { slug: true },
  });

  return theme?.slug || 'default';
}

// Import themes schema
import { themes } from '../db/schema';