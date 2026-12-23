#!/usr/bin/env bun
import { dirname, resolve } from 'path';
import { existsSync, promises as fs } from 'fs';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function createPlugin(pluginName: string): Promise<void> {
  const cwd = process.cwd();
  const pluginsDir = resolve(cwd, 'plugins');

  if (!pluginName) {
    console.error('Usage: okcms create:plugin <plugin-name>');
    process.exit(1);
  }

  const slug = pluginName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const pluginDir = resolve(pluginsDir, slug);
  if (existsSync(pluginDir)) {
    console.error(`Plugin "${slug}" already exists at ${pluginDir}`);
    process.exit(1);
  }

  const templatesDir = resolve(__dirname, 'templates', 'plugin');
  const slugAdminName = slug.replace(/[^a-zA-Z0-9_$]/g, '_');

  async function copyTemplate(relPath: string) {
    const src = resolve(templatesDir, relPath);
    const dest = resolve(pluginDir, relPath);
    await fs.mkdir(resolve(dest, '..'), { recursive: true });
    let content = await fs.readFile(src, 'utf-8');
    content = content.replace(/{{pluginName}}/g, pluginName);
    content = content.replace(/{{slug}}/g, slug);
    content = content.replace(/{{slugAdminName}}/g, slugAdminName);
    await fs.writeFile(dest, content, 'utf-8');
  }

  const files = [
    'plugin.json',
    'package.json',
    'vite.config.ts',
    'tsconfig.json',
    'tsconfig.node.json',
    'src/index.ts',
    'src/admin/index.ts',
    'src/admin/styles.css',
    'src/server/index.ts',
    'src/server/routes.ts',
    'src/server/hooks.ts',
    'src/server/jobs.ts',
    'src/server/services.ts',
  ];

  for (const file of files) {
    await copyTemplate(file);
  }

  console.log(`✅ Plugin "${pluginName}" (slug: ${slug}) created at ${pluginDir}`);
  console.log('   Adicione ao plugin.json os field types, hooks, jobs e admin que desejar.');
  console.log('   Execute: okcms plugin:build ' + slug);
  console.log('   Execute: okcms plugin:install .');
  console.log('   Execute: okcms plugin:activate ' + slug);
}
