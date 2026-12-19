#!/usr/bin/env bun
import { existsSync, readFileSync, renameSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_LOCALE,
  CORE_NAMESPACE,
  flattenTranslations,
  upsertStrings,
  validateIcuMessage,
  IcuValidationError,
  checksumOf,
} from '../server/modules/i18n-service';
import { invalidateI18nCache } from '../server/middleware/i18n-cache';

const __dirname = dirname(fileURLToPath(import.meta.url));

const PORTUGUESE_PATTERN = /[áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ]/;

export interface MigrationEntry {
  key: string;
  value: string;
  invalidIcu?: string;
}

export interface MigrationFilterResult {
  entries: MigrationEntry[];
  rejected: Array<{ key: string; reason: string }>;
}

/** Flattens a nested locale JSON and drops polluted or empty entries. */
export function filterCoreCatalog(json: Record<string, unknown>): MigrationFilterResult {
  const flat = flattenTranslations(json);
  const entries: MigrationEntry[] = [];
  const rejected: Array<{ key: string; reason: string }> = [];

  for (const [key, value] of Object.entries(flat)) {
    if (!key.trim() || !value.trim()) {
      rejected.push({ key, reason: 'empty' });
      continue;
    }
    if (PORTUGUESE_PATTERN.test(key) || PORTUGUESE_PATTERN.test(value)) {
      rejected.push({ key, reason: 'portuguese' });
      continue;
    }
    if (/^https?:\/\//.test(key) || key.includes('@') || key.includes(' ')) {
      rejected.push({ key, reason: 'url-email-fragment' });
      continue;
    }
    const validation = validateIcuMessage(value);
    if (!validation.valid) {
      entries.push({ key, value, invalidIcu: validation.error });
      continue;
    }
    entries.push({ key, value });
  }

  return { entries, rejected };
}

function findDefaultFile(explicit?: string): string | null {
  const candidates = [
    explicit,
    resolve(process.cwd(), 'packages/cms/src/server/i18n/locales/en.json'),
    resolve(process.cwd(), 'node_modules/@oktis-works/okcms/src/server/i18n/locales/en.json'),
    resolve(__dirname, '../server/i18n/locales/en.json'),
  ].filter((candidate): candidate is string => Boolean(candidate));

  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

export interface MigrateOptions {
  file?: string;
  namespace?: string;
  locale?: string;
  allowInvalidIcu?: boolean;
  dryRun?: boolean;
  backup?: boolean;
}

export async function migrateI18nJsonToDb(options: MigrateOptions = {}): Promise<{
  file: string | null;
  imported: number;
  obsolete: number;
  rejected: Array<{ key: string; reason: string }>;
  invalidIcu: Array<{ key: string; error: string }>;
  backupPath: string | null;
}> {
  const file = findDefaultFile(options.file);
  if (!file) {
    return { file: null, imported: 0, obsolete: 0, rejected: [], invalidIcu: [], backupPath: null };
  }

  const json = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, unknown>;
  const { entries, rejected } = filterCoreCatalog(json);
  const invalidIcu = entries
    .filter((entry) => entry.invalidIcu)
    .map((entry) => ({ key: entry.key, error: entry.invalidIcu as string }));

  const validEntries = entries.filter((entry) => !entry.invalidIcu);
  const invalidEntries = options.allowInvalidIcu ? entries.filter((entry) => entry.invalidIcu) : [];

  if (options.dryRun) {
    return {
      file,
      imported: validEntries.length + invalidEntries.length,
      obsolete: invalidEntries.length,
      rejected,
      invalidIcu,
      backupPath: null,
    };
  }

  const namespace = options.namespace ?? CORE_NAMESPACE;
  const locale = options.locale ?? DEFAULT_LOCALE;

  let imported = 0;
  let obsolete = 0;
  if (validEntries.length > 0) {
    const result = await upsertStrings({ namespace, locale, entries: validEntries });
    imported += result.upserted;
    obsolete += result.obsolete;
  }
  if (invalidEntries.length > 0) {
    const result = await upsertStrings({
      namespace,
      locale,
      entries: invalidEntries.map((entry) => ({ key: entry.key, value: entry.value })),
      allowInvalidIcu: true,
    });
    imported += result.upserted;
    obsolete += result.obsolete;
  }

  let backupPath: string | null = null;
  if (options.backup !== false) {
    backupPath = `${file}.migrated`;
    renameSync(file, backupPath);
  }

  await invalidateI18nCache(locale);
  return { file, imported, obsolete, rejected, invalidIcu, backupPath };
}

/** Checks whether every key from a source catalog exists in the database rows. */
export function findMissingKeys(expectedKeys: string[], existingKeys: Iterable<string>): string[] {
  const existing = new Set(existingKeys);
  return expectedKeys.filter((key) => !existing.has(key)).sort();
}

/** Computes the checksum used by `locale_strings` (kept exported for tests). */
export function migrationChecksum(value: string): string {
  return checksumOf(value);
}

export { IcuValidationError };

if (import.meta.main) {
  migrateI18nJsonToDb()
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch((error) => {
      console.error('i18n migration failed:', error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
