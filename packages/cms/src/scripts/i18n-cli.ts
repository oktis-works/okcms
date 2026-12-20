#!/usr/bin/env bun
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../server/db';
import { localeStrings } from '../server/db/schema';
import {
  CORE_NAMESPACE,
  DEFAULT_LOCALE,
  extractKeysFromProject,
  extractKeysFromSource,
  inferNamespaceFromPath,
  normalizeEntries,
  flattenTranslations,
  parseXliff,
  exportStrings,
  exportUnitsToXliff,
  resolveCatalogKey,
  upsertStrings,
  listStrings,
  cleanupNamespace,
  listConflicts,
  resolveConflict,
  validateIcuMessage,
  IcuValidationError,
} from '../server/modules/i18n-service';
import { closeI18nCache } from '../server/middleware/i18n-cache';
import { closePool } from '../server/db';

export { extractKeysFromProject, extractKeysFromSource, inferNamespaceFromPath };

function humanizeKey(key: string): string {
  const last = key.split('.').pop() ?? key;
  const words = last.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  if (!words) return key;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function diffExtractedKeys(extracted: string[], existing: string[]): {
  missingInDb: string[];
  unused: string[];
} {
  const existingSet = new Set(existing);
  const extractedSet = new Set(extracted);
  return {
    missingInDb: extracted.filter((key) => !existingSet.has(key)).sort(),
    unused: existing.filter((key) => !extractedSet.has(key)).sort(),
  };
}

async function fetchStringsFor(namespace?: string, locale?: string): Promise<Array<typeof localeStrings.$inferSelect>> {
  const conditions = [] as any[];
  if (namespace) conditions.push(eq(localeStrings.namespace, namespace));
  if (locale) conditions.push(eq(localeStrings.locale, locale));
  if (conditions.length === 0) return db.select().from(localeStrings);
  return db.select().from(localeStrings).where(and(...conditions));
}

export async function i18nExtract(options: {
  dryRun?: boolean;
  locale?: string;
  namespace?: string;
  root?: string;
} = {}): Promise<{ namespaces: Record<string, { extracted: number; missing: string[]; received: number }> }> {
  const root = options.root ?? process.cwd();
  const locale = options.locale ?? DEFAULT_LOCALE;
  const extracted = extractKeysFromProject(root);
  const summary: Record<string, { extracted: number; missing: string[]; received: number }> = {};

  for (const group of extracted) {
    if (options.namespace && group.namespace !== options.namespace) continue;
    const rows = await db
      .select({ key: localeStrings.key })
      .from(localeStrings)
      .where(and(eq(localeStrings.namespace, group.namespace), eq(localeStrings.locale, locale)));
    const existing = new Set(rows.map((row) => row.key));
    const missing = group.keys.filter((key) => !existing.has(key));

    if (!options.dryRun && missing.length > 0) {
      await upsertStrings({
        namespace: group.namespace,
        locale,
        entries: missing.map((key) => ({
          key,
          // A literal default written next to the call beats the humanizer.
          value: group.defaults[key] ?? humanizeKey(key),
          description: 'Extracted from code',
        })),
      });
    }

    summary[group.namespace] = {
      extracted: group.keys.length,
      missing,
      received: options.dryRun ? 0 : missing.length,
    };
  }

  return { namespaces: summary };
}

export async function i18nValidate(options: {
  namespace?: string;
  locale?: string;
  root?: string;
} = {}): Promise<{
  namespaces: Record<string, { missingInDb: string[]; unused: string[]; invalidIcu: Array<{ key: string; error: string }> }>;
  missingInDb: number;
  unused: number;
  invalidIcu: number;
}> {
  const root = options.root ?? process.cwd();
  const locale = options.locale ?? DEFAULT_LOCALE;
  const extracted = extractKeysFromProject(root);
  const byNamespace = new Map<string, string[]>();
  for (const group of extracted) {
    if (options.namespace && group.namespace !== options.namespace) continue;
    byNamespace.set(group.namespace, group.keys);
  }

  const rows = await db
    .select({ namespace: localeStrings.namespace, key: localeStrings.key, value: localeStrings.value })
    .from(localeStrings)
    .where(
      and(
        eq(localeStrings.locale, locale),
        eq(localeStrings.isObsolete, false),
        // Scoped validation resolves against the scoped catalog only, which is
        // what the admin has registered for that namespace.
        ...(options.namespace ? [eq(localeStrings.namespace, options.namespace)] : [])
      )
    );

  if (!options.namespace) {
    for (const row of rows) {
      if (!byNamespace.has(row.namespace)) byNamespace.set(row.namespace, []);
    }
  }

  const loaded = new Set(rows.map((row) => row.key));
  const rowsByNamespace = new Map<string, typeof rows>();
  for (const row of rows) {
    const bucket = rowsByNamespace.get(row.namespace) ?? [];
    bucket.push(row);
    rowsByNamespace.set(row.namespace, bucket);
  }

  const result: Record<string, { missingInDb: string[]; unused: string[]; invalidIcu: Array<{ key: string; error: string }> }> = {};
  let missingTotal = 0;
  let unusedTotal = 0;
  let invalidTotal = 0;

  for (const [namespace, keys] of byNamespace) {
    const nsRows = rowsByNamespace.get(namespace) ?? [];
    const { missingInDb: unresolved, unused: exactUnused } = diffExtractedKeys(keys, nsRows.map((row) => row.key));

    // A key the admin resolves at runtime is present even when it is stored
    // under another name: unprefixed keys live in the `cms` namespace.
    const resolved = new Set<string>();
    const missingInDb = unresolved
      .filter((key) => {
        const match = resolveCatalogKey(loaded, key);
        if (!match) return true;
        resolved.add(match);
        return false;
      })
      .sort();
    const unused = exactUnused.filter((key) => !resolved.has(key));
    const invalidIcu = nsRows
      .map((row) => ({ key: row.key, error: validateIcuMessage(row.value).error ?? '' }))
      .filter((item) => item.error.length > 0);

    result[namespace] = { missingInDb, unused, invalidIcu };
    missingTotal += missingInDb.length;
    unusedTotal += unused.length;
    invalidTotal += invalidIcu.length;
  }

  return { namespaces: result, missingInDb: missingTotal, unused: unusedTotal, invalidIcu: invalidTotal };
}

export async function i18nTypes(options: { output?: string; fromJson?: string } = {}): Promise<{
  keys: string[];
  output: string;
}> {
  let keys: string[] = [];
  if (options.fromJson) {
    const json = JSON.parse(readFileSync(options.fromJson, 'utf-8')) as Record<string, unknown>;
    keys = Object.keys(flattenTranslations(json));
  } else {
    const rows = await db
      .selectDistinct({ key: localeStrings.key })
      .from(localeStrings)
      .where(eq(localeStrings.isObsolete, false));
    keys = rows.map((row) => row.key);
  }
  keys = [...new Set(keys)].sort();

  const content = [
    '// Auto-generated by `okcms i18n:types`. Do not edit manually.',
    '/* eslint-disable */',
    '',
    'export type LocaleKey =',
    keys.length > 0 ? keys.map((key) => `  | ${JSON.stringify(key)}`).join('\n') : '  never',
    ';',
    '',
    'export type LocaleKeyMap = Record<LocaleKey, string>;',
    '',
  ].join('\n');

  const output = resolve(options.output ?? 'i18n/keys.generated.ts');
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, content, 'utf-8');
  return { keys, output };
}

