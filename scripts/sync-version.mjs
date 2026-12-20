#!/usr/bin/env node
// scripts/sync-version.mjs
// Uso: bun run sync-version [--write] [--bump=patch|minor|major]

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const ROOT = resolve(__dirname, '..');
const PKG_ROOT = resolve(ROOT, 'packages');

const PACKAGES = [
  { name: '@oktis-works/okcms', path: 'cms' },
  { name: '@oktis-works/cms-admin', path: 'cms/admin' },
  { name: 'create-okcms', path: 'create-okcms' },
  // SDKs mantidos como subpaths do @oktis-works/okcms (Opção B para admin-sdk,
  // theme-sdk e plugin-sdk permanecem no pacote principal).
  // Descomentar se futuramente forem separados em pacotes npm próprios:
  // { name: '@oktis-works/okcms-admin-sdk', path: 'cms/admin-sdk' },
  // { name: '@oktis-works/okcms-theme-sdk', path: 'cms/theme-sdk' },
  // { name: '@oktis-works/okcms-plugin-sdk', path: 'cms/plugin-sdk' },
];

function readVersion(pkgPath) {
  const pkg = JSON.parse(readFileSync(resolve(pkgPath, 'package.json'), 'utf-8'));
  return pkg.version;
}

function writeVersion(pkgPath, version) {
  const pkgPathFull = resolve(pkgPath, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPathFull, 'utf-8'));
  pkg.version = version;
  writeFileSync(pkgPathFull, JSON.stringify(pkg, null, 2) + '\n');
}

function bumpVersion(version, type) {
  const [major, minor, patch] = version.split('.').map(Number);
  switch (type) {
    case 'major': return `${major + 1}.0.0`;
    case 'minor': return `${major}.${minor + 1}.0`;
    case 'patch': return `${major}.${minor}.${patch + 1}`;
    default: throw new Error(`Invalid bump type: ${type}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const bumpArg = args.find(a => a.startsWith('--bump='));
  const bumpType = bumpArg ? bumpArg.split('=')[1] : null;

  // 1. Read current version from core (reference)
  const coreVersion = readVersion(resolve(PKG_ROOT, 'cms'));

  // 2. Check if all are in sync
  const outOfSync = [];
  for (const pkg of PACKAGES) {
    const v = readVersion(resolve(PKG_ROOT, pkg.path));
    if (v !== coreVersion) {
      outOfSync.push({ name: pkg.name, version: v, expected: coreVersion });
    }
  }

  if (outOfSync.length > 0) {
    console.error('❌ Versions out of sync:');
    outOfSync.forEach(p => console.error(`  ${p.name}: ${p.version} (expected ${p.expected})`));
    if (!write) {
      console.error('\nRun with --write to sync.');
      process.exit(1);
    }
  }

  // 3. Bump if requested
  let newVersion = coreVersion;
  if (bumpType) {
    newVersion = bumpVersion(coreVersion, bumpType);
    console.log(`🔼 Bump ${bumpType}: ${coreVersion} → ${newVersion}`);
  }

  // 4. Write new version to all
  if (write) {
    for (const pkg of PACKAGES) {
      writeVersion(resolve(PKG_ROOT, pkg.path), newVersion);
      console.log(`✅ ${pkg.name} → ${newVersion}`);
    }
    // Update root package.json too
    const rootPkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf-8'));
    rootPkg.version = newVersion;
    writeFileSync(resolve(ROOT, 'package.json'), JSON.stringify(rootPkg, null, 2) + '\n');
    console.log(`✅ root package.json → ${newVersion}`);

    // 5. Preencher {{okcmsVersion}} nos templates .hbs do create-okcms
    const hbsFiles = [
      resolve(ROOT, 'packages/create-okcms/src/templates/base/package.json.hbs'),
    ];
    for (const hbsPath of hbsFiles) {
      let content = readFileSync(hbsPath, 'utf-8');
      content = content.replace(/{{okcmsVersion}}/g, newVersion);
      writeFileSync(hbsPath, content);
      console.log(`✅ ${hbsPath} → {{okcmsVersion}} preenchido com ${newVersion}`);
    }
  } else {
    console.log(`\n📋 Current version: ${coreVersion}`);
    if (bumpType) console.log(`   Next (${bumpType}): ${newVersion}`);
    console.log(`\nUse --write to apply.`);
  }
}

export async function syncVersion(options) {
  // This would need to be adapted for programmatic use
  console.log('Use `bun run sync-version` from project root');
}

main().catch(e => { console.error(e); process.exit(1); });