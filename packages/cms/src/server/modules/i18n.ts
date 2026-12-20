import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { timingSafeEqual } from 'crypto';
import { db } from '../db';
import { locales, localeStrings } from '../db/schema';
import { and, eq, asc } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';
import { invalidateI18nCache } from '../middleware/i18n-cache';
import {
  loadCatalogWithMeta,
  loadTranslationCatalog,
  getPublicNamespaces,
  getNamespaces,
  getFallbackChain,
  getFallbackChains,
  setFallbackChain,
  upsertStrings,
  updateStringById,
  cleanupNamespace,
  listStrings,
  exportStrings,
  exportUnitsToXliff,
  parseXliff,
  normalizeEntries,
  flattenTranslations,
  listConflicts,
  resolveConflict,
  recordConflict,
  IcuValidationError,
  normalizeNamespace,
  normalizeLocale,
  validateIcuMessage,
  CORE_NAMESPACE,
} from './i18n-service';

export {
  loadTranslationCatalog,
  loadCatalog,
  loadCatalogWithMeta,
  flattenTranslations,
} from './i18n-service';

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

const translationsQuerySchema = z.object({
  namespaces: z.string().optional(),
  limit: z.coerce.number().min(1).max(10000).optional(),
  offset: z.coerce.number().min(0).optional(),
});

const stringBodySchema = z.object({
  namespace: z.string().min(1),
  locale: z.string().min(1),
  key: z.string().min(1),
  value: z.string(),
  description: z.string().nullable().optional(),
  context: z.string().nullable().optional(),
  pluralRule: z.string().nullable().optional(),
});

const updateStringSchema = z.object({
  value: z.string(),
  description: z.string().nullable().optional(),
  context: z.string().nullable().optional(),
  pluralRule: z.string().nullable().optional(),
});

const importSchema = z.object({
  namespace: z.string().optional(),
  locale: z.string().optional(),
  format: z.enum(['json', 'xliff']).default('json'),
  content: z.string().optional(),
  strings: z.union([z.record(z.string(), z.string()), z.array(z.object({
    key: z.string(),
    value: z.string(),
    description: z.string().nullable().optional(),
    context: z.string().nullable().optional(),
    pluralRule: z.string().nullable().optional(),
  }))]).optional(),
  allowInvalidIcu: z.boolean().optional(),
});

const cleanupSchema = z.object({
  namespace: z.string().min(1),
  purge: z.boolean().optional(),
  gracePeriodDays: z.coerce.number().min(0).optional(),
});

const weblateSchema = z.object({
  namespace: z.string().min(1).optional(),
  locale: z.string().min(1).optional(),
  timestamp: z.string().optional(),
  changed_keys: z.array(z.string()).optional(),
  strings: z.record(z.string(), z.string()).optional(),
  // Native Weblate webhook fields (used for cache invalidation).
  language: z.union([
    z.string(),
    z.object({ code: z.string() }).passthrough(),
  ]).optional(),
  component: z.union([
    z.string(),
    z.object({ slug: z.string() }).passthrough(),
  ]).optional(),
  translation: z.string().optional(),
}).passthrough();

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseNamespaces(value?: string): string[] | undefined {
  if (!value) return undefined;
  const list = value.split(',').map((item) => item.trim()).filter(Boolean);
  return list.length > 0 ? list : undefined;
}

function icuErrorResponse(c: any, error: IcuValidationError) {
  return c.json({ error: error.message, details: error.details }, 400);
}

