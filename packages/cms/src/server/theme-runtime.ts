import { logger } from './utils/logger';
import { existsSync, readFileSync, watch } from 'fs';
import { join, resolve } from 'path';
import { pathToFileURL } from 'url';
import { isProduction, PACKAGE_ROOT } from './config';
import { withSpan } from './tracing';
import type { PageData } from './page-data';

/**
 * Theme server contract (apiVersion 2):
 *   render(pageData, templateKey) => full HTML document string
 */
export interface ThemeRenderer {
  render: (data: PageData, templateKey: string) => string | Promise<string>;
}

const themeCache = new Map<string, ThemeRenderer>();

function resolveThemeEntry(themeName: string): string | null {
  const source = resolve(process.cwd(), 'themes', themeName, 'src', 'entry-server.tsx');
  const built = [
    resolve(process.cwd(), 'dist', 'themes', themeName, 'server', 'entry.js'),
    resolve(process.cwd(), 'themes', themeName, 'dist', 'server', 'entry.js'),
    join(PACKAGE_ROOT, 'dist', 'themes', themeName, 'server', 'entry.js'),
  ];

  // Production must use the built bundle only. Development uses the source
  // entry so the theme can run without a manual `theme:build` step.
  const candidates = isProduction() ? built : [source, ...built];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

/**
 * A project without a `themes/` directory, or whose active theme manifest is
 * marked `headless: true`, exposes API + Admin only and has no public pages.
 */
export function isHeadlessTheme(themeName: string): boolean {
  const themesDir = resolve(process.cwd(), 'themes');
  if (!existsSync(themesDir)) return true;

  const manifestCandidates = [
    resolve(themesDir, themeName, 'theme.json'),
    resolve(process.cwd(), 'dist', 'themes', themeName, 'theme.json'),
    join(PACKAGE_ROOT, 'dist', 'themes', themeName, 'theme.json'),
    join(PACKAGE_ROOT, 'themes', themeName, 'theme.json'),
  ];

  for (const candidate of manifestCandidates) {
    if (!existsSync(candidate)) continue;
    try {
      const manifest = JSON.parse(readFileSync(candidate, 'utf-8'));
      if (manifest.headless === true) return true;
      // A real public theme manifest found for the active theme.
      if (candidate.startsWith(themesDir)) return false;
    } catch {
      // Ignore a malformed manifest here; the build/start steps report it.
    }
  }

  return false;
}

/**
 * In development the theme is compiled on demand (and rebuilt by the watcher),
 * so `okcms dev` renders the same bundle contract as production without a
 * manual `theme:build` step.
 */
async function buildThemeInDev(themeName: string): Promise<boolean> {
  const themeDir = resolve(process.cwd(), 'themes', themeName);
  if (!existsSync(join(themeDir, 'theme.json'))) return false;

  return withSpan('theme.dev_build', { attributes: { 'okcms.theme': themeName } }, async () => {
    try {
      const { buildTheme } = await import('../scripts/build-theme');
      await buildTheme(themeName);
      logger.info('theme.dev.build', `Theme "${themeName}" built for development`);
      return true;
    } catch (error) {
      logger.warn('theme.dev.build', `Failed to build theme "${themeName}"`, {
        error: (error as Error).message,
      });
      return false;
    }
  });
}

export async function getThemeRenderer(themeName: string): Promise<ThemeRenderer> {
  const cached = themeCache.get(themeName);
  if (cached) return cached;

  return withSpan(
    'theme.load',
    { attributes: { 'okcms.theme': themeName, 'okcms.theme.cached': false } },
    async (span) => {
      // Never fall back to the bundled default theme in headless mode.
      if (isHeadlessTheme(themeName)) return simpleRenderer();

      let entry = resolveThemeEntry(themeName);

      if (!entry && !isProduction() && (await buildThemeInDev(themeName))) {
        entry = resolveThemeEntry(themeName);
      }

      if (!entry) {
        span.setAttribute('okcms.theme.fallback', 'missing_entry');
        if (themeName !== 'default') {
          logger.warn('theme.runtime', `Theme ${themeName} has no entry, using default`);
          return getThemeRenderer('default');
        }
        return simpleRenderer();
      }

      let mod;
      try {
        mod = await import(pathToFileURL(entry).href);
      } catch (error) {
        span.setAttribute('okcms.theme.fallback', 'import_failed');
        logger.warn('theme.runtime', `Theme "${themeName}" could not be loaded from source, falling back to built-in renderer`, {
          error: (error as Error).message,
        });
        return simpleRenderer();
      }
      if (typeof mod.render !== 'function') {
        span.setAttribute('okcms.theme.fallback', 'missing_render');
        logger.warn('theme.runtime', `Theme "${themeName}" does not export render(data, templateKey), falling back`);
        return simpleRenderer();
      }

      const renderer: ThemeRenderer = { render: mod.render };
      themeCache.set(themeName, renderer);
      return renderer;
    }
  );
}

/** Minimal built-in renderer used when the theme has no loadable entry
 *  (no dist build, missing dependencies, etc.). Guarantees SSR always answers
 *  200 instead of breaking with 500. */
function simpleRenderer(): ThemeRenderer {
  return {
    render: (data: PageData, templateKey: string) => {
      const title = data.seo?.title ?? 'Page not found';
      const siteTitle = data.site?.title ?? 'Site';
      const body = data.page?.title ?? templateKey;
      return `<!DOCTYPE html>
<html lang="${data.locale ?? 'en'}">
<head>
  <meta charSet="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} | ${siteTitle}</title>
</head>
<body>
  <h1>${templateKey}</h1>
  <p>${body}</p>
</body>
</html>`;
    },
  };
}

export function resolveTemplateKey(
  path: string,
  page: { contentTypeSlug?: string; authorId?: string } | null,
  locale?: string
): string {
  let cleanPath = path.split('?')[0] || '/';
  if (locale) {
    if (cleanPath === `/${locale}`) cleanPath = '/';
    else if (cleanPath.startsWith(`/${locale}/`)) cleanPath = cleanPath.slice(locale.length + 1) || '/';
  }
  if (!cleanPath.startsWith('/')) cleanPath = `/${cleanPath}`;

  // The home page can be a regular page document configured through
  // `home_page_id`; the root URL always uses the home template.
  if (cleanPath === '/' || cleanPath === '') return 'home';
  if (cleanPath === '/search' || cleanPath.startsWith('/search/')) return 'search';
  if (!page) return '404';
  // Archive pages are synthetic: they have no author (authorId is '').
  if (page.authorId === '') return 'archive';
  if (page.contentTypeSlug === 'page') return 'page';
  return 'single';
}

export async function renderTheme(themeName: string, pageData: PageData, templateKey: string): Promise<string> {
  return withSpan(
    'theme.render',
    { attributes: { 'okcms.theme': themeName, 'okcms.ssr.template': templateKey } },
    async () => {
      try {
        const renderer = await getThemeRenderer(themeName);
        return await renderer.render(pageData, templateKey);
      } catch (error) {
        logger.error('theme.render', `Failed to render theme ${themeName}`, error as Error);
        throw error;
      }
    }
  );
}

export function clearThemeCache() {
  themeCache.clear();
}

export async function preloadThemes(themeNames: string[]) {
  await Promise.all(themeNames.map((name) => getThemeRenderer(name)));
}

/**
 * Development-only watcher: rebuilds any theme that changes on disk and drops
 * the cached renderer, matching the production "build then render" contract.
 */
export function startThemeWatcher(): void {
  if (isProduction()) return;

  const themesDir = resolve(process.cwd(), 'themes');
  if (!existsSync(themesDir)) return;

  let timer: ReturnType<typeof setTimeout> | null = null;

  try {
    watch(themesDir, { recursive: true }, (_event, filename) => {
      if (!filename) return;

      const relative = String(filename).replace(/\\/g, '/');
      if (relative.startsWith('dist/')) return;

      const themeName = relative.split('/')[0];
      if (!themeName || !existsSync(join(themesDir, themeName, 'theme.json'))) return;

      if (timer) clearTimeout(timer);
      timer = setTimeout(async () => {
        const built = await buildThemeInDev(themeName);
        if (built) clearThemeCache();
      }, 300);
    });

    logger.info('theme.watch', 'Watching theme sources', { dir: themesDir });
  } catch (error) {
    logger.warn('theme.watch', 'Theme watcher unavailable', {
      error: (error as Error).message,
    });
  }
}
