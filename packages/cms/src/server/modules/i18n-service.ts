import { createHash } from 'crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, resolve } from 'path';
import { and, asc, eq, inArray, like, or, sql } from 'drizzle-orm';
import { parse } from '@formatjs/icu-messageformat-parser';
import IntlMessageFormat from 'intl-messageformat';
import { db } from '../db';
import { localeStrings, localeFallback, localeConflicts, locales } from '../db/schema';
import { cacheGet, cacheSet, invalidateI18nCache, i18nCacheKey } from '../middleware/i18n-cache';
import { escapeXml, unescapeXml } from '../utils/xml';

export const CORE_NAMESPACE = 'cms';
export const DEFAULT_LOCALE = 'en';

export class IcuValidationError extends Error {
  details: Array<{ key: string; error: string }>;

  constructor(details: Array<{ key: string; error: string }>) {
    super(`Invalid ICU message format in ${details.length} string(s): ${details.map((item) => item.key).join(', ')}`);
    this.name = 'IcuValidationError';
    this.details = details;
  }
}

export interface CatalogResult {
  data: Record<string, string>;
  locale: string;
  fallbacks: string[];
  updatedAt: string | null;
}

export interface CatalogEntryInput {
  key: string;
  value: string;
  description?: string | null;
  context?: string | null;
  pluralRule?: string | null;
  isObsolete?: boolean;
}

export interface ExportUnit {
  namespace: string;
  key: string;
  value: string;
  source: string;
  description: string | null;
}

/** Default fallback chains. They are seeded into `locale_fallback` and used
 * when the table has no rows for a locale. */
export const DEFAULT_FALLBACKS: Record<string, string[]> = {
  'pt-BR': ['pt', 'en'],
  'pt-PT': ['pt', 'en'],
  'es-ES': ['es', 'en'],
  'fr-FR': ['fr', 'en'],
  'de-DE': ['de', 'en'],
  'it-IT': ['it', 'en'],
  'ru-RU': ['ru', 'en'],
  'zh-CN': ['zh', 'en'],
  'ja-JP': ['ja', 'en'],
  'ko-KR': ['ko', 'en'],
  'ar-SA': ['ar', 'en'],
  'he-IL': ['he', 'en'],
  'fa-IR': ['fa', 'en'],
};

export function namespaceForTheme(slug: string): string {
  return `theme.${slug}`;
}

export function namespaceForPlugin(slug: string): string {
  return `plugin.${slug}`;
}

export function normalizeNamespace(namespace: string): string {
  return namespace.trim();
}

export function normalizeLocale(locale: string): string {
  return locale.trim();
}

export function checksumOf(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function validateIcuMessage(value: string): { valid: boolean; error?: string } {
  try {
    parse(value);
    // Also make sure the message can be compiled/executed by IntlMessageFormat.
    new IntlMessageFormat(value, 'en');
    return { valid: true };
  } catch (error) {
    return { valid: false, error: (error as Error).message };
  }
}

export function flattenTranslations(input: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenTranslations(value as Record<string, unknown>, fullKey));
    } else if (value !== null && value !== undefined) {
      result[fullKey] = String(value);
    }
  }
  return result;
}

export function normalizeEntries(
  entries: Record<string, string> | Array<{ key: string; value: string; description?: string | null; context?: string | null; pluralRule?: string | null }>
): CatalogEntryInput[] {
  if (Array.isArray(entries)) {
    return entries.map((entry) => ({ ...entry, key: entry.key.trim() })).filter((entry) => entry.key.length > 0);
  }

  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(flat, flattenTranslations({ [key]: value }));
    } else {
      flat[key] = String(value);
    }
  }
  return Object.entries(flat)
    .map(([key, value]) => ({ key: key.trim(), value }))
    .filter((entry) => entry.key.length > 0);
}

export function defaultFallbackChain(locale: string): string[] {
  const normalized = normalizeLocale(locale);
  const configured = DEFAULT_FALLBACKS[normalized];
  const chain: string[] = [normalized];
  if (configured) {
    chain.push(...configured);
  } else if (normalized.includes('-')) {
    chain.push(normalized.split('-')[0]);
  }
  if (normalized !== DEFAULT_LOCALE && !chain.includes(DEFAULT_LOCALE)) {
    chain.push(DEFAULT_LOCALE);
  }
  return [...new Set(chain)];
}

