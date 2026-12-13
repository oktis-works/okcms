import { Hono, type Context } from 'hono';
import { serveStatic as serveStaticBase, type ServeStaticOptions } from 'hono/serve-static';
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { PACKAGE_ROOT } from '../config';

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

function resolveThemesDir(): string {
  return (
    firstExisting([
      resolve(process.cwd(), 'dist', 'themes'),
      join(PACKAGE_ROOT, 'dist', 'themes'),
    ]) ?? resolve(process.cwd(), 'dist', 'themes')
  );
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
const themesDir = resolveThemesDir();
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

  // Theme assets: /themes/<theme>/theme.css -> <dist>/themes/<theme>/theme.css
  .get(
    '/themes/*',
    serveStatic({
      root: themesDir,
      rewriteRequestPath: (path) => path.replace(/^\/themes/, '') || '/',
    })
  )

  // A missing theme asset is not a page: stop here instead of falling through
  // to the SSR catch-all, which would render a 500 error page for a stylesheet.
  .get('/themes/*', (c) => c.notFound())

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
  .get('/sitemap-*', async (c) => {
    const requested = c.req.path.slice('/sitemap-'.length);
    if (!requested.toLowerCase().endsWith('.xml')) return c.notFound();

    const name = requested.slice(0, -'.xml'.length);
    if (!/^[A-Za-z0-9_-]+$/.test(name)) return c.notFound();

    const body = Bun.file(join(sitemapDir, `sitemap-${name}.xml`));
    if (!(await body.exists())) return c.notFound();
    return c.body(body, 200, { 'Content-Type': 'application/xml; charset=utf-8' });
  });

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
