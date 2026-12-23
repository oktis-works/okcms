import { $ } from 'bun';
import { resolve, join } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, promises as fs } from 'fs';
import { buildTheme } from './build-theme';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../..');
const DIST_DIR = resolve(ROOT, 'dist');

async function build() {
  console.log('🔨 Building OkCMS...');

  try {
    // In a scaffolded project `okcms build` only needs to compile the project
    // themes. Admin and server are already shipped in the installed package.
    const projectRoot = process.cwd();
    const projectThemesDir = resolve(projectRoot, 'themes');
    if (resolve(projectRoot) !== resolve(ROOT)) {
      if (existsSync(projectThemesDir)) {
        await buildProjectThemes(projectThemesDir, resolve(projectRoot, 'dist', 'themes'));
      } else {
        console.log('📭 No themes directory found; skipping theme build (headless project)');
      }
      console.log('✅ Build completed successfully!');
      return;
    }

    // Ensure dist directory exists
    await $`mkdir -p ${DIST_DIR}`;

    // Build server using tsc for correct TypeScript compilation
    // This also emits the root entry point dist/index.js + dist/index.d.ts
    // for the '@oktis-works/okcms' bare import.
    console.log('📦 Building server...');
    await $`bunx tsc --project ${ROOT}/tsconfig.json`;

    // Ship the skeleton templates with the compiled scripts so `theme:create`
    // and `plugin:create` work from the published package. tsc excludes them,
    // so they are copied after compilation.
    console.log('📋 Copying script templates...');
    await $`rm -rf ${DIST_DIR}/scripts/templates`;
    await $`cp -r ${ROOT}/src/scripts/templates ${DIST_DIR}/scripts/templates`;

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

    // Build the canonical themes into dist/themes so production can serve
    // them without a separate theme:build step.
    console.log('📋 Building themes...');
    await fs.rm(resolve(DIST_DIR, 'themes'), { recursive: true, force: true });
    await buildProjectThemes(resolve(ROOT, 'themes'), resolve(DIST_DIR, 'themes'));

    // Copy package.json for production
    console.log('📋 Copying package.json...');
    await $`cp ${ROOT}/package.json ${DIST_DIR}/package.json`;

    console.log('✅ Build completed successfully!');
  } catch (error) {
    console.error('❌ Build failed:', error);
    process.exit(1);
  }
}

async function buildProjectThemes(themesDir: string, outRoot: string) {
  const entries = await fs.readdir(themesDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;

    const themeDir = join(themesDir, entry.name);
    const manifestPath = join(themeDir, 'theme.json');
    if (!existsSync(manifestPath)) continue;

    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf-8'));
    const outDir = join(outRoot, entry.name);

    if (manifest.headless || !manifest.render?.entry) {
      await fs.cp(themeDir, outDir, { recursive: true });
      console.log(`✅ Theme "${entry.name}" copied`);
      continue;
    }

    await buildTheme(entry.name, { themeDir, outDir });
  }
}

if (import.meta.main) {
  await build();
}

export { build };