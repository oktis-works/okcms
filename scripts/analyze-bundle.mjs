#!/usr/bin/env node
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, relative, resolve } from 'node:path';

const root = resolve('packages/cms/admin/dist/assets');
const output = resolve('coverage/bundle-analysis.json');

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else if (/\.(js|css)$/.test(entry.name)) files.push(path);
  }
  return files;
}

const files = await walk(root);
const assets = await Promise.all(files.map(async (file) => {
  const data = await readFile(file);
  return {
    file: relative(resolve('packages/cms/admin/dist'), file),
    bytes: data.byteLength,
    gzipBytes: gzipSync(data).byteLength,
  };
}));
assets.sort((a, b) => b.bytes - a.bytes);
await mkdir(resolve('coverage'), { recursive: true });
await writeFile(output, JSON.stringify({ generatedAt: new Date().toISOString(), assets }, null, 2));
console.table(assets);
console.log(`Bundle analysis written to ${relative(process.cwd(), output)}`);
