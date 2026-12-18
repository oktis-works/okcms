import { resolve, join } from 'path';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { createServer } from 'vite';
import postcss from 'postcss';
import tailwindcss from '@tailwindcss/postcss';
import autoprefixer from 'autoprefixer';
import { buildPageData } from '../server/page-data';
import { resolveTemplateKey } from '../server/theme-runtime';
import { appUrl } from '../server/config';
import { logger } from '../server/utils/logger';

/**
 * Vite dev server for a theme (HMR for components, CSS and modules).
 *
 * The server is mounted under `/themes/<theme>/` so the main CMS server can
 * proxy every theme asset request to it. API, admin, storage and health routes
 * are proxied back to the CMS server, so opening the Vite port directly still
 * renders pages with real data.
 */
export async function devTheme(theme: string, port: string): Promise<void> {
  const cwd = process.cwd();
  const themeDir = resolve(cwd, 'themes', theme);

  if (!existsSync(join(themeDir, 'theme.json'))) {
    throw new Error(`Theme "${theme}" not found at ${themeDir}`);
  }

  const manifest = JSON.parse(await readFile(join(themeDir, 'theme.json'), 'utf-8'));
  if (manifest.headless) {
    console.log(`📭 Theme "${theme}" is headless; no dev server needed`);
    return;
  }

  const upstream = appUrl();
  const portNumber = parseInt(port, 10);

  const vite = await createServer({
    root: themeDir,
    base: `/themes/${theme}/`,
    appType: 'custom',
    server: {
      host: '0.0.0.0',
      port: portNumber,
      strictPort: true,
      ws: { port: portNumber + 1 },
      proxy: {
        '/api': { target: upstream, changeOrigin: true },
        '/admin': { target: upstream, changeOrigin: true },
        '/storage': { target: upstream, changeOrigin: true },
        '/favicon.ico': { target: upstream, changeOrigin: true },
        '/favicon.svg': { target: upstream, changeOrigin: true },
        '/health': { target: upstream, changeOrigin: true },
      },
    },
    plugins: [
      {
        name: 'okcms-theme-dev',
        configureServer(server) {
          // `theme.css` is the stable URL used by the SSR document in both
          // dev and production. Compile it with the same Tailwind/PostCSS
          // pipeline as the production build.
          server.middlewares.use(async (req, res, next) => {
            const path = (req.url || '').split('?')[0];
            if (path !== `/themes/${theme}/theme.css`) return next();

            try {
              const stylesheet = join(themeDir, 'src', 'theme.css');
              const source = await readFile(stylesheet, 'utf-8');
              const result = await postcss([
                // The legacy tailwind.config.js is loaded via `@config` in theme.css.
                tailwindcss(),
                autoprefixer(),
              ]).process(source, { from: stylesheet });

              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/css; charset=utf-8');
              res.end(result.css);
            } catch (error) {
              logger.warn('theme.dev.css', 'Failed to compile theme stylesheet', {
                error: (error as Error).message,
              });
              next(error);
            }
          });

          // Server-side render every non-asset, non-proxied GET request.
          server.middlewares.use(async (req, res, next) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') return next();

            const url = req.url || '/';
            const path = url.split('?')[0];

            if (
              path.startsWith('/themes/') ||
              path.startsWith('/@') ||
              path.startsWith('/api/') ||
              path.startsWith('/admin') ||
              path.startsWith('/storage/') ||
              path.startsWith('/favicon') ||
              path === '/health' ||
              /\.[a-zA-Z0-9]+$/.test(path)
            ) {
              return next();
            }

            try {
              const parsedUrl = new URL(url, 'http://localhost');
              const pageData = await buildPageData(path, null, null, 'pt-BR', undefined, parsedUrl.searchParams);
              const mod = await server.ssrLoadModule('/src/entry-server.tsx');
              const templateKey = resolveTemplateKey(path, pageData.page, 'pt-BR');
              let html = await mod.render(pageData, templateKey);
              // The theme entry emits URLs under /themes/<theme>/ for the main
              // server. Vite adds its own `base` during transformIndexHtml, so
              // remove the prefix here to avoid a double /themes/<theme>/.
              html = html
                .replaceAll(`href="/themes/${theme}/theme.css"`, 'href="/theme.css"')
                .replaceAll(`src="/themes/${theme}/src/main.tsx"`, 'src="/src/main.tsx"');
              html = await server.transformIndexHtml(url, html);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(html);
            } catch (error) {
              server.ssrFixStacktrace(error as Error);
              next(error);
            }
          });
        },
      },
    ],
  });

  try {
    await vite.listen();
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
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
