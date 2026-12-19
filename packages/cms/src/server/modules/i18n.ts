import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { locales, plugins, options } from '../db/schema';
import { eq, asc, and } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';
import { join, resolve } from 'path';
import type { TranslationMap } from '../../theme-sdk';
import { PACKAGE_ROOT } from '../config';

// Default locales configuration
const DEFAULT_LOCALES: Array<{
  code: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  dateFormat: string;
  timeFormat: string;
  numberFormat: string;
  currency: string;
  isActive: boolean;
  isRtl: boolean;
}> = [
  { code: 'pt-BR', name: 'Portuguese (Brazil)', nativeName: 'Português (Brasil)', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'pt-BR', currency: 'BRL', isActive: true, isRtl: false },
  { code: 'en', name: 'English (US)', nativeName: 'English', direction: 'ltr', dateFormat: 'MM/DD/YYYY', timeFormat: 'hh:mm a', numberFormat: 'en-US', currency: 'USD', isActive: true, isRtl: false },
  { code: 'es-ES', name: 'Spanish (Spain)', nativeName: 'Español', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'es-ES', currency: 'EUR', isActive: true, isRtl: false },
  { code: 'fr-FR', name: 'French (France)', nativeName: 'Français', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'fr-FR', currency: 'EUR', isActive: true, isRtl: false },
  { code: 'de-DE', name: 'German (Germany)', nativeName: 'Deutsch', direction: 'ltr', dateFormat: 'DD.MM.YYYY', timeFormat: 'HH:mm', numberFormat: 'de-DE', currency: 'EUR', isActive: true, isRtl: false },
  { code: 'it-IT', name: 'Italian (Italy)', nativeName: 'Italiano', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'it-IT', currency: 'EUR', isActive: true, isRtl: false },
  { code: 'pt-PT', name: 'Portuguese (Portugal)', nativeName: 'Português (Portugal)', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'pt-PT', currency: 'EUR', isActive: true, isRtl: false },
  { code: 'ru-RU', name: 'Russian (Russia)', nativeName: 'Русский', direction: 'ltr', dateFormat: 'DD.MM.YYYY', timeFormat: 'HH:mm', numberFormat: 'ru-RU', currency: 'RUB', isActive: true, isRtl: false },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '中文 (简体)', direction: 'ltr', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'zh-CN', currency: 'CNY', isActive: true, isRtl: false },
  { code: 'ja-JP', name: 'Japanese (Japan)', nativeName: '日本語', direction: 'ltr', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'ja-JP', currency: 'JPY', isActive: true, isRtl: false },
  { code: 'ko-KR', name: 'Korean (Korea)', nativeName: '한국어', direction: 'ltr', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'ko-KR', currency: 'KRW', isActive: true, isRtl: false },
  { code: 'ar-SA', name: 'Arabic (Saudi Arabia)', nativeName: 'العربية', direction: 'rtl', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'ar-SA', currency: 'SAR', isActive: true, isRtl: true },
  { code: 'he-IL', name: 'Hebrew (Israel)', nativeName: 'עברית', direction: 'rtl', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'he-IL', currency: 'ILS', isActive: true, isRtl: true },
  { code: 'fa-IR', name: 'Persian (Iran)', nativeName: 'فارسی', direction: 'rtl', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'fa-IR', currency: 'IRR', isActive: true, isRtl: true },
];

const localeUpdateSchema = z.object({
  name: z.string().optional(),
  nativeName: z.string().optional(),
  direction: z.enum(['ltr', 'rtl']).optional(),
  dateFormat: z.string().optional(),
  timeFormat: z.string().optional(),
  numberFormat: z.string().optional(),
  currency: z.string().length(3).optional(),
  isActive: z.boolean().optional(),
  isRtl: z.boolean().optional(),
  pluralRules: z.record(z.string(), z.unknown()).optional(),
});

export const i18nRoutes = new Hono()

  // GET /api/v1/i18n/locales - List locales
  .get('/locales', async (c) => {
    const items = await db.select().from(locales).orderBy(asc(locales.code));
    
    // If no locales in DB, return defaults
    if (items.length === 0) {
      return c.json({ data: DEFAULT_LOCALES });
    }

    return c.json({ data: items });
  })

  // GET /api/v1/i18n/locales/admin - List locales (admin)
  .get('/locales/admin', requirePermission('i18n:read'), async (c) => {
    const items = await db.select().from(locales).orderBy(asc(locales.code));
    
    if (items.length === 0) {
      // Initialize defaults
      for (const locale of DEFAULT_LOCALES) {
        await db.insert(locales).values(locale).onConflictDoNothing();
      }
      const reloaded = await db.select().from(locales).orderBy(asc(locales.code));
      return c.json({ data: reloaded });
    }

    return c.json({ data: items });
  })

  // POST /api/v1/i18n/locales/init - Initialize default locales
  .post('/locales/init', requirePermission('i18n:write'), async (c) => {
    const requestId = c.get('requestId');
    let created = 0;

    for (const locale of DEFAULT_LOCALES) {
      const existing = await db.query.locales.findFirst({
        where: eq(locales.code, locale.code),
      });

      if (!existing) {
        await db.insert(locales).values(locale);
        created++;
      }
    }

    logger.info('i18n.locales.init', 'Default locales initialized', { created, requestId });

    return c.json({ success: true, created });
  })

  // GET /api/v1/i18n/locales/:code - Get locale
  .get('/locales/:code', requirePermission('i18n:read'), async (c) => {
    const code = c.req.param('code');

    const locale = await db.query.locales.findFirst({
      where: eq(locales.code, code),
    });

    if (!locale) {
      return c.json({ error: 'Locale not found' }, 404);
    }

    return c.json({ data: locale });
  })

  // PUT /api/v1/i18n/locales/:code - Update locale
  .put('/locales/:code', requirePermission('i18n:write'), zValidator('json', localeUpdateSchema), async (c) => {
    const code = c.req.param('code');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.locales.findFirst({
      where: eq(locales.code, code),
    });

    if (!existing) {
      return c.json({ error: 'Locale not found' }, 404);
    }

    // Prevent disabling default locale
    if (data.isActive === false && existing.code === 'pt-BR') {
      return c.json({ error: 'Cannot disable default locale' }, 400);
    }

    const [updated] = await db.update(locales)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(locales.code, code))
      .returning();

    logger.info('i18n.locale.updated', 'Locale updated', { code, requestId });

    return c.json({ data: updated });
  })

