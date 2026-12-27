#!/usr/bin/env bun
/**
 * okcms update
 *
 * Updates all project packages (dependencies and devDependencies), rewrites
 * package.json deterministically, then applies pending database migrations
 * with the newly installed CLI.
 *
 * Version policy:
 * - Range specs (^, ~, >=, etc.) move to the highest published version that
 *   satisfies the range, keeping the original operator.
 * - Exact specs move to the highest version in the same major line (same minor
 *   line for 0.x). `--latest` allows major jumps.
 * - Non-semver specs (file:, git:, workspace:, tags) are left untouched.
 *
 * The top-level `version` of a consumer project follows the okcms version only
 * when the project declares `@oktis-works/okcms` and its current version
 * matches the previous okcms version. Monorepo and internal projects keep
 * their own version.
 */

import { readFileSync, existsSync, writeFileSync, renameSync } from 'fs';
import { resolve } from 'path';
import { execFileSync } from 'child_process';
import semver from 'semver';

const OKCMS_PACKAGE = '@oktis-works/okcms';
const INTERNAL_PACKAGES = new Set([
  '@oktis-works/okcms',
  '@oktis-works/cms-admin',
  'create-okcms',
  'okcms',
]);

export type PackageManager = 'bun' | 'npm' | 'yarn' | 'pnpm';
export type DependencySection = 'dependencies' | 'devDependencies';

export interface ProjectPackage {
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [key: string]: unknown;
}

export interface ParsedSpec {
  operator: string;
  version: string;
}

export interface Packument {
  latest: string;
  versions: string[];
}

export interface SelectedTarget {
  operator: string;
  base: string;
  target: string;
}

export interface PlannedUpdate {
  name: string;
  section: DependencySection;
  declared: string;
  operator: string;
  from: string;
  to: string;
}

export interface InstallCommand {
  section: DependencySection;
  args: string[];
}

export interface VersionMismatch {
  name: string;
  declared: string;
  installed: string;
}

export interface VersionUpdate {
  from: string;
  to: string;
}

export interface UpdateOptions {
  check?: boolean;
  skipMigrate?: boolean;
  dryRun?: boolean;
  skipValidation?: boolean;
  nonInteractive?: boolean;
  dbUrl?: string;
  latest?: boolean;
  root?: string;
  fetchPackument?: (packageName: string) => Promise<Packument | null>;
  runInstall?: (pm: PackageManager, updates: PlannedUpdate[], root: string) => void;
  runMigrate?: (args: string[], root: string) => void;
  log?: (message: string) => void;
}

export interface UpdateResult {
  exitCode: number;
  updates: PlannedUpdate[];
  versionUpdate: VersionUpdate | null;
  mismatches: VersionMismatch[];
}

export interface ManifestRewriteOptions {
  updates: PlannedUpdate[];
  consumerProject: boolean;
  previousOkcmsVersions: string[];
  nextOkcmsVersion: string | null;
}

const PM_INSTALL_FLAGS: Record<PackageManager, Record<DependencySection, string[]>> = {
  bun: { dependencies: ['add'], devDependencies: ['add', '-d'] },
  npm: { dependencies: ['install'], devDependencies: ['install', '--save-dev'] },
  yarn: { dependencies: ['add'], devDependencies: ['add', '--dev'] },
  pnpm: { dependencies: ['add'], devDependencies: ['add', '--save-dev'] },
};

/** Detects the package manager from the lockfile present. */
function detectPackageManager(root: string = process.cwd()): PackageManager {
  if (existsSync(resolve(root, 'bun.lockb'))) return 'bun';
  if (existsSync(resolve(root, 'bun.lock'))) return 'bun';
  if (existsSync(resolve(root, 'package-lock.json'))) return 'npm';
  if (existsSync(resolve(root, 'yarn.lock'))) return 'yarn';
  if (existsSync(resolve(root, 'pnpm-lock.yaml'))) return 'pnpm';
  return 'bun';
}

/** Compares plain semver versions (ignores ranges like ^ ~ >= etc). */
function isOutdated(installed: string, latest: string): boolean {
  const norm = (v: string) => v.replace(/^[~^>=<]+/, '').split('.').map(Number);
  const a = norm(installed);
  const b = norm(latest);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x < y) return true;
    if (x > y) return false;
  }
  return false;
}

