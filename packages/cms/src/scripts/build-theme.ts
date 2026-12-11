import { resolve, join } from 'path';
import { existsSync, promises as fs } from 'fs';

/**
 * Build a theme's server bundle into `<cwd>/dist/themes/<theme>/server/entry.js`.
 * The bundle is imported at runtime by `theme-runtime.ts`.
 */
export async function buildTheme(theme: string): Promise<void> {
  const cwd = process.cwd();
  const themeDir = resolve(cwd, 'themes', theme);
  const manifestPath = join(themeDir, 'theme.json');

  if (!existsSync(manifestPath)) {
    throw new Error(`Theme "${theme}" not found at ${themeDir} (missing theme.json)`);
  }

  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf-8'));
  const outDir = resolve(cwd, 'dist', 'themes', theme);

  console.log(`Building theme "${manifest.name || theme}" v${manifest.version || '0.0.0'}`);

  const { build } = await import('vite');

  await build({
    root: themeDir,
    configFile: existsSync(join(themeDir, 'vite.config.ts')) ? join(themeDir, 'vite.config.ts') : undefined,
    logLevel: 'info',
    build: {
      outDir,
      emptyOutDir: true,
      ssr: true,
      lib: {
        entry: resolve(themeDir, manifest.render?.entry || 'src/entry-server.tsx'),
        formats: ['es'],
        fileName: () => 'entry-server.js',
      },
      rollupOptions: {
        output: { entryFileNames: 'server/entry.js' },
      },
    },
  });

  // Client bundle for hydration (loaded by the document shell).
  await build({
    root: themeDir,
    logLevel: 'info',
    build: {
      outDir,
      emptyOutDir: false,
      ssr: false,
      lib: {
        entry: resolve(themeDir, 'src/entry-client.tsx'),
        formats: ['es'],
        fileName: () => 'entry-client.js',
      },
      rollupOptions: {
        output: { entryFileNames: 'client/entry.js' },
      },
    },
  });

  // Keep the manifest next to the bundle so runtime/admin can read it.
  await fs.writeFile(join(outDir, 'theme.json'), JSON.stringify(manifest, null, 2) + '\n');

  // Vite emits `style.css` for lib builds; the document shell loads theme.css.
  const styleSource = join(outDir, 'style.css');
  if (existsSync(styleSource)) {
    await fs.rename(styleSource, join(outDir, 'theme.css'));
  } else {
    console.warn('No compiled theme stylesheet found in', outDir);
  }

  console.log(`Theme "${theme}" built at ${outDir}`);
}