export async function getFallbackChain(locale: string): Promise<string[]> {
  const normalized = normalizeLocale(locale);
  let rows: Array<{ fallbackLocale: string }> = [];
  try {
    rows = await db
      .select({ fallbackLocale: localeFallback.fallbackLocale })
      .from(localeFallback)
      .where(eq(localeFallback.locale, normalized))
      .orderBy(asc(localeFallback.priority));
  } catch {
    // Table missing before migrations run: fall back to built-in defaults.
  }

  const chain = [normalized, ...rows.map((row) => row.fallbackLocale)];
  if (normalized !== DEFAULT_LOCALE && !chain.includes(DEFAULT_LOCALE)) {
    chain.push(DEFAULT_LOCALE);
  }
  return [...new Set(chain)];
}

export async function getFallbackChains(): Promise<Record<string, string[]>> {
  const known = new Set(Object.keys(DEFAULT_FALLBACKS));
  try {
    const fallbackRows = await db
      .selectDistinct({ locale: localeFallback.locale })
      .from(localeFallback);
    for (const row of fallbackRows) known.add(row.locale);
    const localeRows = await db.selectDistinct({ code: locales.code }).from(locales);
    for (const row of localeRows) known.add(row.code);
  } catch {
    // Tables may be missing before migrations run; the defaults still apply.
  }
  const result: Record<string, string[]> = {};
  for (const locale of [...known].sort()) {
    result[locale] = await getFallbackChain(locale);
  }
  return result;
}

export async function setFallbackChain(locale: string, fallbacks: string[]): Promise<string[]> {
  const normalized = normalizeLocale(locale);
  const normalizedFallbacks = fallbacks.map((item) => item.trim()).filter((item) => item && item !== normalized);
  await db.delete(localeFallback).where(eq(localeFallback.locale, normalized));
  const unique = [...new Set(normalizedFallbacks)];
  if (unique.length > 0) {
    await db.insert(localeFallback).values(
      unique.map((fallbackLocale, index) => ({
        locale: normalized,
        fallbackLocale,
        priority: index + 1,
      }))
    );
  }
  return getFallbackChain(normalized);
}

export async function loadCatalogWithMeta(locale: string, namespaces?: string[]): Promise<CatalogResult> {
  const normalizedLocale = normalizeLocale(locale);
  const normalizedNamespaces = namespaces?.map((item) => item.trim()).filter(Boolean);
  const cacheKey = i18nCacheKey(normalizedLocale, normalizedNamespaces);

  const cached = await cacheGet(cacheKey);
  if (cached && typeof cached === 'object') {
    return cached as CatalogResult;
  }

  const chain = await getFallbackChain(normalizedLocale);
  let rows: Array<{
    namespace: string;
    key: string;
    locale: string;
    value: string;
    updatedAt: Date;
  }> = [];

  try {
    const conditions = [
      inArray(localeStrings.locale, chain),
      eq(localeStrings.isObsolete, false),
    ];
    if (normalizedNamespaces && normalizedNamespaces.length > 0) {
      conditions.push(inArray(localeStrings.namespace, normalizedNamespaces));
    }

    rows = await db
      .select({
        namespace: localeStrings.namespace,
        key: localeStrings.key,
        locale: localeStrings.locale,
        value: localeStrings.value,
        updatedAt: localeStrings.updatedAt,
      })
      .from(localeStrings)
      .where(and(...conditions));
  } catch {
    rows = [];
  }

  const byLocale = new Map<string, typeof rows>();
  for (const row of rows) {
    const bucket = byLocale.get(row.locale) ?? [];
    bucket.push(row);
    byLocale.set(row.locale, bucket);
  }

  // Apply the weakest fallback first so stronger locales override it.
  const data: Record<string, string> = {};
  let updatedAt: Date | null = null;
  for (const chainLocale of [...chain].reverse()) {
    for (const row of byLocale.get(chainLocale) ?? []) {
      data[row.key] = row.value;
      if (!updatedAt || row.updatedAt > updatedAt) updatedAt = row.updatedAt;
    }
  }

  const result: CatalogResult = {
    data,
    locale: normalizedLocale,
    fallbacks: chain,
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
  };

  await cacheSet(cacheKey, result, normalizedLocale);
  return result;
}

export async function loadCatalog(locale: string, namespaces?: string[]): Promise<Record<string, string>> {
  return (await loadCatalogWithMeta(locale, namespaces)).data;
}

