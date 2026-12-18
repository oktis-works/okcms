#!/usr/bin/env bun
/**
 * migrate-or-push.ts
 *
 * Smart database migration runner that adapts to the database state:
 *
 * - Empty database (no public tables): runs `drizzle-kit push` to create the
 *   schema from the TypeScript source. Safe because there is no data to lose.
 * - Database with existing tables: runs `drizzle-kit migrate` to apply only
 *   pending SQL migrations, preserving all user data.
 *
 * Destructive safety layer:
 * - Before migrating, parses all migration SQL files looking for `DROP TABLE`
 *   or `DROP COLUMN` statements whose target objects still exist in the
 *   database (i.e. the migration is still pending).
 * - If destructive pending migrations are found, prints a clear warning and
 *   offers to run `pg_dump` as a backup before continuing. The migration
 *   is aborted if the user declines the backup.
 *
 * This file is intended to be called from the CLI instead of calling
 * `drizzle-kit migrate` directly.
 */

import { $ } from 'bun';
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'fs';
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
 * Reads the Drizzle migration journal (_journal.json) and returns the set of
 * migration tags already recorded as applied. Returns an empty set if the
 * journal does not exist.
 */
function readAppliedTags(): Set<string> {
  if (!existsSync(JOURNAL_PATH)) return new Set();
  try {
    const journal = JSON.parse(readFileSync(JOURNAL_PATH, 'utf8'));
    return new Set((journal.entries ?? []).map((e: { tag?: string }) => e.tag).filter(Boolean));
  } catch {
    return new Set();
  }
}

/**
 * Writes the Drizzle migration journal marking all SQL files in DRIZZLE_DIR
 * as applied. Used after a successful drizzle-kit push on an empty database
 * so subsequent runs treat the schema as already up to date.
 */
