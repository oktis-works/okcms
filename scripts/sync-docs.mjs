#!/usr/bin/env node
// Syncs root-level docs into the create-okcms scaffold templates, so a
// scaffolded project never ships documentation older than the repo itself.
//
// Usage:
//   node scripts/sync-docs.mjs          write the copies
//   node scripts/sync-docs.mjs --check  exit 1 when out of sync (CI gate)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALL_TEMPLATES = ['base', 'default', 'blog', 'ecommerce', 'minimal'];

// base/ is always copied first and never ships API.md on its own: every
// selectable template provides it.
const COPIES = [
  { doc: 'PLUGIN.md', templates: ALL_TEMPLATES },
  { doc: 'THEME.md', templates: ALL_TEMPLATES },
  { doc: 'API.md', templates: ALL_TEMPLATES.filter((t) => t !== 'base') },
];

const check = process.argv.includes('--check');
const drift = [];

for (const { doc, templates } of COPIES) {
  const source = readFileSync(resolve(ROOT, doc), 'utf8');
  for (const template of templates) {
    const dest = resolve(ROOT, 'packages/create-okcms/src/templates', template, doc);
    let current = null;
    try {
      current = readFileSync(dest, 'utf8');
    } catch {
      // Missing file counts as drift.
    }
    if (current === source) continue;
    if (check) {
      drift.push(`${template}/${doc}`);
      continue;
    }
    writeFileSync(dest, source);
    console.log(`synced ${template}/${doc}`);
  }
}

if (check && drift.length > 0) {
  console.error('Template docs are out of sync with the root docs.');
  console.error('Run `bun run sync-docs` and commit the result:');
  for (const d of drift) console.error(`  ${d}`);
  process.exit(1);
}
if (check) console.log('Template docs are in sync with the root docs.');
