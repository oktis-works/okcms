#!/usr/bin/env bun
import { dirname, relative, resolve } from 'path';
import { existsSync, promises as fs } from 'fs';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const IGNORED_ENTRIES = new Set(['node_modules', 'dist', '.git']);

export async function createTheme(themeName: string): Promise<void> {
  const cwd = process.cwd();
  const themesDir = resolve(cwd, 'themes');

  if (!themeName) {
    console.error('Usage: okcms theme:create <theme-name>');
    process.exit(1);
  }

  const themeDir = resolve(themesDir, themeName);
  if (existsSync(themeDir)) {
    console.error(`Theme "${themeName}" already exists at ${themeDir}`);
    process.exit(1);
  }

  const templatesDir = resolve(__dirname, 'templates', 'theme');

  // Copy the whole template tree so new files added to the current theme
  // structure (entries, lib helpers, locales, type declarations) reach every
  // generated theme. Previously a hand-written file list silently dropped
  // files such as renderMetaFields.tsx and vite-env.d.ts.
  async function copyTemplate(relPath: string) {
    const src = resolve(templatesDir, relPath);
    const dest = resolve(themeDir, relPath);
    const stat = await fs.stat(src);

    if (stat.isDirectory()) {
      await fs.mkdir(dest, { recursive: true });
      for (const entry of await fs.readdir(src)) {
        if (IGNORED_ENTRIES.has(entry)) continue;
        await copyTemplate(relative(templatesDir, resolve(src, entry)));
      }
      return;
    }

    await fs.mkdir(dirname(dest), { recursive: true });
    if (!stat.isFile()) return;

    const content = await fs.readFile(src, 'utf-8');
    const replaced = content.replace(/{{themeName}}/g, themeName);
    await fs.writeFile(dest, replaced, 'utf-8');
  }

  await copyTemplate('');

  console.log(`✅ Theme "${themeName}" created at ${themeDir}`);
  console.log('   Execute: okcms theme:build ' + themeName);
  console.log('   Execute: okcms theme:dev ' + themeName);
}
