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
const TEMPLATE_RELATIVE = 'packages/create-okcms/src/templates/base/package.json.hbs';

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
 * The scaffold template must keep `{{okcmsVersion}}` so create-okcms injects
 * the range at runtime. Replacing it during a version bump pins generated
 * projects to a literal version that `okcms update` cannot follow.
 */
export function validateScaffoldTemplate(root: string = ROOT): void {
  const templatePath = resolve(root, TEMPLATE_RELATIVE);
  if (!existsSync(templatePath)) return;
  const content = readFileSync(templatePath, 'utf-8');
  if (!content.includes('{{okcmsVersion}}')) {
    throw new Error(
      `Scaffold template ${TEMPLATE_RELATIVE} must keep the {{okcmsVersion}} placeholder.`,
    );
  }
}

function updateReadmeBadge(root: string, version: string): void {
  const readmePath = resolve(root, 'README.md');
  if (!existsSync(readmePath)) return;
  const content = readFileSync(readmePath, 'utf-8');
  const next = content.replace(/(version-)\d+\.\d+\.\d+(-blue\.svg)/, `$1${version}$2`);
  if (next !== content) {
    writeFileSync(readmePath, next);
    console.log(`✅ README.md version badge → ${version}`);
  }
}

export interface SyncVersionOptions {
  write?: boolean;
  bump?: string;
}

export interface SyncVersionResult {
  exitCode: number;
}

/**
 * Keep every workspace package on the same version as the core CMS package.
 * Without `write` it only reports drift; with `write` it aligns (and optionally
 * bumps) every package.json, including the repository root and README badge.
 */
export async function syncVersion(
  options: SyncVersionOptions,
  root: string = ROOT,
): Promise<SyncVersionResult> {
  const pkgRoot = resolve(root, 'packages');

  if (!existsSync(pkgRoot)) {
    console.log('sync-version: workspace packages/ not found; nothing to sync.');
    return { exitCode: 0 };
  }

  try {
    validateScaffoldTemplate(root);
  } catch (error) {
    console.error(`❌ ${(error as Error).message}`);
    return { exitCode: 1 };
  }

  const coreVersion = readVersion(resolve(pkgRoot, 'cms'));
  const outOfSync = PACKAGES
    .map((pkg) => ({ ...pkg, version: readVersion(resolve(pkgRoot, pkg.path)) }))
    .filter((pkg) => pkg.version !== coreVersion);

  if (outOfSync.length > 0) {
    console.error('❌ Versions out of sync:');
    for (const pkg of outOfSync) {
      console.error(`  ${pkg.name}: ${pkg.version} (expected ${coreVersion})`);
    }
    if (!options.write) {
      console.error('\nRun with --write to sync.');
      return { exitCode: 1 };
    }
  }

  const newVersion = options.bump ? bumpVersion(coreVersion, options.bump) : coreVersion;

  if (options.bump) {
    console.log(`🔼 Bump ${options.bump}: ${coreVersion} → ${newVersion}`);
  }

  if (!options.write) {
    console.log(`✅ Versions in sync at ${coreVersion}`);
    return { exitCode: 0 };
  }

  for (const pkg of PACKAGES) {
    writeVersion(resolve(pkgRoot, pkg.path), newVersion);
    console.log(`✅ ${pkg.name} → ${newVersion}`);
  }

  const rootPkgFile = resolve(root, 'package.json');
  if (existsSync(rootPkgFile)) {
    const rootPkg = readJson(rootPkgFile);
    rootPkg.version = newVersion;
    writeFileSync(rootPkgFile, JSON.stringify(rootPkg, null, 2) + '\n');
    console.log(`✅ root package.json → ${newVersion}`);
  }

  updateReadmeBadge(root, newVersion);

  console.log(`\n🎉 All packages at ${newVersion}`);
  return { exitCode: 0 };
}

export function parseSyncVersionArgs(args: string[]): SyncVersionOptions {
  const options: SyncVersionOptions = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--write') {
      options.write = true;
    } else if (arg.startsWith('--bump=')) {
      options.bump = arg.slice('--bump='.length);
    } else if (arg === '--bump') {
      options.bump = args[i + 1];
      i++;
    }
  }
  if (options.bump && !['patch', 'minor', 'major'].includes(options.bump)) {
    throw new Error(`Invalid bump type: ${options.bump} (expected patch, minor or major)`);
  }
  return options;
}

/** CLI entry used by `bun run sync-version` and `okcms sync-version`. */
export async function runSyncVersionCli(args: string[]): Promise<void> {
  try {
    const options = parseSyncVersionArgs(args);
    const result = await syncVersion(options);
    if (result.exitCode !== 0) process.exitCode = result.exitCode;
  } catch (error) {
    console.error(`❌ ${(error as Error).message}`);
    process.exitCode = 1;
  }
}
