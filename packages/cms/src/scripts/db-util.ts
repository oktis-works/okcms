import { existsSync, readFileSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';

/**
 * Shared database utilities used by `migrate.ts` and `migrate-or-push.ts`.
 * Kept in one place so the drizzle config location and DATABASE_URL reading
 * logic are never implemented twice.
 */

export function findDrizzleConfig(hints: string[] = []): string {
  const __dirname = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const candidates = [
    ...hints,
    resolve(__dirname, '../../drizzle.config.ts'),
    resolve(__dirname, '../../../node_modules/@oktis-works/okcms/drizzle.config.ts'),
    resolve(__dirname, '../../drizzle.config.ts'),
  ];
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  return resolve(__dirname, '../../drizzle.config.ts');
}

export function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const envPath = resolve(process.cwd(), '.env');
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