export async function resolveKey(namespace: string, key: string, locale: string): Promise<string | null> {
  const chain = await getFallbackChain(locale);
  try {
    const rows = await db
      .select({ locale: localeStrings.locale, value: localeStrings.value })
      .from(localeStrings)
      .where(
        and(
          eq(localeStrings.namespace, namespace),
          eq(localeStrings.key, key),
          eq(localeStrings.isObsolete, false),
          inArray(localeStrings.locale, chain)
        )
      );
    const byLocale = new Map(rows.map((row) => [row.locale, row.value]));
    for (const candidate of chain) {
      const value = byLocale.get(candidate);
      if (value !== undefined) return value;
    }
  } catch {
    // ignore
  }
  return null;
}

/** Namespace prefixes the admin lookup treats as already qualified; such keys
 * never fall back to another namespace. Keep in sync with `resolveRaw` in
 * `admin/src/hooks/translation-context.tsx`. */
const KNOWN_NAMESPACE_PREFIXES = ['cms.', 'theme.', 'plugin.'];

/**
 * Resolves a key against the loaded catalog exactly like the admin UI does:
 * exact match, then the core namespace for unprefixed keys, then a unique
 * suffix across the loaded namespaces. Ambiguous suffixes are not guessed.
 *
 * `i18n:validate` uses this so a key that resolves at runtime is not reported
 * as missing, while a key with a wrong prefix still is.
 */
export function resolveCatalogKey(loadedKeys: Iterable<string>, key: string): string | undefined {
  const keys = loadedKeys instanceof Set ? loadedKeys : new Set(loadedKeys);
  if (keys.has(key)) return key;
  if (KNOWN_NAMESPACE_PREFIXES.some((prefix) => key.startsWith(prefix))) return undefined;
  const coreKey = `${CORE_NAMESPACE}.${key}`;
  if (keys.has(coreKey)) return coreKey;
  const suffix = `.${key}`;
  const matches: string[] = [];
  for (const candidate of keys) if (candidate.endsWith(suffix)) matches.push(candidate);
  return matches.length === 1 ? matches[0] : undefined;
}

/** Namespaces active for the public site: core only.
 * Plugin translations are loaded on demand in the admin UI only when the
 * user navigates to a plugin's management page (/plugins/:slug/*). They are
 * never part of the public SSR catalog or the public i18n API. */
export async function getPublicNamespaces(): Promise<string[]> {
  return [CORE_NAMESPACE];
}

/**
 * Loads the merged public catalog used by SSR: core UI strings
 * (plugin translations are loaded on demand in the admin UI only). */
export async function loadTranslationCatalog(
  locale: string
): Promise<Record<string, string>> {
  const namespaces = await getPublicNamespaces();
  return loadCatalog(locale, namespaces);
}

export async function getNamespaces(): Promise<Array<{ namespace: string; strings: number; locales: string[]; updatedAt: string | null }>> {
  try {
    const rows = await db
      .select({
        namespace: localeStrings.namespace,
        strings: sql<number>`count(*)::int`,
        locales: sql<string[]>`array_agg(distinct ${localeStrings.locale})`,
        updatedAt: sql<Date | null>`max(${localeStrings.updatedAt})`,
      })
      .from(localeStrings)
      .where(eq(localeStrings.isObsolete, false))
      .groupBy(localeStrings.namespace)
      .orderBy(asc(localeStrings.namespace));

    return rows.map((row) => ({
      namespace: row.namespace,
      strings: Number(row.strings ?? 0),
      locales: row.locales ?? [],
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
    }));
  } catch {
    return [];
  }
}

export interface UpsertResult {
  upserted: number;
  obsolete: number;
}

export interface PluginCatalogFile {
  path: string;
  format: 'json' | 'xliff';
  locale?: string;
}

function isCatalogArtifact(name: string): boolean {
  return (
    name === 'en.json' ||
    name.startsWith('en.') ||
    name.endsWith('.json') ||
    name.endsWith('.xliff') ||
    name.endsWith('.xlf')
  );
}

/**
 * Finds the translation artifacts a plugin package ships: JSON and XLIFF
 * catalogs under `i18n/`, plus the legacy `locales/` folder.
 */
export function findPluginCatalogFiles(pluginDir: string): PluginCatalogFile[] {
  const found: PluginCatalogFile[] = [];
  for (const dirName of ['i18n', 'locales']) {
    const dir = join(pluginDir, dirName);
    if (!existsSync(dir)) continue;
    let names: string[];
    try {
      names = readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names.sort()) {
      const lower = name.toLowerCase();
      const isJson = lower.endsWith('.json');
      const isXliff = lower.endsWith('.xliff') || lower.endsWith('.xlf');
      if (!isJson && !isXliff) continue;
      if (dirName === 'i18n' && !isCatalogArtifact(name)) continue;
      const base = name.replace(/\.(json|xliff|xlf)$/i, '');
      // Locale comes from the file name when it looks like one (en, pt-BR);
      // otherwise XLIFF target-language decides and JSON is skipped.
      const locale = /^[a-z]{2}(-[A-Za-z0-9]+)?$/.test(base) ? base : undefined;
      found.push({ path: join(dir, name), format: isXliff ? 'xliff' : 'json', locale });
    }
  }
  return found;
}

