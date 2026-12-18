import { cp, readdir, rm } from 'fs/promises';
import { basename, join, resolve } from 'path';

// Canonical themes live in the CMS package. create-okcms ships a copy so a
// scaffolded project gets its theme even when the dependency is installed
// later (the published CLI cannot read the monorepo layout).
const source = resolve(import.meta.dir, '../../cms/themes');
const destination = resolve(import.meta.dir, '../themes');

await rm(destination, { recursive: true, force: true });

// Build output and dependencies are machine-specific. They are rebuilt from
// source, so they must not be shipped in the CLI bundle.
const IGNORED_DIRECTORIES = new Set(['dist', 'node_modules', '.git']);

for (const entry of await readdir(source, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  await cp(join(source, entry.name), join(destination, entry.name), {
    recursive: true,
    filter: (filePath) => !IGNORED_DIRECTORIES.has(basename(filePath)),
  });
}

console.log('✅ Themes copied into create-okcms');
