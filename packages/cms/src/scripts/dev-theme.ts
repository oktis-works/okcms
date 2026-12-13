import { resolve, join } from 'path';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { createServer } from 'vite';
import { Hono } from 'hono';
import postcss from 'postcss';
import tailwindcss from '@tailwindcss/postcss';
import autoprefixer from 'autoprefixer';
import { buildPageData } from '../server/page-data';
import { resolveTemplateKey } from '../server/theme-runtime';
import { appUrl } from '../server/config';
import { logger } from '../server/utils/logger';

/**
 * Dev server that renders the theme through Vite (HMR for components/CSS)
 * while resolving page data from the CMS database.
 *
 * Routes owned by the main server (API, admin, media, favicon) are proxied to
 * it, so a theme preview behaves the same as the site served by `okcms dev`.
 */
export async function devTheme(theme: string, port: string): Promise<void> {
  const cwd = process.cwd();
  const themeDir = resolve(cwd, 'themes', theme);

  if (!existsSync(join(themeDir, 'theme.json'))) {
    throw new Error(`Theme "${theme}" not found at ${themeDir}`);
  }

  const vite = await createServer({
    root: themeDir,
    server: {
      middlewareMode: true,
      // A port next to the preview server keeps the HMR socket away from the
      // default Vite port, which another project may already own.
      hmr: { port: parseInt(port, 10) + 1 },
    },
    appType: 'custom',
  });

  const upstream = appUrl();
  const app = new Hono();

  const proxyToApp = async (c: any) => {
    const target = new URL(c.req.path + new URL(c.req.url).search, upstream);
    const headers = new Headers(c.req.raw.headers);
    headers.delete('host');

    const init: RequestInit = {
      method: c.req.method,
      headers,
      redirect: 'manual',
    };

    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      init.body = await c.req.arrayBuffer();
    }

    const response = await fetch(target, init);
    return new Response(response.body, {
      status: response.status,
      headers: response.headers,
    });
  };

  // Theme stylesheet in dev goes through the same Tailwind/PostCSS pipeline as
  // the production build, so the preview looks like the final site.
  app.get('/themes/:theme/theme.css', async (c) => {
    if (c.req.param('theme') !== theme) return c.notFound();

    try {
      const stylesheet = join(themeDir, 'src', 'theme.css');
      const source = await readFile(stylesheet, 'utf-8');
      const result = await postcss([
        // The legacy tailwind.config.js is loaded via `@config` in theme.css.
        tailwindcss(),
        autoprefixer(),
      ]).process(source, { from: stylesheet });

      return c.body(result.css, 200, { 'Content-Type': 'text/css; charset=utf-8' });
    } catch (error) {
      logger.warn('theme.dev.css', 'Failed to compile theme stylesheet', {
        error: (error as Error).message,
      });
      return c.notFound();
    }
  });

  // Non-theme routes belong to the CMS server (same as production).
  app.all('/api/*', proxyToApp);
  app.all('/admin/*', proxyToApp);
  app.all('/storage/*', proxyToApp);
  app.all('/favicon.ico', proxyToApp);
  app.all('/favicon.svg', proxyToApp);
  app.all('/health', proxyToApp);

  app.get('*', async (c) => {
    const path = c.req.path;
    const pageData = await buildPageData(path, null, null, 'pt-BR');
    const mod = await vite.ssrLoadModule('/src/entry-server.tsx');

    const templateKey = resolveTemplateKey(path, pageData.page);

    let html = await mod.render(pageData, templateKey);

    // Vite HMR handles refreshes in dev; the prebuilt hydration bundle is not
    // available/purposeful here, so drop it instead of serving a 404 module.
    html = html
      .replace(/<script id="okcms-theme-hydration"[\s\S]*?<\/script>/, '')
      .replace(/<script type="module" src="\/themes\/[^"]+\/client\/entry\.js"><\/script>/, '');

    // Inject Vite HMR client so changes reload the browser.
    html = html.replace('</head>', `<script type="module" src="/@vite/client"></script></head>`);

    return c.html(html);
  });

  let server: ReturnType<typeof Bun.serve>;
  try {
    server = Bun.serve({
      fetch: app.fetch,
      port: parseInt(port, 10),
      hostname: '0.0.0.0',
    });
  } catch (error) {
    // Another project may already own the preview port. Keep the main server
    // alive and serve the prebuilt theme instead of crashing `dev:all`.
    if ((error as { code?: string }).code === 'EADDRINUSE') {
      logger.warn(
        'theme.dev',
        `Port ${port} is already in use; the theme preview server is disabled`
      );
      await vite.close();
      return;
    }
    throw error;
  }

  logger.info('theme.dev', `Theme dev server for "${theme}" on http://localhost:${port}`, { upstream });

  const shutdown = async () => {
    await vite.close();
    server.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
