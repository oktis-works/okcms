#!/usr/bin/env bun
import { resolve } from 'path';
import { existsSync, promises as fs } from 'fs';

export async function createTheme(themeName: string): Promise<void> {
  const cwd = process.cwd();
  const themesDir = resolve(cwd, 'themes');

  if (!themeName) {
    console.error('Usage: okcms create:theme <theme-name>');
    process.exit(1);
  }

  const themeDir = resolve(themesDir, themeName);
  if (existsSync(themeDir)) {
    console.error(`Theme "${themeName}" already exists at ${themeDir}`);
    process.exit(1);
  }

  const templatesDir = resolve(__dirname, 'templates', 'theme');

  async function copyTemplate(relPath: string) {
    const src = resolve(templatesDir, relPath);
    const dest = resolve(themeDir, relPath);
    await fs.mkdir(resolve(dest, '..'), { recursive: true });
    const content = await fs.readFile(src, 'utf-8');
    const replaced = content.replace(/{{themeName}}/g, themeName);
    await fs.writeFile(dest, replaced, 'utf-8');
  }

  const files = [
    'theme.json',
    'package.json',
    'vite.config.ts',
    'tsconfig.json',
    'tsconfig.node.json',
    'tailwind.config.js',
    'postcss.config.js',
    'src/theme.css',
    'src/entry-server.tsx',
    'src/entry-client.tsx',
    'src/App.tsx',
    'src/index.tsx',
    'src/lib/ThemeProvider.tsx',
    'src/lib/LocaleProvider.tsx',
    'src/lib/utils.ts',
    'src/components/Home.tsx',
    'src/components/Post.tsx',
    'src/components/Page.tsx',
    'src/components/Archive.tsx',
    'src/components/Search.tsx',
    'src/components/NotFound.tsx',
    'src/components/BlockRenderer.tsx',
    'src/components/BlocksArea.tsx',
    'src/components/Header.tsx',
    'src/components/Footer.tsx',
    'locales/pt-BR.json',
    'locales/en.json',
  ];

  for (const file of files) {
    await copyTemplate(file);
  }

  console.log(`✅ Theme "${themeName}" created at ${themeDir}`);
  console.log('   Execute: okcms theme:build ' + themeName);
  console.log('   Execute: okcms theme:dev ' + themeName);
}
