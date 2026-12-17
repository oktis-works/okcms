import { $ } from 'bun';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { promises as fs } from 'fs';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../..');
const DIST_DIR = resolve(ROOT, 'dist');

async function build() {
  console.log('🔨 Building OkCMS...');

  try {
    // Ensure dist directory exists
    await $`mkdir -p ${DIST_DIR}`;

    // Build server using tsc for correct TypeScript compilation
    // This also emits the root entry point dist/index.js + dist/index.d.ts
    // for the '@oktis-works/okcms' bare import.
    console.log('📦 Building server...');
    await $`bunx tsc --project ${ROOT}/tsconfig.json`;

    // Build the admin-sdk entry: a typed facade over the admin hooks. The
    // admin SPA exposes the same API as the OkCMSAdminSDK global, and plugin
    // bundles externalize this specifier to that global.
    console.log('📦 Building admin-sdk...');
    await $`rm -rf ${DIST_DIR}/admin-sdk ${DIST_DIR}/types`;
    await $`bun build ${ROOT}/src/admin-sdk/index.ts --outdir ${DIST_DIR}/admin-sdk --format=esm --target=bun --external react --external react-dom --external axios --external @tanstack/react-query --external lucide-react`;
    await $`bunx tsc --project ${ROOT}/tsconfig.admin-sdk.json`;

    // Build admin (run from its own directory: `bun --cwd` is not supported
    // by every Bun version and silently prints the script list instead).
    console.log('📦 Building admin...');
    await $`bun run build`.cwd(resolve(ROOT, 'admin'));

    // Copy the admin SPA into dist/admin (served by the server at /admin)
    console.log('📋 Copying admin build...');
    await $`rm -rf ${DIST_DIR}/admin`;
    await $`cp -r ${ROOT}/admin/dist ${DIST_DIR}/admin`;

    // Copy themes into dist/themes (all template-specific themes)
    console.log('📋 Copying themes...');
    const templatesDir = resolve(ROOT, 'src/scripts/templates');
    for (const theme of ['theme-default', 'theme-blog', 'theme-ecommerce', 'theme-minimal']) {
      const src = resolve(templatesDir, theme);
      const dest = resolve(DIST_DIR, 'themes', theme);
      await fs.cp(src, dest, { recursive: true });
      console.log(`✅ Theme "${theme}" copied`);
    }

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