/** Parses an exact or single-operator semver spec. Returns null for other specs. */
function parseDeclaredSpec(spec: string): ParsedSpec | null {
  if (typeof spec !== 'string') return null;
  const match = /^(\^|~|>=|<=|>|<|=)?\s*v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)$/.exec(spec.trim());
  if (!match) return null;
  const version = semver.valid(match[2]);
  if (!version) return null;
  return { operator: match[1] ?? '', version };
}

/**
 * Chooses the target version for a declared spec.
 * Ranges use the highest satisfying version; exact specs stay on the same
 * major line (same minor for 0.x) unless `allowMajor` is set.
 */
function selectTargetVersion(
  declared: string,
  packument: Packument,
  allowMajor = false,
): SelectedTarget | null {
  const parsed = parseDeclaredSpec(declared);
  if (!parsed) return null;

  const base = parsed.version;
  const baseParsed = semver.parse(base);
  if (!baseParsed) return null;

  const validVersions = packument.versions.filter((v) => semver.valid(v));
  let target: string | null = null;

  if (allowMajor) {
    target = semver.valid(packument.latest) ? semver.clean(packument.latest) : null;
  } else if (parsed.operator === '' || parsed.operator === '=') {
    const isPrerelease = baseParsed.prerelease.length > 0;
    const candidates = validVersions.filter((v) => {
      const parsedVersion = semver.parse(v);
      if (!parsedVersion) return false;
      if (isPrerelease) {
        return (
          parsedVersion.major === baseParsed.major &&
          parsedVersion.minor === baseParsed.minor &&
          parsedVersion.patch === baseParsed.patch
        );
      }
      if (parsedVersion.prerelease.length > 0) return false;
      if (baseParsed.major === 0) {
        return parsedVersion.major === 0 && parsedVersion.minor === baseParsed.minor;
      }
      return parsedVersion.major === baseParsed.major;
    });
    target = candidates.reduce<string | null>((best, candidate) => {
      if (!best || semver.gt(candidate, best)) return candidate;
      return best;
    }, base);
  } else {
    target = semver.maxSatisfying(validVersions, declared, { includePrerelease: false }) ?? base;
  }

  if (!target || !semver.valid(target)) return null;
  if (semver.lt(target, base)) target = base;
  return { operator: parsed.operator, base, target: semver.clean(target) ?? target };
}

/** Builds explicit install commands per package manager. */
function buildInstallCommands(pm: PackageManager, updates: PlannedUpdate[]): InstallCommand[] {
  const commands: InstallCommand[] = [];
  for (const section of ['dependencies', 'devDependencies'] as DependencySection[]) {
    const specs = updates
      .filter((update) => update.section === section)
      .map((update) => `${update.name}@${update.to}`);
    if (specs.length === 0) continue;
    commands.push({
      section,
      args: [...PM_INSTALL_FLAGS[pm][section], ...specs],
    });
  }
  return commands;
}

/** Builds the migration command arguments for the installed CLI. */
function buildMigrateArgs(options: {
  skipValidation?: boolean;
  nonInteractive?: boolean;
  dbUrl?: string;
}): string[] {
  const args = ['migrate'];
  if (options.skipValidation) args.push('--skip-validation');
  if (options.nonInteractive) args.push('--non-interactive');
  if (options.dbUrl) args.push(`--db-url=${options.dbUrl}`);
  return args;
}

/**
 * Applies planned updates to the manifest and tracks the top-level version.
 * Mutates `pkg` and returns whether anything changed.
 */
function rewriteManifest(
  pkg: ProjectPackage,
  options: ManifestRewriteOptions,
): { changed: boolean; versionUpdate: VersionUpdate | null } {
  let changed = false;

  for (const update of options.updates) {
    pkg[update.section] ??= {};
    const nextSpec = `${update.operator}${update.to}`;
    if (pkg[update.section]![update.name] !== nextSpec) {
      pkg[update.section]![update.name] = nextSpec;
      changed = true;
    }
  }

  let versionUpdate: VersionUpdate | null = null;
  if (
    options.consumerProject &&
    typeof pkg.version === 'string' &&
    options.nextOkcmsVersion &&
    options.previousOkcmsVersions.includes(pkg.version) &&
    pkg.version !== options.nextOkcmsVersion
  ) {
    const from = pkg.version;
    pkg.version = options.nextOkcmsVersion;
    changed = true;
    versionUpdate = { from, to: options.nextOkcmsVersion };
  }

  return { changed, versionUpdate };
}

