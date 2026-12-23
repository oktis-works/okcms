import { isAbsolute, join, resolve } from 'path';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { build } from 'vite';

// Commands run in the user's project, not in the package directory: plugins and
// their build output belong to the project.
const ROOT = process.cwd();

function adminGlobalName(slug: string): string {
  return `${slug.replace(/[^a-zA-Z0-9_$]/g, '_')}Admin`;
}

interface PluginManifest {
  name: string;
  slug: string;
  version: string;
  admin?: {
    entry?: string;
    sidebar?: { pages: Array<{ slug: string; label: string; component: string }> };
    dashboardWidgets?: Array<{ componentId: string; label: string; columnsSpan?: number }>;
    metaBoxes?: Array<{ componentId: string; label: string; screens?: string[]; context?: string; priority?: string }>;
  };
  fieldTypes?: Array<{ type: string; adminComponentPath: string }>;
}

export async function buildPlugin(plugin: string) {
  console.log(`🔨 Building plugin: ${plugin}`);

  // Accept an absolute path, a path relative to the project, a plugin name
  // under `<project>/plugins/`, or a plugin in the monorepo `packages/plugins/`.
  const candidates = [
    isAbsolute(plugin) ? plugin : resolve(ROOT, plugin),
    resolve(ROOT, 'plugins', plugin),
    resolve(__dirname, '../../../plugins', plugin),
  ].filter((candidate, index, list) => list.indexOf(candidate) === index);
  const pluginPath = candidates.find((candidate) => existsSync(join(candidate, 'plugin.json')));

  if (!pluginPath) {
    throw new Error(
      `Plugin manifest not found. Checked: ${candidates.map((candidate) => join(candidate, 'plugin.json')).join(', ')}`
    );
  }
  const manifestPath = join(pluginPath, 'plugin.json');

  const manifest: PluginManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

  const outputDir = join(ROOT, 'dist', 'plugins', manifest.slug);
  const adminOutputDir = join(outputDir, 'admin');
  const serverOutputDir = join(outputDir, 'server');

  // Clean output directories
  if (existsSync(outputDir)) {
    await import('fs/promises').then(fs => fs.rm(outputDir, { recursive: true }));
  }
  mkdirSync(adminOutputDir, { recursive: true });
  mkdirSync(serverOutputDir, { recursive: true });

  // Build admin bundle if admin entry exists
  if (manifest.admin?.entry) {
    console.log('📦 Building admin bundle...');
    await buildAdminBundle(pluginPath, manifest, adminOutputDir);
  }

  // Copy server files if they exist
  const serverEntry = join(pluginPath, 'src', 'index.ts');
  if (existsSync(serverEntry)) {
    console.log('📦 Copying server files...');
    await copyServerFiles(pluginPath, serverOutputDir, manifest);
  }

  // Generate plugin manifest with build info
  const buildManifest = {
    ...manifest,
    build: {
      builtAt: new Date().toISOString(),
      adminBundle: manifest.admin?.entry ? 'admin/index.js' : null,
      adminGlobal: manifest.admin?.entry ? adminGlobalName(manifest.slug) : null,
      serverEntry: existsSync(serverEntry) ? 'server/index.js' : null,
      assets: [],
    },
  };

  writeFileSync(join(outputDir, 'plugin.json'), JSON.stringify(buildManifest, null, 2));

  console.log(`✅ Plugin ${manifest.slug} built successfully at ${outputDir}`);
}

async function buildAdminBundle(pluginPath: string, manifest: PluginManifest, outputDir: string) {
  const adminEntry = manifest.admin?.entry || 'src/admin/index.ts';
  const entryPath = join(pluginPath, adminEntry);

  if (!existsSync(entryPath)) {
    console.warn(`⚠️ Admin entry not found at ${entryPath}, skipping admin build`);
    return;
  }

  // Create a temporary vite config for the plugin
  const viteConfig = `
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  root: '${pluginPath.replace(/\\/g, '\\\\')}',
  build: {
    outDir: '${outputDir.replace(/\\/g, '\\\\')}',
    emptyOutDir: false,
    lib: {
      entry: '${adminEntry.replace(/\\/g, '\\\\')}',
      name: '${adminGlobalName(manifest.slug)}',
      formats: ['iife'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      // The admin SPA exposes these as globals (admin/src/main.tsx), so the
      // bundle stays a single classic script with no bare imports to resolve.
      external: [
        'react',
        'react-dom',
        'react-router-dom',
        '@tanstack/react-query',
        'lucide-react',
        '@oktis-works/okcms/admin-sdk',
      ],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react-router-dom': 'ReactRouterDOM',
          '@tanstack/react-query': 'ReactQuery',
          'lucide-react': 'LucideReact',
          '@oktis-works/okcms/admin-sdk': 'OkCMSAdminSDK',
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve('${pluginPath.replace(/\\/g, '\\\\')}', 'src'),
      },
    },
  },
});
`;

  const tempConfigPath = join(pluginPath, 'vite.plugin.config.ts');
  writeFileSync(tempConfigPath, viteConfig);

  try {
    await build({
      configFile: tempConfigPath,
      mode: 'production',
    });
    console.log('✅ Admin bundle built');
  } finally {
    // Clean up temp config
    try {
      require('fs').unlinkSync(tempConfigPath);
    } catch (error) {
      console.warn(`⚠️ Failed to cleanup temp config: ${(error as Error).message}`);
    }
  }

  // Validate adminPages export if sidebar pages are defined
  if (manifest.admin?.sidebar?.pages?.length) {
    const bundlePath = join(outputDir, 'index.js');
    if (!existsSync(bundlePath)) {
      throw new Error(
        `Plugin "${manifest.slug}" defines admin.sidebar.pages but no admin bundle was produced`
      );
    }

    const bundleContent = readFileSync(bundlePath, 'utf-8');
    if (!bundleContent.includes('adminPages:')) {
      throw new Error(
        `Plugin "${manifest.slug}" defines admin.sidebar.pages but does not export ` +
        `"adminPages" in its admin entry`
      );
    }
  }
}

async function copyServerFiles(pluginPath: string, outputDir: string, _manifest: PluginManifest) {
  const srcDir = join(pluginPath, 'src');
  const destDir = outputDir;

  if (!existsSync(srcDir)) return;

  // Copy all .ts files from src/ except admin
  function copyRecursive(src: string, dest: string) {
    const entries = require('fs').readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = join(src, entry.name);
      const destPath = join(dest, entry.name);

      if (entry.isDirectory()) {
        if (entry.name === 'admin') continue; // Skip admin, already built
        require('fs').mkdirSync(destPath, { recursive: true });
        copyRecursive(srcPath, destPath);
      } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.js')) {
        require('fs').copyFileSync(srcPath, destPath);
      }
    }
  }

  copyRecursive(srcDir, destDir);
  console.log('✅ Server files copied');
}

// If running directly
if (import.meta.main) {
  const plugin = process.argv[2];
  if (!plugin) {
    console.error('Usage: bun run scripts/build-plugin.ts <plugin-slug>');
    process.exit(1);
  }
  await buildPlugin(plugin);
}
