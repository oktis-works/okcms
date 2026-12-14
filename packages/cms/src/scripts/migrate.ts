import { $ } from 'bun';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const PACKAGE_ROOT = resolve(__dirname, '../..');

// Find drizzle config - works both in development and when installed as package
function findDrizzleConfig(): string {
  const candidates = [
    // In published package: node_modules/@oktis-works/okcms/drizzle.config.ts
    resolve(__dirname, '../../drizzle.config.ts'),
    // In development: packages/cms/drizzle.config.ts
    resolve(__dirname, '../../drizzle.config.ts'),
    // Fallback: look in node_modules/@oktis-works/okcms
    resolve(__dirname, '../../../node_modules/@oktis-works/okcms/drizzle.config.ts'),
  ];
  
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  
  // Fallback - will error appropriately
  return resolve(__dirname, '../../drizzle.config.ts');
}

const CONFIG = findDrizzleConfig();

async function migrate(push = false) {
  console.log('🗄️  Running database migrations...');

  try {
    if (push) {
      await $`bunx drizzle-kit push --config ${CONFIG}`;
      console.log('✅ Schema pushed to database');
    } else {
      try {
        await $`bunx drizzle-kit migrate --config ${CONFIG}`;
        console.log('✅ Migrations applied');
      } catch (error) {
        // drizzle-kit migrate exits with code 1 when there are no pending migrations
        // This is expected behavior - treat it as success
        const errorMessage = String(error);
        if (errorMessage.includes('no pending migrations') || errorMessage.includes('nothing to migrate')) {
          console.log('✅ No pending migrations (database already up to date)');
        } else {
          throw error;
        }
      }
    }
  } catch (error) {
    console.error('❌ Migration failed:', error);
    if (import.meta.main) {
      process.exit(1);
    } else {
      throw error;
    }
  }
}

if (import.meta.main) {
  const push = process.argv.includes('--push');
  await migrate(push);
}

export { migrate };