/** Reads the installed version of a package from node_modules. */
function readInstalledVersion(packageName: string, root: string): string | null {
  try {
    const pkgPath = resolve(root, 'node_modules', packageName, 'package.json');
    if (!existsSync(pkgPath)) return null;
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
    return typeof pkg.version === 'string' ? pkg.version : null;
  } catch {
    return null;
  }
}

/** Checks declared specs against the versions installed in node_modules. */
function findVersionMismatches(
  pkg: Pick<ProjectPackage, 'dependencies' | 'devDependencies'>,
  root: string = process.cwd(),
): VersionMismatch[] {
  const mismatches: VersionMismatch[] = [];
  for (const [name, declared] of Object.entries({
    ...pkg.dependencies,
    ...pkg.devDependencies,
  })) {
    const parsed = parseDeclaredSpec(declared);
    if (!parsed) continue;
    const installed = readInstalledVersion(name, root);
    if (!installed) continue;
    const installedValid = semver.valid(installed);
    if (!installedValid) continue;
    const exact = parsed.operator === '' || parsed.operator === '=';
    const ok = exact
      ? installedValid === parsed.version
      : semver.satisfies(installedValid, declared);
    if (!ok) {
      mismatches.push({ name, declared, installed });
    }
  }
  return mismatches;
}

/** Queries the npm registry for the version list and latest tag. */
async function fetchPackument(packageName: string): Promise<Packument | null> {
  try {
    const encoded = packageName.startsWith('@')
      ? `@${encodeURIComponent(packageName.slice(1))}`
      : encodeURIComponent(packageName);
    const res = await fetch(`https://registry.npmjs.org/${encoded}`, {
      headers: { Accept: 'application/vnd.npm.install-v1+json' },
    });
    if (!res.ok) return null;
    const data = await res.json() as {
      'dist-tags'?: { latest?: string };
      versions?: Record<string, unknown>;
    };
    const latest = data['dist-tags']?.latest;
    if (!latest || !semver.valid(latest)) return null;
    const versions = data.versions ? Object.keys(data.versions) : [latest];
    return { latest, versions };
  } catch {
    return null;
  }
}

function readPackageJson(root: string): { pkg: ProjectPackage; raw: string } {
  const pkgPath = resolve(root, 'package.json');
  if (!existsSync(pkgPath)) {
    throw new Error(`package.json not found in ${root}`);
  }
  const raw = readFileSync(pkgPath, 'utf-8');
  return { pkg: JSON.parse(raw) as ProjectPackage, raw };
}

function isInternalWorkspace(pkg: ProjectPackage): boolean {
  if (Array.isArray(pkg.workspaces)) return true;
  return typeof pkg.name === 'string' && INTERNAL_PACKAGES.has(pkg.name);
}

function formatPackageJson(pkg: ProjectPackage, original: string): string {
  const indentMatch = original.match(/^[ \t]+/m);
  const indent = indentMatch ? indentMatch[0] : '  ';
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  let content = JSON.stringify(pkg, null, indent);
  if (eol !== '\n') content = content.replace(/\n/g, eol);
  if (original.endsWith('\n')) content += eol;
  return content;
}

function writePackageJson(root: string, pkg: ProjectPackage, original: string): void {
  const pkgPath = resolve(root, 'package.json');
  const tempPath = resolve(root, `.package.json.tmp-${process.pid}`);
  writeFileSync(tempPath, formatPackageJson(pkg, original), 'utf-8');
  renameSync(tempPath, pkgPath);
}

function runDefaultInstall(pm: PackageManager, updates: PlannedUpdate[], root: string): void {
  const commands = buildInstallCommands(pm, updates);
  for (const command of commands) {
    console.log(`\n📦 Running ${pm} ${command.args.join(' ')}`);
    execFileSync(pm, command.args, { cwd: root, stdio: 'inherit' });
  }
}

function runDefaultMigrate(args: string[], root: string, dbUrl?: string): void {
  const binName = process.platform === 'win32' ? 'okcms.cmd' : 'okcms';
  const binPath = resolve(root, 'node_modules', '.bin', binName);
  if (!existsSync(binPath)) {
    throw new Error(
      `Local okcms CLI not found at ${binPath}. Install project dependencies before running okcms update.`,
    );
  }
  console.log(`\n🗄️  Running ${binPath} ${args.join(' ')}`);
  const env = dbUrl ? { ...process.env, DATABASE_URL: dbUrl } : process.env;
  execFileSync(binPath, args, { cwd: root, stdio: 'inherit', env });
}

