import { Hono, type Context } from 'hono';
import { serveStatic as serveStaticBase, type ServeStaticOptions } from 'hono/serve-static';
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { PACKAGE_ROOT, isProduction } from '../config';
import { tracedFetch, withSpan } from '../tracing';

// Hono 5 removed hono/bun; the generic middleware needs a runtime-specific
// getContent. Bun.file is a Blob, which hono accepts as a response body.
function serveStatic(options: Omit<ServeStaticOptions, 'getContent'>) {
  return serveStaticBase({
    ...options,
    getContent: async (path) => {
      const file = Bun.file(path);
      return (await file.exists()) ? file : null;
    },
  });
}

/**
 * Resolve the directory that holds the built admin SPA and themes.
 *
 * Candidates cover the monorepo (`dist/admin`, `admin/dist`), a project using
 * the published package (`<cwd>/dist`) and the package's own build (so a
 * scaffolded project without an admin build still serves the CMS admin).
 */
function firstExisting(candidates: string[]): string | null {
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

function resolveAdminDir(): string {
  return (
    firstExisting([
      resolve(process.cwd(), 'dist', 'admin'),
      resolve(process.cwd(), 'admin', 'dist'),
      join(PACKAGE_ROOT, 'dist', 'admin'),
    ]) ?? resolve(process.cwd(), 'dist', 'admin')
  );
}

function themeRoots(): string[] {
  const roots = [
    resolve(process.cwd(), 'dist', 'themes'),
    resolve(process.cwd(), 'themes'),
    join(PACKAGE_ROOT, 'dist', 'themes'),
  ];
  return roots.filter((root, index) => roots.indexOf(root) === index);
}

/** Extrai o nome do tema e o arquivo restante de um path como default/theme.css. */
function splitThemePath(relative: string): { theme: string; file: string } {
  const parts = relative.split('/');
  if (parts.length >= 2) return { theme: parts[0], file: parts.slice(1).join('/') };
  return { theme: relative, file: '' };
}

/** Resolve a built theme asset. Source files are only used as a dev fallback;
 *  production always serves the compiled output from `dist/themes`. */
function resolveThemeAsset(relative: string): string | null {
  const { theme, file } = splitThemePath(relative);
  if (!theme || !file) return null;

  const candidates: string[] = [];
  const allowSource = !isProduction();

  for (const root of themeRoots()) {
    // dist/themes/<theme>/<file> or themes/<theme>/<file> (built in place)
    candidates.push(join(root, theme, file));
    // themes/<theme>/dist/<file> (built next to the theme source)
    candidates.push(join(root, theme, 'dist', file));
    if (allowSource) {
      candidates.push(join(root, theme, 'src', file));
    }
  }

  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

/** In development the main server proxies `/themes/*` to the Vite dev server,
 *  so CSS/JS are compiled on demand and HMR works. */
async function proxyThemeAsset(c: Context): Promise<Response | null> {
  if (isProduction()) return null;
  const base = process.env.OKCMS_THEME_DEV_URL;
  if (!base) return null;

  try {
    const target = new URL(c.req.url);
    const url = `${base.replace(/\/$/, '')}${target.pathname}${target.search}`;
    const headers = new Headers(c.req.raw.headers);
    headers.delete('host');
    const response = await tracedFetch(
      url,
      { method: c.req.method, headers, redirect: 'manual' },
      { system: 'theme-dev', operation: 'proxy_asset', propagate: true }
    );
    return new Response(response.body, {
      status: response.status,
      headers: response.headers,
    });
  } catch {
    return null;
  }
}

function resolvePluginsDir(): string {
  return (
    firstExisting([
      resolve(process.cwd(), 'dist', 'plugins'),
      join(PACKAGE_ROOT, 'dist', 'plugins'),
    ]) ?? resolve(process.cwd(), 'dist', 'plugins')
  );
}

function resolveSitemapDir(): string {
  return resolve(process.env.SITEMAP_STORAGE_DIR || './storage/sitemaps');
}

function fileResponse(path: string, contentType: string) {
  return async (c: Context) => {
    const file = Bun.file(path);
    if (!(await file.exists())) return c.notFound();
    return c.body(file, 200, { 'Content-Type': contentType });
  };
}

function resolveFaviconSvg(): string | null {
  return firstExisting([
    join(resolveAdminDir(), 'favicon.svg'),
    join(PACKAGE_ROOT, 'admin', 'public', 'favicon.svg'),
    resolve(process.cwd(), 'public', 'favicon.svg'),
  ]);
}

const adminDir = resolveAdminDir();
const pluginsDir = resolvePluginsDir();
const sitemapDir = resolveSitemapDir();
const mediaDir = process.env.MEDIA_UPLOAD_DIR || './storage/media';
const faviconSvg = resolveFaviconSvg();

export const staticRoutes = new Hono()

  // Canonical admin entry (must not fall through to the SSR catch-all).
  .get('/admin', (c) => c.redirect('/admin/'))

  // Admin SPA. Assets live under /admin/ (Vite base) and the prefix is stripped
  // before hitting the filesystem, in both dev builds and production.
  .get(
    '/admin/*',
    serveStatic({
      root: adminDir,
      rewriteRequestPath: (path) => path.replace(/^\/admin/, '') || '/',
    })
  )

  // Theme assets: in dev, proxy to the Vite dev server (compiled CSS/JS + HMR);
  // in production, serve the built files from dist/themes.
  .get('/themes/*', (c) =>
    withSpan('static.theme_asset', {}, async (span) => {
      const proxied = await proxyThemeAsset(c);
      if (proxied) {
        span.setAttribute('okcms.static.source', 'dev_proxy');
        return proxied;
      }

      const relative = c.req.path.replace(/^\/themes\//, '') || '';
      const filePath = resolveThemeAsset(relative);
      if (!filePath) {
        span.setAttribute('okcms.static.found', false);
        return c.notFound();
      }
      span.setAttribute('okcms.static.found', true);
      return c.body(Bun.file(filePath), 200);
    })
  )

  // Plugin admin bundles: /plugins/<slug>/admin/index.js -> <dist>/plugins/<slug>/admin/index.js
  .get(
    '/plugins/*',
    serveStatic({
      root: pluginsDir,
      rewriteRequestPath: (path) => path.replace(/^\/plugins/, '') || '/',
    })
  )

  .get('/plugins/*', (c) => c.notFound())

  // Serve media files (local driver)
  .get(
    '/storage/media/*',
    serveStatic({
      root: mediaDir,
      rewriteRequestPath: (path) => path.replace(/^\/storage\/media/, ''),
    })
  )

  .get('/storage/media/*', (c) => c.notFound())

  // Favicon (shared by the admin SPA and themes)
  .get('/favicon.ico', fileResponse(resolve(process.cwd(), 'public/favicon.ico'), 'image/x-icon'))
  .get('/favicon.svg', async (c) => {
    if (!faviconSvg) return c.notFound();
    const file = Bun.file(faviconSvg);
    if (!(await file.exists())) return c.notFound();
    return c.body(file, 200, { 'Content-Type': 'image/svg+xml' });
  })

  // Robots.txt
  .get('/robots.txt', fileResponse(join(sitemapDir, 'robots.txt'), 'text/plain; charset=utf-8'))

  // Sitemap index
  .get('/sitemap.xml', fileResponse(join(sitemapDir, 'sitemap-index.xml'), 'application/xml; charset=utf-8'))

  // Sitemap files (locale, type or chunk number). Hono does not match a param
  // after a static prefix, so the suffix is parsed from the path.
  .get('/sitemap-*', (c) =>
    withSpan('static.sitemap', {}, async (span) => {
      const requested = c.req.path.slice('/sitemap-'.length);
      if (!requested.toLowerCase().endsWith('.xml')) return c.notFound();

      const name = requested.slice(0, -'.xml'.length);
      if (!/^[A-Za-z0-9_-]+$/.test(name)) return c.notFound();

      const body = Bun.file(join(sitemapDir, `sitemap-${name}.xml`));
      const exists = await body.exists();
      span.setAttribute('okcms.static.found', exists);
      if (!exists) return c.notFound();
      return c.body(body, 200, { 'Content-Type': 'application/xml; charset=utf-8' });
    })
  );

// Fallback for SPA routes: only extension-less paths get index.html, so missing
// assets return 404 instead of HTML (which the browser rejects as a module).
staticRoutes.get('/admin/*', async (c) => {
  if (c.req.path.includes('.')) {
    return c.notFound();
  }

  const index = Bun.file(join(adminDir, 'index.html'));
  if (!(await index.exists())) {
    return c.text(
      'Admin build not found. Run `bun run build` (production) or `bun run dev:admin` (development).',
      503
    );
  }

  return c.html(await index.text());
});
