import { $ } from 'bun';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../..');
const SRC_DIR = resolve(ROOT, 'src');
const DIST_DIR = resolve(ROOT, 'dist');

async function build() {
  console.log('🔨 Building OkCMS...');

  try {
    // Ensure dist directory exists
    await $`mkdir -p ${DIST_DIR}`;

    // Build server using tsc for correct TypeScript compilation
    console.log('📦 Building server...');
    await $`bunx tsc --project ${ROOT}/tsconfig.json`;

    // Build admin (run from its own directory: `bun --cwd` is not supported
    // by every Bun version and silently prints the script list instead).
    console.log('📦 Building admin...');
    await $`bun run build`.cwd(resolve(ROOT, 'admin'));

    // Copy the admin SPA into dist/admin (served by the server at /admin)
    console.log('📋 Copying admin build...');
    await $`rm -rf ${DIST_DIR}/admin`;
    await $`cp -r ${ROOT}/admin/dist ${DIST_DIR}/admin`;

    // Build themes into dist/themes
    console.log('📦 Building themes...');
    await $`bun run ${ROOT}/src/cli/index.ts theme:build default`;

    // Copy package.json for production
    console.log('📋 Copying package.json...');
    await $`cp ${ROOT}/package.json ${DIST_DIR}/package.json`;

    console.log('✅ Build completed successfully!');
  } catch (error) {
    console.error('❌ Build failed:', error);
    process.exit(1);
  }
}

if (import.meta.main) {
  await build();
}

export { build };