async function update(options: UpdateOptions = {}): Promise<UpdateResult> {
  const {
    check = false,
    skipMigrate = false,
    dryRun = false,
    skipValidation = false,
    nonInteractive = false,
    dbUrl,
    latest = false,
    root = process.cwd(),
    log = console.log,
  } = options;

  const isTest = Boolean(process.env.VITEST);
  if (isTest && !options.fetchPackument) {
    throw new Error('Tests calling update() must inject fetchPackument.');
  }

  const fetchPackageInfo = options.fetchPackument ?? fetchPackument;
  const pm = detectPackageManager(root);
  log(`🔍 Package manager: ${pm}`);
  log(`📁 Project: ${root}\n`);

  const original = readPackageJson(root);
  const pkg = original.pkg;

  if (isInternalWorkspace(pkg)) {
    throw new Error(
      `Refusing to update internal workspace "${String(pkg.name ?? root)}". Use \`sync-version\` for monorepo packages; \`okcms update\` only updates consumer projects.`,
    );
  }

  const originalDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  const declaredOkcms = originalDeps[OKCMS_PACKAGE];
  const consumerProject = typeof declaredOkcms === 'string';
  const previousInstalledOkcms = readInstalledVersion(OKCMS_PACKAGE, root);
  const declaredOkcmsSpec = typeof declaredOkcms === 'string'
    ? parseDeclaredSpec(declaredOkcms)
    : null;
  const previousOkcmsVersions = Array.from(new Set(
    [previousInstalledOkcms, declaredOkcmsSpec?.version].filter(
      (v): v is string => typeof v === 'string' && v.length > 0,
    ),
  ));

  log('🔎 Checking for available versions on npm...');
  const updates: PlannedUpdate[] = [];
  const packumentCache = new Map<string, Packument | null>();

  for (const section of ['dependencies', 'devDependencies'] as DependencySection[]) {
    const sectionDeps = pkg[section];
    if (!sectionDeps) continue;

    for (const [name, declared] of Object.entries(sectionDeps)) {
      const parsed = parseDeclaredSpec(declared);
      if (!parsed) {
        log(`   ⏭️  ${name}: ${declared} (unsupported spec, unchanged)`);
        continue;
      }

      let packument = packumentCache.get(name);
      if (packument === undefined) {
        packument = await fetchPackageInfo(name);
        packumentCache.set(name, packument);
      }
      if (!packument) {
        log(`   ⚠️  ${name}: could not query the registry`);
        continue;
      }

      const selected = selectTargetVersion(declared, packument, latest);
      if (!selected) {
        log(`   ⚠️  ${name}: could not resolve a target version`);
        continue;
      }

      const installed = readInstalledVersion(name, root);
      const installedValid = installed ? semver.valid(installed) : null;
      const specOutdated = semver.gt(selected.target, selected.base);
      const installedOutdated = Boolean(
        installedValid && semver.lt(installedValid, selected.target),
      );

      if (specOutdated || installedOutdated) {
        updates.push({
          name,
          section,
          declared,
          operator: selected.operator,
          from: selected.base,
          to: selected.target,
        });
        log(`   🔄 ${name}: ${declared} → ${selected.operator}${selected.target}`);
      } else {
        log(`   ✅ ${name}: ${declared} (up to date)`);
      }
    }
  }

  const okcmsUpdate = updates.find((item) => item.name === OKCMS_PACKAGE);
  const nextOkcmsVersion = okcmsUpdate?.to
    ?? readInstalledVersion(OKCMS_PACKAGE, root)
    ?? declaredOkcmsSpec?.version
    ?? null;
  const rewriteOptions: ManifestRewriteOptions = {
    updates,
    consumerProject,
    previousOkcmsVersions,
    nextOkcmsVersion,
  };

  if (check) {
    log(`\n📋 Summary (--check):`);
    log(`   Outdated packages: ${updates.length}`);
    if (updates.length > 0) {
      log('   Run `okcms update` to apply.');
      if (!latest) log('   Use `okcms update --latest` to allow major version jumps.');
    } else {
      log('   Everything is up to date.');
    }
    return {
      exitCode: updates.length > 0 ? 1 : 0,
      updates,
      versionUpdate: null,
      mismatches: [],
    };
  }

  if (dryRun) {
    const previewPkg = JSON.parse(JSON.stringify(pkg)) as ProjectPackage;
    const preview = rewriteManifest(previewPkg, rewriteOptions);
    if (updates.length > 0) {
      log('\n[dry-run] would install:');
      for (const command of buildInstallCommands(pm, updates)) {
        log(`   ${pm} ${command.args.join(' ')}`);
      }
    }
    if (preview.versionUpdate) {
      log(`[dry-run] would update project version: ${preview.versionUpdate.from} → ${preview.versionUpdate.to}`);
    }
    if (!skipMigrate) {
      log(`[dry-run] would run: okcms ${buildMigrateArgs({ skipValidation, nonInteractive, dbUrl }).join(' ')}`);
    }
    return {
      exitCode: 0,
      updates,
      versionUpdate: preview.versionUpdate,
      mismatches: [],
    };
  }

  if (isTest && updates.length > 0 && !options.runInstall) {
    throw new Error('Tests calling update() with pending package updates must inject runInstall.');
  }
  if (isTest && !skipMigrate && !options.runMigrate) {
    throw new Error('Tests calling update() with migrations must inject runMigrate or skip migrations.');
  }

  if (updates.length > 0) {
    if (options.runInstall) {
      options.runInstall(pm, updates, root);
    } else {
      runDefaultInstall(pm, updates, root);
    }
    log('✅ Packages updated.');
  } else {
    log('\n✅ All packages are already at their latest versions.');
  }

  const current = readPackageJson(root);
  const currentPkg = current.pkg;
  const afterInstallOkcms = okcmsUpdate?.to
    ?? readInstalledVersion(OKCMS_PACKAGE, root)
    ?? declaredOkcmsSpec?.version
    ?? null;
  const rewrite = rewriteManifest(currentPkg, {
    ...rewriteOptions,
    nextOkcmsVersion: afterInstallOkcms,
  });

  if (rewrite.changed) {
    writePackageJson(root, currentPkg, current.raw);
  }
  if (rewrite.versionUpdate) {
    log(`🔖 Project version: ${rewrite.versionUpdate.from} → ${rewrite.versionUpdate.to}`);
  }

  const mismatches = findVersionMismatches(currentPkg, root);
  if (mismatches.length > 0) {
    log('\n⚠️  Version mismatch between package.json and installed packages:');
    for (const mismatch of mismatches) {
      log(`   ${mismatch.name}: package.json="${mismatch.declared}" installed="${mismatch.installed}"`);
    }
  }

  if (!skipMigrate) {
    log('\n🗄️  Checking for pending migrations...');
    const migrateArgs = buildMigrateArgs({ skipValidation, nonInteractive, dbUrl });
    try {
      if (options.runMigrate) {
        options.runMigrate(migrateArgs, root);
      } else {
        runDefaultMigrate(migrateArgs, root, dbUrl);
      }
    } catch (error) {
      log(`❌ Migration failed: ${(error as Error).message}`);
      throw error;
    }
  } else {
    log('\n⏭️  Migration skipped (--skip-migrate).');
  }

  log('\n✅ Update finished.');
  return {
    exitCode: mismatches.length > 0 ? 1 : 0,
    updates,
    versionUpdate: rewrite.versionUpdate,
    mismatches,
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const options: UpdateOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--check') options.check = true;
    else if (arg === '--skip-migrate') options.skipMigrate = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--latest') options.latest = true;
    else if (arg === '--skip-validation' || arg === '--no-db-check') options.skipValidation = true;
    else if (arg === '--non-interactive') options.nonInteractive = true;
    else if (arg.startsWith('--db-url=')) options.dbUrl = arg.split('=')[1];
  }

  update(options)
    .then((result) => {
      if (result.exitCode !== 0) process.exitCode = result.exitCode;
    })
    .catch((error) => {
      console.error('❌ Update failed:', (error as Error).message);
      process.exit(1);
    });
}

export {
  update,
  isOutdated,
  detectPackageManager,
  parseDeclaredSpec,
  selectTargetVersion,
  rewriteManifest,
  buildInstallCommands,
  buildMigrateArgs,
  findVersionMismatches,
};
