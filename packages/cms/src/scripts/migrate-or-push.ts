#!/usr/bin/env bun
/**
 * migrate-or-push.ts
 *
 * Wrapper ao `drizzle-kit migrate` para o fluxo `okcms migrate` / `dev` /
 * `dev:all`.
 *
 * O `drizzle-kit migrate` funciona tanto em banco vazio quanto em banco
 * existente sem gerar avisos destrutivos (`DROP TABLE` / `DROP COLUMN`), então
 * não há mais `drizzle-kit push` nem detecção de estado do banco.
 *
 * O `drizzle.config.ts` lê o schema de `dist/server/db/schema.js`, então o
 * schema é buildado quando ainda não existe (desenvolvimento); quando o
 * pacote está publicado, `dist/` já vem empacotado e o build é pulado.
 */

import { $ } from 'bun';
import { existsSync, readFileSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = process.cwd();

function findDrizzleConfig(): string {
  const candidates = [
    resolve(__dirname, '../drizzle.config.ts'),
    resolve(__dirname, '../../../node_modules/@oktis-works/okcms/drizzle.config.ts'),
  ];
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  return resolve(__dirname, '../drizzle.config.ts');
}

const CONFIG = findDrizzleConfig();
const PACKAGE_ROOT = dirname(CONFIG);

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

async function ensureSchema(): Promise<void> {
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
  // Garante que o banco está acessível antes de tentar migrar.
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: dbUrl });
  try {
    await pool.query('SELECT 1');

    await ensureSchema();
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

export { main, runMigrate, ensureSchema, getDatabaseUrl };