/**
 * Flattens a nested translation JSON into a flat key->value map.
 * Example: { common: { save: "Salvar" } } => { "common.save": "Salvar" }
 */
function flattenTranslations(input: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenTranslations(value as Record<string, unknown>, fullKey));
    } else {
      result[fullKey] = String(value);
    }
  }
  return result;
}

/**
 * Loads and merges translation catalogs from multiple sources:
 * 1. Core server locales (src/server/i18n/locales/{locale}.json)
 * 2. Active theme locales (themes/{theme}/locales/{locale}.json)
 * 3. Enabled plugin locales (plugins/{slug}/locales/{locale}.json)
 *
 * Later sources override earlier ones for the same key.
 */

export async function loadTranslationCatalog(
  locale: string,
  themeName: string = 'default'
): Promise<TranslationMap> {
  const { readFile } = await import('fs/promises');
  const { existsSync } = await import('fs');
  const merged: TranslationMap = {};

  // Helper to find locale files in both src (dev) and dist (production)
  function findLocaleFile(basePath: string): string | null {
    const candidates = [
      join(PACKAGE_ROOT, 'dist', basePath),     // published package
      join(PACKAGE_ROOT, 'src', basePath),       // development
    ];
    for (const path of candidates) {
      if (existsSync(path)) return path;
    }
    return null;
  }

  // 1. Core server locales
  const corePath = findLocaleFile(`server/i18n/locales/${locale}.json`);
  if (corePath) {
    try {
      const content = JSON.parse(await readFile(corePath, 'utf-8')) as Record<string, unknown>;
      Object.assign(merged, flattenTranslations(content));
    } catch {
      // Catalog missing or malformed is fine
    }
  }

  // 2. Active theme locales. A theme usually ships only a few languages, so
  // fall back to its English catalog instead of showing raw keys.
  const themeLocaleDir = resolve(process.cwd(), 'themes', themeName, 'locales');
  const themePath = existsSync(resolve(themeLocaleDir, `${locale}.json`))
    ? resolve(themeLocaleDir, `${locale}.json`)
    : resolve(themeLocaleDir, 'en.json');
  if (existsSync(themePath)) {
    try {
      const content = JSON.parse(await readFile(themePath, 'utf-8')) as Record<string, unknown>;
      Object.assign(merged, flattenTranslations(content));
    } catch {
      // Catalog missing or malformed is fine
    }
  }

  // 3. Enabled plugin locales
  try {
    const enabledPlugins = await db.select({
      id: plugins.id,
      slug: plugins.slug,
      manifest: plugins.manifest,
    })
    .from(plugins)
    .where(eq(plugins.enabled, true));

    for (const plugin of enabledPlugins) {
      const manifest = plugin.manifest as Record<string, unknown> | undefined;
      const pluginLocales = manifest?.locales as string[] | undefined;
      if (!pluginLocales || !pluginLocales.includes(locale)) continue;

      const pluginLocalePath = resolve(
        process.cwd(),
        'plugins',
        plugin.slug,
        'locales',
        `${locale}.json`
      );
      if (existsSync(pluginLocalePath)) {
        try {
          const content = JSON.parse(await readFile(pluginLocalePath, 'utf-8')) as Record<string, unknown>;
          Object.assign(merged, flattenTranslations(content));
        } catch {
          // Catalog missing or malformed is fine
        }
      }
    }
  } catch {
    // Plugin locale loading failure should not break translation loading
  }

  return merged;
}

// GET /api/v1/i18n/translations/:locale - Get translation catalog for a locale
// Aggregates core + active theme + enabled plugins
i18nRoutes.get('/translations/:locale', async (c) => {
  const locale = c.req.param('locale');

  // Get active theme from settings
  const activeThemeSetting = await db.query.options.findFirst({
    where: eq(options.optionKey, 'active_theme'),
    columns: { optionValue: true },
  });
  const themeName = (activeThemeSetting?.optionValue as string) || 'default';

  const catalog = await loadTranslationCatalog(locale, themeName);

  return c.json({ data: catalog, locale });
});
