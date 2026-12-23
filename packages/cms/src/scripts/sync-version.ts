import { existsSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

/**
 * Locate the workspace root. In the monorepo this is four levels above the
 * script; in the published package __dirname lives inside node_modules, so use
 * the current project when it has the workspace layout and fall back to the
 * module path otherwise.
 */
function findWorkspaceRoot(): string {
  const fromModule = resolve(__dirname, '../../../..');
  for (const candidate of [process.cwd(), fromModule]) {
    if (existsSync(resolve(candidate, 'packages', 'cms', 'package.json'))) {
      return candidate;
    }
  }
  return fromModule;
}

const ROOT = findWorkspaceRoot();
const PKG_ROOT = resolve(ROOT, 'packages');

const PACKAGES = [
  { name: '@oktis-works/okcms', path: 'cms' },
  { name: '@oktis-works/cms-admin', path: 'cms/admin' },
  { name: 'create-okcms', path: 'create-okcms' },
];

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown>;
}

function readVersion(pkgPath: string): string {
  return String(readJson(resolve(pkgPath, 'package.json')).version ?? '0.0.0');
}

function writeVersion(pkgPath: string, version: string): void {
  const pkgFile = resolve(pkgPath, 'package.json');
  const pkg = readJson(pkgFile);
  pkg.version = version;
  writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');
}

function bumpVersion(version: string, type: string): string {
  const [major, minor, patch] = version.split('.').map(Number);
  switch (type) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
    default:
      throw new Error(`Invalid bump type: ${type} (expected patch, minor or major)`);
  }
}

/**
 * Keep every workspace package on the same version as the core CMS package.
 * Without `write` it only reports drift; with `write` it aligns (and optionally
 * bumps) every package.json, including the repository root.
 */
export async function syncVersion(options: { write?: boolean; bump?: string }) {
  if (!existsSync(PKG_ROOT)) {
    console.log('sync-version: workspace packages/ not found; nothing to sync.');
    return;
  }

  const coreVersion = readVersion(resolve(PKG_ROOT, 'cms'));
  const outOfSync = PACKAGES
    .map((pkg) => ({ ...pkg, version: readVersion(resolve(PKG_ROOT, pkg.path)) }))
    .filter((pkg) => pkg.version !== coreVersion);

  if (outOfSync.length > 0) {
    console.error('❌ Versions out of sync:');
    for (const pkg of outOfSync) {
      console.error(`  ${pkg.name}: ${pkg.version} (expected ${coreVersion})`);
    }
    if (!options.write) {
      console.error('\nRun with --write to sync.');
      return;
    }
  }

  const newVersion = options.bump ? bumpVersion(coreVersion, options.bump) : coreVersion;

  if (options.bump) {
    console.log(`🔼 Bump ${options.bump}: ${coreVersion} → ${newVersion}`);
  }

  if (!options.write) {
    console.log(`✅ Versions in sync at ${coreVersion}`);
    return;
  }

  for (const pkg of PACKAGES) {
    writeVersion(resolve(PKG_ROOT, pkg.path), newVersion);
    console.log(`✅ ${pkg.name} → ${newVersion}`);
  }

  const rootPkgFile = resolve(ROOT, 'package.json');
  if (existsSync(rootPkgFile)) {
    const rootPkg = readJson(rootPkgFile);
    rootPkg.version = newVersion;
    writeFileSync(rootPkgFile, JSON.stringify(rootPkg, null, 2) + '\n');
  }

  console.log(`\n🎉 All packages at ${newVersion}`);
}
