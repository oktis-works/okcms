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
import { existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { getDatabaseUrl } from './db-util';

const __dirname = resolve(dirname(fileURLToPath(import.meta.url)), '..');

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
    await $`bunx drizzle-kit migrate --config ${CONFIG}`;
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
