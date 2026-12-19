#!/usr/bin/env node
// Syncs root-level shared docs into the create-okcms base template, so a
// scaffolded project never ships documentation older than the repo itself.
//
// Shared docs live only in packages/create-okcms/src/templates/base/. The
// scaffold always copies base/ into the project, so every template (default,
// blog, ecommerce, minimal) gets the docs without duplicate copies.
//
// README.md.hbs in base/ is a project quickstart template, not a copy of the
// root README.md, so it is intentionally not handled here.
//
// Usage:
//   node scripts/sync-docs.mjs          write the base copies and remove stray copies
//   node scripts/sync-docs.mjs --check  exit 1 when out of sync (CI gate)
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES_ROOT = resolve(ROOT, 'packages/create-okcms/src/templates');
const BASE_TEMPLATE = 'base';
const OTHER_TEMPLATES = ['default', 'blog', 'ecommerce', 'minimal'];
const SHARED_DOCS = ['PLUGIN.md', 'THEME.md', 'API.md'];
const SHARED_NESTED_DOCS = [
  { from: 'docs/i18n-for-theme-plugin-devs.md', to: 'docs/i18n-for-theme-plugin-devs.md' },
];

const check = process.argv.includes('--check');
const drift = [];

for (const doc of SHARED_DOCS) {
  const source = readFileSync(resolve(ROOT, doc), 'utf8');
  const baseDest = resolve(TEMPLATES_ROOT, BASE_TEMPLATE, doc);
  const current = existsSync(baseDest) ? readFileSync(baseDest, 'utf8') : null;

  if (current !== source) {
    if (check) {
      drift.push(`${BASE_TEMPLATE}/${doc}`);
    } else {
      writeFileSync(baseDest, source);
      console.log(`synced ${BASE_TEMPLATE}/${doc}`);
    }
  }

  for (const template of OTHER_TEMPLATES) {
    const stray = resolve(TEMPLATES_ROOT, template, doc);
    if (!existsSync(stray)) continue;
    if (check) {
      drift.push(`${template}/${doc} (remove duplicate; shared docs live only in ${BASE_TEMPLATE}/)`);
    } else {
      rmSync(stray);
      console.log(`removed ${template}/${doc}`);
    }
  }
}

for (const { from, to } of SHARED_NESTED_DOCS) {
  const source = readFileSync(resolve(ROOT, from), 'utf8');
  const baseDest = resolve(TEMPLATES_ROOT, BASE_TEMPLATE, to);
  const current = existsSync(baseDest) ? readFileSync(baseDest, 'utf8') : null;

  if (current !== source) {
    if (check) {
      drift.push(`${BASE_TEMPLATE}/${to}`);
    } else {
      writeFileSync(baseDest, source);
      console.log(`synced ${BASE_TEMPLATE}/${to}`);
    }
  }
}

if (check && drift.length > 0) {
  console.error('Template docs are out of sync with the root docs.');
  console.error('Run `bun run sync-docs` and commit the result:');
  for (const d of drift) console.error(`  ${d}`);
  process.exit(1);
}
if (check) console.log('Template docs are in sync with the root docs (base-only).');
