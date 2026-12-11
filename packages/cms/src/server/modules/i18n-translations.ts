import { Hono } from 'hono';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';

/**
 * Shared UI catalog used by the Admin SPA and themes.
 * Catalogs live in `src/server/i18n/locales/<code>.json`.
 */
const CATALOG_DIR =
  process.env.OKCMS_LOCALES_DIR ||
  resolve(import.meta.dir ?? '.', '../i18n/locales');

const DEFAULT_LOCALE = 'pt-BR';

async function readCatalog(locale: string): Promise<Record<string, unknown> | null> {
  try {
    const content = await fs.readFile(join(CATALOG_DIR, `${locale}.json`), 'utf-8');
    return JSON.parse(content);
  } catch {
    return null;
  }
}

function flatten(input: Record<string, unknown>, prefix = ''): Record<string, string> {
  const output: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(output, flatten(value as Record<string, unknown>, path));
    } else {
      output[path] = String(value);
    }
  }
  return output;
}

export const i18nTranslationRoutes = new Hono()

  .get('/translations/:locale', async (c) => {
    const locale = c.req.param('locale');

    const catalog = (await readCatalog(locale)) ?? (await readCatalog(locale.split('-')[0]));
    if (!catalog) {
      const fallback = await readCatalog(DEFAULT_LOCALE);
      return c.json(fallback ? flatten(fallback) : {});
    }

    return c.json(flatten(catalog));
  })

  .get('/catalogs', async (c) => {
    try {
      const files = await fs.readdir(CATALOG_DIR);
      return c.json({ data: files.filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')) });
    } catch {
      return c.json({ data: [] });
    }
  });
