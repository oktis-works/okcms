import { $ } from 'bun';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const PACKAGE_ROOT = resolve(__dirname, '../..');
// Config is at package root (both in development and published package)
const CONFIG = resolve(PACKAGE_ROOT, 'drizzle.config.ts');

async function migrate(push = false) {
  console.log('🗄️  Running database migrations...');

  try {
    if (push) {
      await $`bunx drizzle-kit push --config ${CONFIG}`;
      console.log('✅ Schema pushed to database');
    } else {
      await $`bunx drizzle-kit migrate --config ${CONFIG}`;
      console.log('✅ Migrations applied');
    }
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

if (import.meta.main) {
  const push = process.argv.includes('--push');
  await migrate(push);
}

export { migrate };
