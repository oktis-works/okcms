import { resolve, join } from 'path';
import { existsSync, promises as fs } from 'fs';

/**
 * Build a theme's server bundle into `<outDir>/server/entry.js`.
 * The bundle is imported at runtime by `theme-runtime.ts`.
 *
 * If `themeDir` is omitted, defaults to `<cwd>/themes/<theme>`.
 * If `outDir` is omitted, defaults to `<cwd>/dist/themes/<theme>`.
 */
export async function buildTheme(
  theme: string,
  options?: {
    themeDir?: string;
    outDir?: string;
    external?: string[];
  }
): Promise<void> {
  const cwd = process.cwd();
  const themeDir = options?.themeDir ?? resolve(cwd, 'themes', theme);
  const manifestPath = join(themeDir, 'theme.json');

  if (!existsSync(manifestPath)) {
    throw new Error(`Theme "${theme}" not found at ${themeDir} (missing theme.json)`);
  }

  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf-8'));
  const outDir = options?.outDir ?? resolve(cwd, 'dist', 'themes', theme);

  // Headless themes are markers: they expose API + Admin only and have no
  // public bundle to build.
  if (manifest.headless || !manifest.render?.entry) {
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(join(outDir, 'theme.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(`Theme "${manifest.name || theme}" is headless; nothing to build`);
    return;
  }

  console.log(`Building theme "${manifest.name || theme}" v${manifest.version || '0.0.0'}`);

  const { build } = await import('vite');
  const reactPlugin = (await import('@vitejs/plugin-react')).default;

  const external = options?.external ?? [
    'react',
    'react-dom',
    'react-router-dom',
    'react-helmet-async',
    'lucide-react',
    '@tanstack/react-query',
  ];

  // SSR bundle: imported by theme-runtime.ts to render pages. A build error
  // must fail the command so a broken theme never reaches production with a
  // silently missing bundle.
  await build({
    root: themeDir,
    configFile: false,
    logLevel: 'info',
    plugins: [reactPlugin()],
    // Server code runs in Bun; make sure the dev/prod branch in the theme
    // entry resolves to the production asset paths.
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      outDir,
      emptyOutDir: true,
      ssr: true,
      lib: {
        entry: resolve(themeDir, manifest.render?.entry || 'src/entry-server.tsx'),
        formats: ['es'],
        fileName: () => 'entry-server.js',
        cssFileName: 'theme',
      },
      rollupOptions: {
        external,
        output: { entryFileNames: 'server/entry.js' },
      },
    },
  });

  // Client bundle for hydration (loaded by the document shell).
  //
  // The theme's own Vite config externalises React for the SSR runtime. The
  // browser cannot resolve a bare `import "react"`, so this build ignores that
  // config and bundles every dependency into `client/entry.js`.
  const clientEntry = [resolve(themeDir, 'src/main.tsx'), resolve(themeDir, 'src/entry-client.tsx')].find(
    (candidate) => existsSync(candidate)
  );
  if (!clientEntry) {
    throw new Error(`Theme "${theme}" has no client entry (expected src/main.tsx or src/entry-client.tsx)`);
  }

  await build({
    root: themeDir,
    configFile: false,
    esbuild: { jsx: 'automatic' },
    // Bundled libraries check `process.env.NODE_ENV`; the browser has no
    // `process`, so replace it at build time.
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'info',
    build: {
      outDir,
      emptyOutDir: false,
      ssr: false,
      lib: {
        entry: clientEntry,
        formats: ['es'],
        fileName: () => 'entry-client.js',
        cssFileName: 'theme',
      },
      rollupOptions: {
        output: { entryFileNames: 'client/entry.js' },
      },
    },
  });

  // Keep the manifest next to the bundle so runtime/admin can read it.
  await fs.writeFile(join(outDir, 'theme.json'), JSON.stringify(manifest, null, 2) + '\n');

  // The document shell loads `theme.css`, but the emitted name depends on the
  // Vite version (`style.css`, `app.css`, `theme.css`). Normalise it here. A
  // missing stylesheet means the client build produced no CSS, which is a
  // build failure rather than something to hide with a source copy.
  const themeCss = join(outDir, 'theme.css');
  if (!existsSync(themeCss)) {
    const emitted = (await fs.readdir(outDir)).find(
      (file) => file.endsWith('.css') && !file.includes('/')
    );
    if (!emitted) {
      throw new Error(`Theme "${theme}" build produced no stylesheet in ${outDir}`);
    }
    await fs.rename(join(outDir, emitted), themeCss);
  }

  console.log(`Theme "${theme}" built at ${outDir}`);
}
