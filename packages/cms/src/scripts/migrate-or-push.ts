#!/usr/bin/env bun
/**
 * migrate-or-push.ts
 *
 * Smart database migration runner for OkCMS (v2.5.2).
 *
 * Replaces drizzle-kit push entirely. Uses drizzle-kit migrate, which works
 * on both empty and existing databases without destructive DROP warnings, so
 * there is no need to branch on database state.
 *
 * The drizzle.config.ts schema points at dist/server/db/schema.js, so the
 * schema is built before running migrations.
 *
 * This file is intended to be called from the CLI instead of calling
 * `drizzle-kit migrate` directly.
 */

import { $ } from 'bun';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';

const __dirname = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// The user's project root (where .env, drizzle/ and package.json live).
const ROOT = process.cwd();

function findDrizzleConfig(): string {
  const candidates = [
    // In development: packages/cms/drizzle.config.ts (script runs from packages/cms/src/scripts/)
    resolve(__dirname, '../drizzle.config.ts'),
    // In published package: node_modules/@oktis-works/okcms/drizzle.config.ts
    resolve(__dirname, '../../../node_modules/@oktis-works/okcms/drizzle.config.ts'),
  ];
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  return resolve(__dirname, '../drizzle.config.ts');
}

const CONFIG = findDrizzleConfig();
const PACKAGE_ROOT = dirname(CONFIG);
const DRIZZLE_DIR = join(PACKAGE_ROOT, 'drizzle');
const JOURNAL_PATH = join(DRIZZLE_DIR, 'meta', '_journal.json');

/**
 * Reads DATABASE_URL from the user's project .env file, falling back to the
 * environment variable.
 */
function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const envPath = resolve(ROOT, '.env');
  if (existsSync(envPath)) {
    for (const rawLine of readFileSync(envPath, 'utf8').split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) continue;
      const key = line.slice(0, eqIndex).trim();
      if (key !== 'DATABASE_URL') continue;
      let value = line.slice(eqIndex + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      return value;
    }
  }

  throw new Error(
    'DATABASE_URL is not set. Define it in .env or as an environment variable.'
  );
}

/**
 * Ensures the schema (dist/server/db/schema.js) is available so
 * drizzle-kit can read it via drizzle.config.ts.
 *
 * In development (packages/cms) the dist/ may not exist yet, so we build it.
 * When installed as a published package, dist/ ships with the tarball and the
 * schema is already present, so we skip the (source-only) build entirely.
 */
async function buildSchema(): Promise<void> {
  const schemaPath = resolve(PACKAGE_ROOT, 'dist/server/db/schema.js');
  if (existsSync(schemaPath)) {
    console.log('✅ Schema already built (dist/server/db/schema.js)');
    return;
  }
  console.log('🔨 Building schema before migrating...');
  const { build: buildServer } = await import('../scripts/build');
  await buildServer();
  console.log('✅ Schema built');
}

async function runMigrate(): Promise<void> {
  console.log('🗄️  Running database migrations (drizzle-kit migrate)...');
  try {
    await $`bunx drizzle-kit migrate --config ${CONFIG}`.quiet();
    console.log('✅ Migrations applied');
  } catch (error) {
    const errorMessage = String(error);
    const exitCode = (error as { exitCode?: number }).exitCode;
    if (
      errorMessage.includes('no pending migrations') ||
      errorMessage.includes('nothing to migrate') ||
      (exitCode === 1 && !errorMessage.toLowerCase().includes('error'))
    ) {
      console.log('✅ No pending migrations (database already up to date)');
      return;
    }
    throw error;
  }
}

async function main(): Promise<void> {
  const dbUrl = getDatabaseUrl();
  const pool = new Pool({ connectionString: dbUrl });

  try {
    // Validar que o banco está acessível antes de migrar.
    await pool.query('SELECT 1');

    // 1. Build do schema (dist/) exigido pelo drizzle.config.ts.
    await buildSchema();

    // 2. Aplica migrations pendentes. Funciona em banco vazio ou existente.
    await runMigrate();
  } finally {
    await pool.end();
  }
}

// CLI
if (import.meta.main) {
  main().catch((err) => {
    console.error('❌ Migration failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

export { main, runMigrate, buildSchema, getDatabaseUrl };