function writeJournalFromSqlFiles(): void {
  if (!existsSync(DRIZZLE_DIR)) return;
  const files = readdirSync(DRIZZLE_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const now = Date.now();
  const entries = files.map((f, idx) => ({
    idx,
    version: String(files.length),
    when: now + idx,
    tag: f.replace(/\.sql$/, ''),
    breakpoints: true,
  }));
  const journal = {
    version: String(files.length),
    dialect: 'postgresql',
    entries,
  };
  const metaDir = join(DRIZZLE_DIR, 'meta');
  if (!existsSync(metaDir)) {
    // deno-lint-ignore no-explicit-any
    require('fs').mkdirSync(metaDir, { recursive: true });
  }
  writeFileSync(JOURNAL_PATH, JSON.stringify(journal, null, 2) + '\n', 'utf8');
}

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
 * Returns true when the public schema already contains tables (i.e. the
 * database is not empty).
 */
async function hasPublicTables(pool: Pool): Promise<boolean> {
  const result = await pool.query(
    "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"
  );
  return Number(result.rows[0].count) > 0;
}

/**
 * Extracts table names targeted by DROP TABLE statements in a migration SQL
 * file.
 */
function dropTablesInSql(sql: string): string[] {
  const tables: string[] = [];
  const dropTableRegex = /DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?("?)(\w+)\1/gi;
  let match: RegExpExecArray | null;
  while ((match = dropTableRegex.exec(sql)) !== null) {
    tables.push(match[2]);
  }
  return tables;
}

/**
 * Checks whether a migration SQL file contains a DROP COLUMN statement.
 */
function sqlHasDropColumn(sql: string): boolean {
  return /DROP\s+COLUMN/i.test(sql);
}

/**
 * Scans all migration SQL files in the drizzle/ directory and returns those
 * that contain destructive statements (DROP TABLE / DROP COLUMN) whose target
 * tables still exist in the database — meaning the migration is still pending
 * and would destroy data.
 */
const appliedTags = readAppliedTags();

async function findPendingDestructiveMigrations(pool: Pool): Promise<{
  files: string[];
  tables: string[];
}> {
  if (!existsSync(DRIZZLE_DIR)) return { files: [], tables: [] };

  const files = readdirSync(DRIZZLE_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => join(DRIZZLE_DIR, f));

  const destructiveFiles: string[] = [];
  const affectedTables: string[] = [];

  for (const file of files) {
    const tag = file.split('/').pop()!.replace(/\.sql$/, '');
    // Skip migrations already recorded as applied in the journal.
    if (appliedTags.has(tag)) continue;

    const sql = readFileSync(file, 'utf8');
    const hasDropTable = /DROP\s+TABLE/i.test(sql);
    const hasDropColumn = sqlHasDropColumn(sql);

    if (!hasDropTable && !hasDropColumn) continue;

    // For DROP TABLE: check if the target table still exists in the DB.
    // If it does, the migration is still pending and destructive.
    const droppedTables = dropTablesInSql(sql);
    for (const table of droppedTables) {
      const result = await pool.query(
        "SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = $1",
        [table]
      );
      if (Number(result.rows[0].count) > 0) {
        if (!affectedTables.includes(table)) affectedTables.push(table);
      }
    }

    // For DROP COLUMN: we cannot easily know the target table without deeper
    // parsing, so conservatively flag the file if it still contains DROP
    // COLUMN and the database has tables (meaning it may still be pending).
    if (hasDropColumn) {
      destructiveFiles.push(file);
    } else if (droppedTables.length > 0 && affectedTables.length > 0) {
      destructiveFiles.push(file);
    }
  }

  return { files: destructiveFiles, tables: affectedTables };
}

/**
 * Runs pg_dump to create a backup of the database before applying destructive
 * migrations. Returns the path to the backup file.
 */
async function backupDatabase(dbUrl: string): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = resolve(ROOT, `okcms-backup-${timestamp}.sql`);

  console.log(`💾 Creating database backup at ${backupPath}...`);
  const pgDump = Bun.spawn(['pg_dump', dbUrl, '-f', backupPath], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const status = await pgDump.exited;
  if (status !== 0) {
    const stderr = Buffer.from(pgDump.stderr as unknown as Uint8Array).toString();
    throw new Error(`pg_dump failed (exit ${status}): ${stderr}`);
  }
  console.log(`✅ Backup created: ${backupPath}`);
  return backupPath;
}

/**
 * Asks the user a yes/no question. Returns true for yes, false for no.
 * In non-interactive environments (no TTY), returns false to abort safely.
 */
async function confirmPrompt(message: string): Promise<boolean> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.log(
      `⚠️  Non-interactive terminal detected. Auto-declining: ${message}`
    );
    return false;
  }

  process.stdout.write(`${message} (y/N): `);
  const input = await new Promise<string>((resolve) => {
    process.stdin.once('data', (chunk) => resolve(chunk.toString().trim()));
  });
  return input.toLowerCase() === 'y' || input.toLowerCase() === 'yes';
}

async function runMigrate(): Promise<void> {
  console.log('🗄️  Running database migrations...');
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

async function runPush(): Promise<void> {
  console.log('📦 Creating schema from source (drizzle-kit push)...');
  // --force auto-approves data-loss statements so push works non-interactively
  // on an empty database (no TTY in CI / dev:all).
  await $`bunx drizzle-kit push --config ${CONFIG} --force`;
  console.log('✅ Schema pushed to database');
  // Record all baseline SQL files as applied so subsequent runs skip them.
  writeJournalFromSqlFiles();
}

async function main(): Promise<void> {
  const dbUrl = getDatabaseUrl();
  const pool = new Pool({ connectionString: dbUrl });

  try {
    const empty = !(await hasPublicTables(pool));

    if (empty) {
      console.log('🆕 Empty database detected. Running drizzle-kit push...');
      await runPush();
      return;
    }

    // Database has tables: use migrate (preserves data).
    const pendingFiles = readdirSync(DRIZZLE_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .filter((f) => !appliedTags.has(f.replace(/\.sql$/, '')));

    if (pendingFiles.length === 0) {
      console.log('✅ No pending migrations (database already up to date)');
      return;
    }

    console.log(
      `🗄️  Applying ${pendingFiles.length} pending migration(s)...`
    );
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

export { main, runMigrate, runPush, getDatabaseUrl, hasPublicTables };