function tokensEqual(expected: string, received: string): boolean {
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  if (expectedBuffer.length !== receivedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, receivedBuffer);
}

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

    await invalidateI18nCache(code);
    logger.info('i18n.locale.updated', 'Locale updated', { code, requestId });

    return c.json({ data: updated });
  })

  // GET /api/v1/i18n/namespaces - List namespaces with string counts
  .get('/namespaces', requirePermission('i18n:read'), async (c) => {
    return c.json({ data: await getNamespaces() });
  })

  // GET /api/v1/i18n/strings - List translation strings (admin)
  .get('/strings', requirePermission('i18n:read'), async (c) => {
    const namespace = c.req.query('namespace') || undefined;
    const locale = c.req.query('locale') || undefined;
    const search = c.req.query('search') || undefined;
    const includeObsolete = c.req.query('includeObsolete') === 'true';
    const page = Math.max(1, Number.parseInt(c.req.query('page') ?? '1', 10) || 1);
    const limit = Math.min(200, Math.max(1, Number.parseInt(c.req.query('limit') ?? '50', 10) || 50));

    const result = await listStrings({
      namespace,
      locale,
      search,
      includeObsolete,
      limit,
      offset: (page - 1) * limit,
    });

    return c.json({
      data: result.items,
      pagination: { page, limit, total: result.total, totalPages: Math.max(1, Math.ceil(result.total / limit)) },
    });
  })

  // POST /api/v1/i18n/strings - Upsert one string
  .post('/strings', requirePermission('i18n:write'), zValidator('json', stringBodySchema), async (c) => {
    const body = c.req.valid('json');
    const user = c.get('user');
    try {
      const result = await upsertStrings({
        namespace: body.namespace,
        locale: body.locale,
        entries: [{
          key: body.key,
          value: body.value,
          description: body.description ?? null,
          context: body.context ?? null,
          pluralRule: body.pluralRule ?? null,
        }],
        updatedBy: user?.id ?? null,
      });
      logger.info('i18n.string.updated', 'Translation string saved', {
        namespace: body.namespace,
        locale: body.locale,
        key: body.key,
        requestId: c.get('requestId'),
      });
      return c.json({ success: true, ...result });
    } catch (error) {
      if (error instanceof IcuValidationError) return icuErrorResponse(c, error);
      throw error;
    }
  })

  // PUT /api/v1/i18n/strings/:id - Update one string by id
  .put('/strings/:id', requirePermission('i18n:write'), zValidator('json', updateStringSchema), async (c) => {
    const id = c.req.param('id');
    if (!UUID_PATTERN.test(id)) return c.json({ error: 'String not found' }, 404);
    const body = c.req.valid('json');
    const user = c.get('user');
    try {
      const updated = await updateStringById(id, { ...body, updatedBy: user?.id ?? null });
      if (!updated) return c.json({ error: 'String not found' }, 404);
      logger.info('i18n.string.updated', 'Translation string saved', {
        namespace: updated.namespace,
        locale: updated.locale,
        key: updated.key,
        requestId: c.get('requestId'),
      });
      return c.json({ data: updated });
    } catch (error) {
      if (error instanceof IcuValidationError) return icuErrorResponse(c, error);
      throw error;
    }
  })

  // POST /api/v1/i18n/import - Import JSON or XLIFF strings
  .post('/import', requirePermission('i18n:write'), zValidator('json', importSchema), async (c) => {
    const body = c.req.valid('json');
    const user = c.get('user');

    try {
      if (body.format === 'xliff') {
        if (!body.content) return c.json({ error: 'content is required for XLIFF import' }, 400);
        const parsed = parseXliff(body.content);
        const locale = normalizeLocale(body.locale || parsed.locale || '');
        if (!locale) return c.json({ error: 'locale is required for XLIFF import' }, 400);

        const grouped = new Map<string, Array<{ key: string; value: string; description?: string | null }>>();
        for (const unit of parsed.units) {
          const namespace = normalizeNamespace(unit.namespace || body.namespace || CORE_NAMESPACE);
          if (!namespace) continue;
          const bucket = grouped.get(namespace) ?? [];
          bucket.push({ key: unit.key, value: unit.value, description: unit.description });
          grouped.set(namespace, bucket);
        }

        let upserted = 0;
        for (const [namespace, entries] of grouped) {
          const result = await upsertStrings({
            namespace,
            locale,
            entries,
            allowInvalidIcu: body.allowInvalidIcu,
            updatedBy: user?.id ?? null,
          });
          upserted += result.upserted;
        }

        logger.info('i18n.import', 'Translations imported', {
          format: 'xliff',
          locale,
          namespaces: [...grouped.keys()],
          upserted,
          requestId: c.get('requestId'),
        });
        return c.json({ success: true, upserted });
      }

      if (!body.namespace || !body.locale) {
        return c.json({ error: 'namespace and locale are required for JSON import' }, 400);
      }
      if (!body.content && !body.strings) {
        return c.json({ error: 'content or strings is required' }, 400);
      }

      let entries;
      if (body.strings) {
        entries = normalizeEntries(body.strings as any);
      } else {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(body.content as string) as Record<string, unknown>;
        } catch {
          return c.json({ error: 'content must be valid JSON' }, 400);
        }
        entries = normalizeEntries(flattenTranslations(data));
      }

      const result = await upsertStrings({
        namespace: body.namespace,
        locale: body.locale,
        entries,
        allowInvalidIcu: body.allowInvalidIcu,
        updatedBy: user?.id ?? null,
      });

      logger.info('i18n.import', 'Translations imported', {
        format: 'json',
        locale: body.locale,
        namespace: body.namespace,
        upserted: result.upserted,
        requestId: c.get('requestId'),
      });
      return c.json({ success: true, ...result });
    } catch (error) {
      if (error instanceof IcuValidationError) return icuErrorResponse(c, error);
      throw error;
    }
  })

  // GET /api/v1/i18n/export - Export strings as JSON or XLIFF
  .get('/export', requirePermission('i18n:write'), async (c) => {
    const locale = c.req.query('locale');
    const namespace = c.req.query('namespace') || undefined;
    const format = c.req.query('format') === 'xliff' ? 'xliff' : 'json';
    if (!locale) return c.json({ error: 'locale is required' }, 400);

    const units = await exportStrings(locale, namespace);
    if (format === 'xliff') {
      const xliff = exportUnitsToXliff(locale, units);
      return c.text(xliff, 200, {
        'Content-Type': 'application/xliff+xml; charset=utf-8',
        'Content-Disposition': `attachment; filename="okcms-${locale}.xliff"`,
      });
    }

    const data: Record<string, string> = {};
    for (const unit of units) data[unit.key] = unit.value;
    return c.json({ locale, namespace: namespace ?? null, data });
  })

  // GET /api/v1/i18n/fallbacks - List fallback chains
  .get('/fallbacks', requirePermission('i18n:read'), async (c) => {
    return c.json({ data: await getFallbackChains() });
  })

  // PUT /api/v1/i18n/fallbacks/:locale - Set a fallback chain
  .put('/fallbacks/:locale', requirePermission('i18n:write'), zValidator('json', z.object({
    fallbacks: z.array(z.string().min(1)),
  })), async (c) => {
    const locale = c.req.param('locale');
    const { fallbacks } = c.req.valid('json');
    const chain = await setFallbackChain(locale, fallbacks);
    await invalidateI18nCache(locale);
    return c.json({ data: { locale, chain } });
  })

  // POST /api/v1/i18n/cleanup - Mark or purge a namespace's strings
  .post('/cleanup', requirePermission('i18n:write'), zValidator('json', cleanupSchema), async (c) => {
    const body = c.req.valid('json');
    const result = await cleanupNamespace(body.namespace, {
      purge: body.purge,
      gracePeriodDays: body.gracePeriodDays,
    });
    logger.info('i18n.cleanup', 'Namespace cleanup finished', {
      namespace: body.namespace,
      ...result,
      requestId: c.get('requestId'),
    });
    return c.json({ success: true, ...result });
  })

  // GET /api/v1/i18n/conflicts - List pending CMS/Weblate conflicts
  .get('/conflicts', requirePermission('i18n:read'), async (c) => {
    const locale = c.req.query('locale') || undefined;
    const status = c.req.query('status') || 'pending';
    return c.json({ data: await listConflicts({ locale, status }) });
  })

  // POST /api/v1/i18n/conflicts/:id/resolve - Resolve a conflict
  .post('/conflicts/:id/resolve', requirePermission('i18n:write'), zValidator('json', z.object({
    resolution: z.enum(['local', 'incoming']),
  })), async (c) => {
    const id = c.req.param('id');
    if (!UUID_PATTERN.test(id)) return c.json({ error: 'Conflict not found' }, 404);
    const { resolution } = c.req.valid('json');
    const user = c.get('user');
    const result = await resolveConflict(id, resolution, user?.id ?? null);
    if (!result.resolved) return c.json({ error: 'Conflict not found' }, 404);
    return c.json({ success: true, value: result.value });
  })

  // POST /api/v1/i18n/webhooks/weblate - Weblate webhook (token authenticated)
  .post('/webhooks/weblate', zValidator('json', weblateSchema), async (c) => {
    const expectedToken = process.env.WEBLATE_WEBHOOK_TOKEN;
    if (!expectedToken) {
      return c.json({ error: 'Weblate webhook is not configured' }, 503);
    }
    const received = c.req.header('X-Webhook-Token') || '';
    if (!tokensEqual(expectedToken, received)) {
      return c.json({ error: 'Invalid webhook token' }, 401);
    }

    const body = c.req.valid('json');
    const nativeLanguage = typeof body.language === 'string'
      ? body.language
      : body.language?.code;
    const nativeComponent = typeof body.component === 'string'
      ? body.component
      : body.component?.slug;
    const namespace = normalizeNamespace(body.namespace ?? nativeComponent ?? CORE_NAMESPACE);
    const locale = normalizeLocale(body.locale ?? nativeLanguage ?? '');
    let timestamp: Date | null = null;
    if (body.timestamp) {
      timestamp = new Date(body.timestamp);
      if (Number.isNaN(timestamp.getTime())) {
        return c.json({ error: 'Invalid timestamp' }, 400);
      }
    }
    const entries = body.strings ? normalizeEntries(body.strings) : [];

    if (entries.length > 0 && !locale) {
      return c.json({ error: 'locale is required when strings are provided' }, 400);
    }

    try {
      let upserted = 0;
      let conflicts = 0;

      for (const entry of entries) {
        const validation = validateIcuMessage(entry.value);
        if (!validation.valid) {
          return c.json({ error: `Invalid ICU message for ${entry.key}: ${validation.error}` }, 400);
        }
      }

      if (entries.length > 0) {
        const existingRows = await db
          .select()
          .from(localeStrings)
          .where(and(eq(localeStrings.namespace, namespace), eq(localeStrings.locale, locale)));

        const existingByKey = new Map(existingRows.map((row) => [row.key, row]));

        const toUpsert: Array<{ key: string; value: string }> = [];
        for (const entry of entries) {
          const existing = existingByKey.get(entry.key);
          const editedInCms = existing && timestamp && existing.updatedAt.getTime() > timestamp.getTime();
          if (editedInCms) {
            await recordConflict({
              namespace,
              key: entry.key,
              locale,
              cmsValue: existing.value,
              incomingValue: entry.value,
              source: 'weblate',
            });
            conflicts += 1;
          } else {
            toUpsert.push({ key: entry.key, value: entry.value });
          }
        }

        if (toUpsert.length > 0) {
          const result = await upsertStrings({ namespace, locale, entries: toUpsert });
          upserted = result.upserted;
        }
      }

      await invalidateI18nCache(locale || undefined);
      logger.info('i18n.weblate.webhook', 'Weblate webhook processed', {
        namespace,
        locale,
        changedKeys: body.changed_keys?.length ?? 0,
        upserted,
        conflicts,
        requestId: c.get('requestId'),
      });

      return c.json({ success: true, upserted, conflicts });
    } catch (error) {
      if (error instanceof IcuValidationError) return icuErrorResponse(c, error);
      throw error;
    }
  })

  // GET /api/v1/i18n/translations/:locale - Public translation catalog
  // Only public namespaces (cms) are exposed. Plugin namespaces are never
  // part of the public catalog, even if the client requests them.
  .get('/translations/:locale', zValidator('query', translationsQuerySchema), async (c) => {
    const locale = c.req.param('locale');
    const { namespaces, limit, offset } = c.req.valid('query');
    const requested = parseNamespaces(namespaces);
    const publicNamespaces = await getPublicNamespaces();
    const namespaceList = requested
      ? requested.filter((ns) => publicNamespaces.includes(ns))
      : publicNamespaces;

    const catalog = await loadCatalogWithMeta(locale, namespaceList);

    if (limit !== undefined) {
      const entries = Object.entries(catalog.data);
      const start = offset ?? 0;
      const pageEntries = entries.slice(start, start + limit);
      return c.json({
        data: Object.fromEntries(pageEntries),
        locale: catalog.locale,
        fallbacks: catalog.fallbacks,
        updatedAt: catalog.updatedAt,
        pagination: {
          limit,
          offset: start,
          total: entries.length,
        },
      });
    }

    return c.json(catalog);
  });