export async function i18nImport(options: {
  namespace?: string;
  locale?: string;
  format?: 'json' | 'xliff';
  file?: string;
  content?: string;
  allowInvalidIcu?: boolean;
}): Promise<{ upserted: number; obsolete: number; namespaces: string[]; locale: string }> {
  const content = options.content ?? (options.file ? readFileSync(options.file, 'utf-8') : '');
  if (!content) throw new Error('Provide --file or --content');

  if (options.format === 'xliff') {
    const parsed = parseXliff(content);
    const locale = options.locale ?? parsed.locale;
    if (!locale) throw new Error('Locale is required for XLIFF import');
    const grouped = new Map<string, Array<{ key: string; value: string; description?: string | null }>>();
    for (const unit of parsed.units) {
      const namespace = options.namespace ?? (unit.namespace || CORE_NAMESPACE);
      const bucket = grouped.get(namespace) ?? [];
      bucket.push({ key: unit.key, value: unit.value, description: unit.description });
      grouped.set(namespace, bucket);
    }
    let upserted = 0;
    let obsolete = 0;
    for (const [namespace, entries] of grouped) {
      const result = await upsertStrings({
        namespace,
        locale,
        entries,
        allowInvalidIcu: options.allowInvalidIcu,
      });
      upserted += result.upserted;
      obsolete += result.obsolete;
    }
    return { upserted, obsolete, namespaces: [...grouped.keys()], locale };
  }

  if (!options.namespace || !options.locale) {
    throw new Error('namespace and locale are required for JSON import');
  }
  const data = JSON.parse(content) as Record<string, unknown>;
  const entries = normalizeEntries(flattenTranslations(data));
  const result = await upsertStrings({
    namespace: options.namespace,
    locale: options.locale,
    entries,
    allowInvalidIcu: options.allowInvalidIcu,
  });
  return { ...result, namespaces: [options.namespace], locale: options.locale };
}

export async function i18nExport(options: {
  locale: string;
  namespace?: string;
  format?: 'json' | 'xliff';
  output?: string;
}): Promise<{ content: string; output: string | null; units: number }> {
  const units = await exportStrings(options.locale, options.namespace);
  const format = options.format ?? 'json';
  let content: string;
  if (format === 'xliff') {
    content = exportUnitsToXliff(options.locale, units);
  } else {
    const data: Record<string, string> = {};
    for (const unit of units) data[unit.key] = unit.value;
    content = JSON.stringify(data, null, 2) + '\n';
  }

  if (options.output) {
    const output = resolve(options.output);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, content, 'utf-8');
    return { content, output, units: units.length };
  }
  return { content, output: null, units: units.length };
}

export async function i18nCleanup(options: {
  namespace: string;
  gracePeriodDays?: number;
  purge?: boolean;
}): Promise<{ markedObsolete: number; deleted: number }> {
  return cleanupNamespace(options.namespace, {
    gracePeriodDays: options.gracePeriodDays,
    purge: options.purge,
  });
}

export async function i18nReviewConflicts(options: {
  locale?: string;
  status?: string;
  id?: string;
  resolve?: 'local' | 'incoming';
} = {}): Promise<{ conflicts: Array<typeof localeStrings.$inferSelect | any>; resolved?: unknown }> {
  if (options.id && options.resolve) {
    const resolved = await resolveConflict(options.id, options.resolve);
    return { conflicts: await listConflicts({ locale: options.locale, status: options.status }), resolved };
  }
  return { conflicts: await listConflicts({ locale: options.locale, status: options.status }) };
}

export async function listStringsForCli(options: { namespace?: string; locale?: string } = {}) {
  return listStrings({ namespace: options.namespace, locale: options.locale, limit: 500 });
}

/** Closes the DB pool and cache connections after a CLI command. */
export async function closeI18nCli(): Promise<void> {
  await closeI18nCache().catch(() => {});
  await closePool().catch(() => {});
}

export { IcuValidationError };
