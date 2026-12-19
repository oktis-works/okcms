import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ADMIN_SRC = resolve(__dirname, '../../admin/src');
const CATALOG_SQL = resolve(__dirname, '../../drizzle/0001_i18n_catalog.sql');

function collectFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      collectFiles(path, out);
    } else if ((path.endsWith('.ts') || path.endsWith('.tsx')) && !path.endsWith('.test.ts') && !path.endsWith('.test.tsx')) {
      out.push(path);
    }
  }
  return out;
}

describe('admin translation keys', () => {
  it('every literal t() key used in the admin exists in the migration catalog', () => {
    const sql = readFileSync(CATALOG_SQL, 'utf8');
    const catalog = new Set<string>();
    for (const match of sql.matchAll(/\('cms',\s*'((?:[^']|'')*)'\s*,\s*'en'/g)) {
      catalog.add(match[1].replace(/''/g, "'"));
    }

    const missing: string[] = [];
    for (const file of collectFiles(ADMIN_SRC)) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/\b(?:t|tp|translate)\(\s*['"]([A-Za-z0-9_.-]+)['"]/g)) {
        const key = match[1];
        if (!catalog.has(key) && !catalog.has(`cms.${key}`)) {
          missing.push(`${key} (${file})`);
        }
      }
    }

    expect(missing).toEqual([]);
  });
});