/** Parses one plugin catalog artifact into locale + fully qualified entries. */
export function parsePluginCatalogFile(
  content: string,
  format: 'json' | 'xliff',
  localeFromFile?: string
): { locale: string; entries: CatalogEntryInput[] } {
  if (format === 'xliff') {
    const parsed = parseXliff(content);
    const locale = localeFromFile ?? parsed.locale;
    if (!locale) throw new Error('XLIFF has no target-language and the file name carries no locale');
    return {
      locale,
      entries: parsed.units.map((unit) => ({
        key: unit.key,
        value: unit.value,
        description: unit.description || undefined,
      })),
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    throw new Error(`Invalid JSON: ${(error as Error).message}`);
  }
  if (!localeFromFile) throw new Error('JSON catalog file name must carry the locale (e.g. pt-BR.json)');
  // normalizeEntries also flattens nested objects at runtime, which its
  // flat-record type does not express.
  return { locale: localeFromFile, entries: normalizeEntries(parsed as Record<string, string>) };
}

/** Namespace a catalog key belongs to: `plugin.<slug>` for plugin keys. */
function namespaceOfKey(key: string): string {
  const parts = key.split('.');
  if (parts.length > 2 && parts[0] === 'plugin') return `${parts[0]}.${parts[1]}`;
  return parts[0];
}

export interface PluginImportResult {
  imported: number;
  warnings: string[];
}

/**
 * Imports every translation artifact shipped by a plugin into `locale_strings`.
 * Best effort: unreadable or invalid files are reported as warnings and never
 * abort the import, because plugin activation must not fail over translations.
 */
export async function importPluginCatalog(
  pluginDir: string,
  options: { updatedBy?: string | null } = {}
): Promise<PluginImportResult> {
  let imported = 0;
  const warnings: string[] = [];

  for (const file of findPluginCatalogFiles(pluginDir)) {
    try {
      const { locale, entries } = parsePluginCatalogFile(
        readFileSync(file.path, 'utf-8'),
        file.format,
        file.locale
      );
      if (entries.length === 0) {
        warnings.push(`${file.path}: no entries`);
        continue;
      }
      const grouped = new Map<string, CatalogEntryInput[]>();
      for (const entry of entries) {
        const bucket = grouped.get(namespaceOfKey(entry.key)) ?? [];
        bucket.push(entry);
        grouped.set(namespaceOfKey(entry.key), bucket);
      }
      for (const [namespace, namespaceEntries] of grouped) {
        await upsertStrings({
          namespace,
          locale,
          entries: namespaceEntries,
          updatedBy: options.updatedBy ?? null,
        });
        imported += namespaceEntries.length;
      }
    } catch (error) {
      warnings.push(`${file.path}: ${(error as Error).message}`);
    }
  }

  return { imported, warnings };
}

export async function upsertStrings(input: {
  namespace: string;
  locale: string;
  entries: CatalogEntryInput[];
  allowInvalidIcu?: boolean;
  updatedBy?: string | null;
}): Promise<UpsertResult> {
  const namespace = normalizeNamespace(input.namespace);
  const locale = normalizeLocale(input.locale);
  if (!namespace) throw new Error('Namespace is required');
  if (!locale) throw new Error('Locale is required');

  const invalid: Array<{ key: string; error: string }> = [];
  const prepared: Array<CatalogEntryInput & { checksum: string; isObsolete: boolean }> = [];

  for (const entry of input.entries) {
    const validation = validateIcuMessage(entry.value);
    if (!validation.valid) {
      if (!input.allowInvalidIcu) {
        invalid.push({ key: entry.key, error: validation.error ?? 'Invalid ICU syntax' });
        continue;
      }
      prepared.push({
        ...entry,
        checksum: checksumOf(entry.value),
        isObsolete: true,
      });
      continue;
    }
    prepared.push({
      ...entry,
      checksum: checksumOf(entry.value),
      isObsolete: entry.isObsolete ?? false,
    });
  }

  if (invalid.length > 0) {
    throw new IcuValidationError(invalid);
  }

  const now = new Date();
  let obsolete = 0;
  const existingByKey = new Map<string, typeof localeStrings.$inferSelect>();
  if (prepared.length > 0) {
    const existingRows = await db
      .select()
      .from(localeStrings)
      .where(
        and(
          eq(localeStrings.namespace, namespace),
          eq(localeStrings.locale, locale),
          inArray(localeStrings.key, prepared.map((entry) => entry.key))
        )
      );
    for (const row of existingRows) existingByKey.set(row.key, row);
  }

  for (const entry of prepared) {
    if (entry.isObsolete) obsolete += 1;
    const existing = existingByKey.get(entry.key);
    const description = entry.description ?? existing?.description ?? null;
    const context = entry.context ?? existing?.context ?? null;
    const pluralRule = entry.pluralRule ?? existing?.pluralRule ?? null;
    const updatedBy = input.updatedBy ?? existing?.updatedBy ?? null;
    await db
      .insert(localeStrings)
      .values({
        namespace,
        key: entry.key,
        locale,
        value: entry.value,
        description,
        context,
        pluralRule,
        isObsolete: entry.isObsolete,
        checksum: entry.checksum,
        updatedBy,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [localeStrings.namespace, localeStrings.key, localeStrings.locale],
        set: {
          value: entry.value,
          description,
          context,
          pluralRule,
          isObsolete: entry.isObsolete,
          checksum: entry.checksum,
          updatedBy,
          updatedAt: now,
        },
      });
  }

  await invalidateI18nCache(locale);
  return { upserted: prepared.length, obsolete };
}

export async function updateStringById(
  id: string,
  input: { value: string; description?: string | null; context?: string | null; pluralRule?: string | null; updatedBy?: string | null }
): Promise<{ id: string; locale: string; namespace: string; key: string; value: string; updatedAt: string } | null> {
  const validation = validateIcuMessage(input.value);
  if (!validation.valid) {
    throw new IcuValidationError([{ key: id, error: validation.error ?? 'Invalid ICU syntax' }]);
  }

  const [existing] = await db.select().from(localeStrings).where(eq(localeStrings.id, id)).limit(1);
  if (!existing) return null;

  const now = new Date();
  const [updated] = await db
    .update(localeStrings)
    .set({
      value: input.value,
      description: input.description === undefined ? existing.description : input.description,
      context: input.context === undefined ? existing.context : input.context,
      pluralRule: input.pluralRule === undefined ? existing.pluralRule : input.pluralRule,
      checksum: checksumOf(input.value),
      isObsolete: false,
      updatedBy: input.updatedBy ?? existing.updatedBy,
      updatedAt: now,
    })
    .where(eq(localeStrings.id, id))
    .returning();

  await invalidateI18nCache(updated.locale);
  return {
    id: updated.id,
    locale: updated.locale,
    namespace: updated.namespace,
    key: updated.key,
    value: updated.value,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function cleanupNamespace(
  namespace: string,
  options: { purge?: boolean; gracePeriodDays?: number } = {}
): Promise<{ markedObsolete: number; deleted: number }> {
  const normalized = normalizeNamespace(namespace);
  const graceDays = options.gracePeriodDays ?? 0;
  let deleted = 0;
  let markedObsolete = 0;

  if (options.purge) {
    const result = await db
      .delete(localeStrings)
      .where(eq(localeStrings.namespace, normalized))
      .returning({ id: localeStrings.id });
    deleted = result.length;
  } else {
    const result = await db
      .update(localeStrings)
      .set({ isObsolete: true, updatedAt: new Date() })
      .where(and(eq(localeStrings.namespace, normalized), eq(localeStrings.isObsolete, false)))
      .returning({ id: localeStrings.id });
    markedObsolete = result.length;

    if (graceDays > 0) {
      const cutoff = new Date(Date.now() - graceDays * 24 * 60 * 60 * 1000);
      const purged = await db
        .delete(localeStrings)
        .where(
          and(
            eq(localeStrings.namespace, normalized),
            eq(localeStrings.isObsolete, true),
            sql`${localeStrings.updatedAt} < ${cutoff}`
          )
        )
        .returning({ id: localeStrings.id });
      deleted = purged.length;
    }
  }

  await invalidateI18nCache();
  return { markedObsolete, deleted };
}

export async function listStrings(options: {
  namespace?: string;
  locale?: string;
  search?: string;
  includeObsolete?: boolean;
  limit?: number;
  offset?: number;
}): Promise<{ items: Array<typeof localeStrings.$inferSelect>; total: number }> {
  const conditions = [] as any[];
  if (options.namespace) conditions.push(eq(localeStrings.namespace, options.namespace));
  if (options.locale) conditions.push(eq(localeStrings.locale, options.locale));
  if (!options.includeObsolete) conditions.push(eq(localeStrings.isObsolete, false));
  if (options.search) {
    conditions.push(
      or(
        like(localeStrings.key, `%${options.search}%`),
        like(localeStrings.value, `%${options.search}%`)
      )
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 500);
  const offset = Math.max(options.offset ?? 0, 0);

  const [items, totalRows] = await Promise.all([
    db.select().from(localeStrings).where(where).orderBy(asc(localeStrings.namespace), asc(localeStrings.key)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)::int` }).from(localeStrings).where(where),
  ]);

  return { items, total: Number(totalRows[0]?.count ?? 0) };
}

// ---------------------------------------------------------------------------
// XLIFF 1.2 import/export
// ---------------------------------------------------------------------------


export function exportUnitsToXliff(locale: string, units: ExportUnit[]): string {
  const groups = new Map<string, ExportUnit[]>();
  for (const unit of units) {
    const bucket = groups.get(unit.namespace) ?? [];
    bucket.push(unit);
    groups.set(unit.namespace, bucket);
  }

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">',
    `  <file source-language="${escapeXml(DEFAULT_LOCALE)}" target-language="${escapeXml(locale)}" datatype="plaintext" original="okcms">`,
    '    <body>',
  ];

  for (const [namespace, groupUnits] of groups) {
    lines.push(`      <group id="${escapeXml(namespace)}">`);
    for (const unit of groupUnits) {
      lines.push(`        <trans-unit id="${escapeXml(unit.key)}">`);
      lines.push(`          <source>${escapeXml(unit.source)}</source>`);
      lines.push(`          <target>${escapeXml(unit.value)}</target>`);
      if (unit.description) lines.push(`          <note>${escapeXml(unit.description)}</note>`);
      lines.push('        </trans-unit>');
    }
    lines.push('      </group>');
  }

  lines.push('    </body>');
  lines.push('  </file>');
  lines.push('</xliff>');
  return lines.join('\n') + '\n';
}

export function parseXliff(xml: string): { locale?: string; units: ExportUnit[] } {
  const localeMatch = xml.match(/target-language="([^"]+)"/);
  const units: ExportUnit[] = [];

  const groupRegex = /<group\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/group>/g;
  const groups = [...xml.matchAll(groupRegex)];

  const parseUnits = (body: string, groupNamespace: string) => {
    const unitRegex = /<trans-unit\b([^>]*)>([\s\S]*?)<\/trans-unit>/g;
    for (const match of body.matchAll(unitRegex)) {
      const attrs = match[1];
      const inner = match[2];
      const idMatch = attrs.match(/\bid="([^"]+)"/);
      const namespaceAttr = attrs.match(/\bdata-namespace="([^"]+)"/);
      const key = idMatch ? unescapeXml(idMatch[1]) : '';
      if (!key) continue;
      const sourceMatch = inner.match(/<source[^>]*>([\s\S]*?)<\/source>/);
      const targetMatch = inner.match(/<target[^>]*>([\s\S]*?)<\/target>/);
      const noteMatch = inner.match(/<note[^>]*>([\s\S]*?)<\/note>/);
      units.push({
        namespace: namespaceAttr ? unescapeXml(namespaceAttr[1]) : groupNamespace,
        key,
        source: sourceMatch ? unescapeXml(sourceMatch[1].trim()) : '',
        value: targetMatch ? unescapeXml(targetMatch[1].trim()) : '',
        description: noteMatch ? unescapeXml(noteMatch[1].trim()) : null,
      });
    }
  };

  if (groups.length > 0) {
    for (const group of groups) {
      parseUnits(group[2], unescapeXml(group[1]));
    }
  } else {
    // Flat XLIFF without groups: namespace comes from data-namespace or the caller.
    parseUnits(xml, '');
  }

  return { locale: localeMatch ? localeMatch[1] : undefined, units };
}

export async function exportStrings(locale: string, namespace?: string): Promise<ExportUnit[]> {
  const conditions = [eq(localeStrings.locale, locale), eq(localeStrings.isObsolete, false)];
  if (namespace) conditions.push(eq(localeStrings.namespace, namespace));

  const rows = await db
    .select()
    .from(localeStrings)
    .where(and(...conditions))
    .orderBy(asc(localeStrings.namespace), asc(localeStrings.key));

  if (locale === DEFAULT_LOCALE) {
    return rows.map((row) => ({
      namespace: row.namespace,
      key: row.key,
      value: row.value,
      source: row.value,
      description: row.description,
    }));
  }

  const sourceConditions = [eq(localeStrings.locale, DEFAULT_LOCALE), eq(localeStrings.isObsolete, false)];
  if (namespace) sourceConditions.push(eq(localeStrings.namespace, namespace));
  const sourceRows = await db
    .select()
    .from(localeStrings)
    .where(and(...sourceConditions))
    .orderBy(asc(localeStrings.namespace), asc(localeStrings.key));

  const targetByKey = new Map(rows.map((row) => [`${row.namespace}|${row.key}`, row]));
  const sourceByKey = new Map(sourceRows.map((row) => [`${row.namespace}|${row.key}`, row]));
  const keys = new Set<string>([
    ...rows.map((row) => `${row.namespace}|${row.key}`),
    ...sourceRows.map((row) => `${row.namespace}|${row.key}`),
  ]);

  return [...keys].sort().map((composite) => {
    const target = targetByKey.get(composite);
    const source = sourceByKey.get(composite);
    const row = target ?? source!;
    return {
      namespace: row.namespace,
      key: row.key,
      value: target?.value ?? '',
      source: source?.value ?? target?.value ?? '',
      description: target?.description ?? source?.description ?? null,
    };
  });
}

/** Matches `t('key')`, `t("key", "Default")`, `tp(...)` and `translate(...)`,
 * capturing an optional literal second argument used as the default text. */
const KEY_CALL_REGEX =
  /(?:\b|\()(?:t|tp|translate)\(\s*(['"`])([^'"`]+)\1(?:\s*,\s*(['"`])((?:[^'"`\\]|\\.)*)\3)?/g;

export interface ExtractedEntry {
  key: string;
  /** Literal default text passed as the second argument of the call. */
  defaultValue?: string;
}

/** Unescapes the quote/backslash escapes a string literal may carry. */
function unescapeLiteral(value: string): string {
  return value.replace(/\\(['"`\\])/g, '$1');
}

/** Extracts literal translation keys and their optional literal defaults. */
export function extractEntriesFromSource(source: string): ExtractedEntry[] {
  const entries = new Map<string, string | undefined>();
  for (const match of source.matchAll(KEY_CALL_REGEX)) {
    const key = match[2].trim();
    if (!key || key.includes('${')) continue;
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(key)) continue;
    if (!key.includes('.')) continue;
    const literal = match[4];
    const defaultValue =
      literal !== undefined && !literal.includes('${') ? unescapeLiteral(literal) : undefined;
    if (!entries.has(key)) entries.set(key, defaultValue);
    else if (entries.get(key) === undefined && defaultValue !== undefined) entries.set(key, defaultValue);
  }
  return [...entries].map(([key, defaultValue]) =>
    defaultValue === undefined ? { key } : { key, defaultValue }
  );
}

/** Extracts literal translation keys from a source string. */
export function extractKeysFromSource(source: string): string[] {
  return extractEntriesFromSource(source).map((entry) => entry.key);
}

export function inferNamespaceFromPath(filePath: string, projectRoot: string = process.cwd()): string {
  const rel = relative(projectRoot, resolve(filePath)).replace(/\\/g, '/');
  const themeMatch = rel.match(/(?:^|\/)themes\/([^/]+)\//);
  if (themeMatch) return namespaceForTheme(themeMatch[1]);
  const pluginMatch = rel.match(/(?:^|\/)plugins\/([^/]+)\//);
  if (pluginMatch) return namespaceForPlugin(pluginMatch[1]);
  return CORE_NAMESPACE;
}

function walkSourceFiles(dir: string, output: string[]): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walkSourceFiles(full, output);
    else if (/\.(ts|tsx|js|jsx)$/.test(entry)) output.push(full);
  }
}

export interface ExtractedKeys {
  namespace: string;
  keys: string[];
  /** Literal defaults found next to the keys, keyed by translation key. */
  defaults: Record<string, string>;
}

/** Scans admin sources, themes and plugins for `t('key')` style calls. */
export function extractKeysFromProject(projectRoot: string = process.cwd()): ExtractedKeys[] {
  const roots: Array<{ dir: string; namespace?: string }> = [];
  const adminCandidates = [join(projectRoot, 'packages/cms/admin/src'), join(projectRoot, 'admin/src')];
  for (const candidate of adminCandidates) {
    if (existsSync(candidate)) {
      roots.push({ dir: candidate, namespace: CORE_NAMESPACE });
      break;
    }
  }
  // The catalog only serves the admin UI (core + plugin management pages),
  // so theme sources are deliberately not scanned.
  const pluginsDir = join(projectRoot, 'plugins');
  if (existsSync(pluginsDir)) {
    for (const slug of readdirSync(pluginsDir)) {
      for (const sub of ['src', 'admin/src', 'server']) {
        const src = join(pluginsDir, slug, sub);
        if (existsSync(src)) roots.push({ dir: src, namespace: namespaceForPlugin(slug) });
      }
    }
  }

  const byNamespace = new Map<string, { keys: Set<string>; defaults: Record<string, string> }>();
  for (const root of roots) {
    const files: string[] = [];
    walkSourceFiles(root.dir, files);
    for (const file of files) {
      const namespace = root.namespace ?? inferNamespaceFromPath(file, projectRoot);
      const entries = extractEntriesFromSource(readFileSync(file, 'utf-8'));
      if (entries.length === 0) continue;
      const bucket = byNamespace.get(namespace) ?? { keys: new Set<string>(), defaults: {} };
      for (const entry of entries) {
        bucket.keys.add(entry.key);
        if (entry.defaultValue !== undefined && bucket.defaults[entry.key] === undefined) {
          bucket.defaults[entry.key] = entry.defaultValue;
        }
      }
      byNamespace.set(namespace, bucket);
    }
  }

  return [...byNamespace.entries()]
    .map(([namespace, bucket]) => ({ namespace, keys: [...bucket.keys].sort(), defaults: bucket.defaults }))
    .sort((a, b) => a.namespace.localeCompare(b.namespace));
}

/** Tests a single translation message with ICU formatting. Falls back to
 * plain interpolation when the message is not valid ICU. */
export function formatTranslationMessage(
  message: string,
  locale: string,
  params?: Record<string, string | number>
): string {
  try {
    const formatter = new IntlMessageFormat(message, locale);
    return String(formatter.format(params ?? {}));
  } catch {
    if (!params) return message;
    return Object.entries(params).reduce(
      (text, [key, value]) => text.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
      message
    );
  }
}

// ---------------------------------------------------------------------------
// Conflict tracking (CMS vs Weblate)
// ---------------------------------------------------------------------------

export async function recordConflict(input: {
  namespace: string;
  key: string;
  locale: string;
  cmsValue: string | null;
  incomingValue: string;
  source?: string;
}): Promise<void> {
  const now = new Date();
  await db
    .insert(localeConflicts)
    .values({
      namespace: input.namespace,
      key: input.key,
      locale: input.locale,
      cmsValue: input.cmsValue,
      incomingValue: input.incomingValue,
      source: input.source ?? 'weblate',
      status: 'pending',
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: [localeConflicts.namespace, localeConflicts.key, localeConflicts.locale, localeConflicts.status],
      set: {
        cmsValue: input.cmsValue,
        incomingValue: input.incomingValue,
        source: input.source ?? 'weblate',
        createdAt: now,
        resolvedAt: null,
        resolvedBy: null,
      },
    });
}

export async function listConflicts(options: { locale?: string; status?: string } = {}) {
  const conditions = [] as any[];
  if (options.locale) conditions.push(eq(localeConflicts.locale, options.locale));
  conditions.push(eq(localeConflicts.status, options.status ?? 'pending'));
  return db.select().from(localeConflicts).where(and(...conditions));
}

export async function resolveConflict(
  id: string,
  resolution: 'local' | 'incoming',
  resolvedBy?: string | null
): Promise<{ resolved: false } | { resolved: true; value: string | null }> {
  const [conflict] = await db.select().from(localeConflicts).where(eq(localeConflicts.id, id)).limit(1);
  if (!conflict) return { resolved: false };

  let value: string | null = null;
  if (resolution === 'incoming') {
    await upsertStrings({
      namespace: conflict.namespace,
      locale: conflict.locale,
      entries: [{ key: conflict.key, value: conflict.incomingValue }],
      updatedBy: resolvedBy ?? null,
    });
    value = conflict.incomingValue;
  }

  await db
    .update(localeConflicts)
    .set({ status: 'resolved', resolvedAt: new Date(), resolvedBy: resolvedBy ?? null })
    .where(eq(localeConflicts.id, id));

  return { resolved: true, value };
}
