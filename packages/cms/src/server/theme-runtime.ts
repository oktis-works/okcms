import { logger } from './utils/logger';
import { existsSync, watch } from 'fs';
import { readdir } from 'fs/promises';
import { join, resolve } from 'path';
import { pathToFileURL } from 'url';
import { isProduction, PACKAGE_ROOT } from './config';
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
  const candidates = [
    resolve(process.cwd(), 'dist', 'themes', themeName, 'server', 'entry.js'),
    resolve(process.cwd(), 'themes', themeName, 'dist', 'server', 'entry.js'),
    join(PACKAGE_ROOT, 'dist', 'themes', themeName, 'server', 'entry.js'),
  ];

  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

/**
 * In development the theme is compiled on demand (and rebuilt by the watcher),
 * so `okcms dev` renders the same bundle contract as production without a
 * manual `theme:build` step.
 */
async function buildThemeInDev(themeName: string): Promise<boolean> {
  const themeDir = resolve(process.cwd(), 'themes', themeName);
  if (!existsSync(join(themeDir, 'theme.json'))) return false;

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
}

export async function getThemeRenderer(themeName: string): Promise<ThemeRenderer> {
  const cached = themeCache.get(themeName);
  if (cached) return cached;

  let entry = resolveThemeEntry(themeName);

  if (!entry && !isProduction() && (await buildThemeInDev(themeName))) {
    entry = resolveThemeEntry(themeName);
  }

  if (!entry) {
    if (themeName !== 'default') {
      logger.warn('theme.runtime', `Theme ${themeName} is not built, using default`);
      return getThemeRenderer('default');
    }
    throw new Error(
      `Theme "${themeName}" is not built. Run \`bun run theme:build ${themeName}\` before starting in production.`
    );
  }

  const mod = await import(pathToFileURL(entry).href);
  if (typeof mod.render !== 'function') {
    throw new Error(`Theme "${themeName}" does not export render(data, templateKey)`);
  }

  const renderer: ThemeRenderer = { render: mod.render };
  themeCache.set(themeName, renderer);
  return renderer;
}

export function resolveTemplateKey(path: string, page: { contentTypeSlug?: string } | null): string {
  if (page) {
    return page.contentTypeSlug === 'page' ? 'page' : 'single';
  }

  if (path === '/' || path === '') return 'home';
  if (path.startsWith('/search')) return 'search';
  if (path.startsWith('/404')) return '404';
  return '404';
}

export async function renderTheme(themeName: string, pageData: PageData, templateKey: string): Promise<string> {
  try {
    const renderer = await getThemeRenderer(themeName);
    return await renderer.render(pageData, templateKey);
  } catch (error) {
    logger.error('theme.render', `Failed to render theme ${themeName}`, error as Error);
    throw error;
  }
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
  let building = false;
  let pendingTheme: string | null = null;

  const rebuild = async (themeName: string) => {
    // A save can emit several fs events; never run overlapping builds.
    if (building) {
      pendingTheme = themeName;
      return;
    }

    building = true;
    const built = await buildThemeInDev(themeName);
    building = false;

    if (built) clearThemeCache();

    if (pendingTheme) {
      const next = pendingTheme;
      pendingTheme = null;
      setImmediate(() => rebuild(next));
    }
  };

  // Build inicial dos temas existentes no boot, para que o servidor principal
  // já consiga servir os arquivos estáticos (/themes/* -> dist/themes/<theme>/)
  // antes de qualquer mudança no disco disparar o watcher. O tema dev server
  // (vite) continua responsável pela recompilação sob demanda em dev.
  (async () => {
    try {
      const entries = await readdir(themesDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (!existsSync(join(themesDir, entry.name, 'theme.json'))) continue;
        await rebuild(entry.name);
      }
    } catch (error) {
      logger.warn('theme.watch', 'Failed to build themes on boot', {
        error: (error as Error).message,
      });
    }
  })();

  try {
    watch(themesDir, { recursive: true }, (_event, filename) => {
      if (!filename) return;

      const relative = String(filename).replace(/\\/g, '/');
      if (relative.startsWith('dist/')) return;

      const themeName = relative.split('/')[0];
      if (!themeName || !existsSync(join(themesDir, themeName, 'theme.json'))) return;

      if (timer) clearTimeout(timer);
      timer = setTimeout(() => rebuild(themeName), 300);
    });

    logger.info('theme.watch', 'Watching theme sources', { dir: themesDir });
  } catch (error) {
    logger.warn('theme.watch', 'Theme watcher unavailable', {
      error: (error as Error).message,
    });
  }
}
