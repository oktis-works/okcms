#!/usr/bin/env bun
/**
 * okcms update
 *
 * Updates all project packages (dependencies and devDependencies) to the
 * latest version compatible with the package.json ranges, then applies
 * pending database migrations.
 *
 * When nothing is outdated and the database is already up to date, nothing
 * is downloaded or executed.
 */

import { readFileSync, existsSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();

interface UpdateOptions {
  check?: boolean;
  skipMigrate?: boolean;
  dryRun?: boolean;
  skipValidation?: boolean;
  nonInteractive?: boolean;
  dbUrl?: string;
}

async function readPkg(): Promise<{
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}> {
  const pkgPath = resolve(ROOT, 'package.json');
  if (!existsSync(pkgPath)) {
    throw new Error(`package.json not found in ${ROOT}`);
  }
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
  return {
    dependencies: pkg.dependencies,
    devDependencies: pkg.devDependencies,
  };
}

/** Detects the package manager from the lockfile present. */
function detectPackageManager(): 'bun' | 'npm' | 'yarn' | 'pnpm' {
  if (existsSync(resolve(ROOT, 'bun.lockb'))) return 'bun';
  if (existsSync(resolve(ROOT, 'package-lock.json'))) return 'npm';
  if (existsSync(resolve(ROOT, 'yarn.lock'))) return 'yarn';
  if (existsSync(resolve(ROOT, 'pnpm-lock.yaml'))) return 'pnpm';
  return 'bun';
}

/** Queries the npm registry for the latest version of a package. */
async function latestVersion(packageName: string): Promise<string | null> {
  try {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(packageName)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json() as { 'dist-tags'?: { latest?: string } };
    return data['dist-tags']?.latest ?? null;
  } catch {
    return null;
  }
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

/** Reads the installed version of a package from node_modules. */
function readInstalledVersion(packageName: string): string | null {
  try {
    const pkgPath = resolve(ROOT, 'node_modules', packageName, 'package.json');
    if (!existsSync(pkgPath)) return null;
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
    return pkg.version ?? null;
  } catch {
    return null;
  }
}

/** Writes the full package.json back to disk. */
function writePkg(pkg: Record<string, unknown>): void {
  const pkgPath = resolve(ROOT, 'package.json');
  const current = JSON.parse(readFileSync(pkgPath, 'utf-8'));
  const updated = { ...current, ...pkg };
  // preserve 2-space indentation
  const content = JSON.stringify(updated, null, 2) + '\n';
  writeFileSync(pkgPath, content, 'utf-8');
}

/** Updates exact-version entries in package.json to the installed version. */
function fixExactVersions(pkg: {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}): Array<{ name: string; from: string; to: string }> {
  const fixed: Array<{ name: string; from: string; to: string }> = [];
  const sections: Array<Record<string, string> | undefined> = [
    pkg.dependencies,
    pkg.devDependencies,
  ];

  for (const section of sections) {
    if (!section) continue;
    for (const [name, declared] of Object.entries(section)) {
      // Only exact versions (no range prefix) can drift silently.
      if (/^[~^>=<]/.test(declared)) continue;
      const installed = readInstalledVersion(name);
      if (!installed) continue;
      if (declared !== installed) {
        section[name] = installed;
        fixed.push({ name, from: declared, to: installed });
      }
    }
  }

  if (fixed.length > 0) {
    writePkg(pkg);
  }

  return fixed;
}

async function updatePackages(
  pm: 'bun' | 'npm' | 'yarn' | 'pnpm',
  dryRun: boolean,
): Promise<void> {
  const cmd =
    pm === 'bun' ? 'bun update' :
    pm === 'yarn' ? 'yarn upgrade' :
    pm === 'pnpm' ? 'pnpm update' :
    'npm update';

  if (dryRun) {
    console.log(`[dry-run] would run: ${cmd}`);
    return;
  }

  console.log(`\n📦 Updating packages with ${pm}...`);
  execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
}

async function runMigrate(options: { dryRun: boolean; skipValidation: boolean; nonInteractive: boolean; dbUrl?: string }): Promise<void> {
  if (options.dryRun) {
    console.log('[dry-run] would run: okcms migrate');
    return;
  }
  const { migrate } = await import('./migrate');
  await migrate({ 
    push: false, 
    skipValidation: options.skipValidation, 
    nonInteractive: options.nonInteractive,
    dbUrl: options.dbUrl,
  });
}

async function update(options: UpdateOptions = {}) {
  const { 
    check = false, 
    skipMigrate = false, 
    dryRun = false,
    skipValidation = false,
    nonInteractive = false,
    dbUrl,
  } = options;

  const pm = detectPackageManager();
  console.log(`🔍 Package manager: ${pm}`);
  console.log(`📁 Project: ${ROOT}\n`);

  // 1. Read the project dependencies
  let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  try {
    pkg = await readPkg();
  } catch (error) {
    console.error('❌', (error as Error).message);
    process.exit(1);
  }

  // Spreading an undefined object is a no-op, no fallback needed.
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  const depNames = Object.keys(allDeps);

  // 2. Query the npm registry for the latest versions
  console.log('🔎 Checking for available versions on npm...');
  const outdated: Array<{ name: string; installed: string; latest: string }> = [];

  for (const name of depNames) {
    const installed = allDeps[name];
    const latest = await latestVersion(name);
    if (!latest) {
      console.log(`   ⚠️  ${name}: could not query the registry`);
      continue;
    }
    if (isOutdated(installed, latest)) {
      outdated.push({ name, installed, latest });
      console.log(`   🔄 ${name}: ${installed} → ${latest}`);
    } else {
      console.log(`   ✅ ${name}: ${installed} (up to date)`);
    }
  }

  // 3. --check mode: report only (applies nothing)
  if (check) {
    console.log(`\n📋 Summary (--check):`);
    console.log(`   Outdated packages: ${outdated.length}`);
    if (outdated.length > 0) {
      console.log('   Run `okcms update` (without --check) to apply.');
    } else {
      console.log('   Everything is up to date.');
    }
    process.exit(outdated.length > 0 ? 1 : 0);
  }

  // 4. Update packages (when something is outdated)
  if (outdated.length > 0) {
    await updatePackages(pm, dryRun);
    console.log('✅ Packages updated.');

    // Re-read package.json after install (bun update may have changed it).
    pkg = await readPkg();

    // Fix exact-version deps that bun update silently skipped (e.g. "2.6.8" exact).
    const fixed = fixExactVersions(pkg);
    if (fixed.length > 0) {
      console.log('\n🔧 Fixed exact-version packages in package.json:');
      for (const f of fixed) {
        console.log(`   ${f.name}: ${f.from} → ${f.to}`);
      }
    }
  } else {
    console.log('\n✅ All packages are already at their latest versions.');
  }

  // 4b. Validate that package.json versions match what is installed.
  const mismatches: Array<{ name: string; declared: string; installed: string }> = [];
  for (const [name, declared] of Object.entries({
    ...pkg.dependencies,
    ...pkg.devDependencies,
  })) {
    const installed = readInstalledVersion(name);
    if (!installed) continue;
    // Strip range prefix for comparison.
    const declaredNorm = declared.replace(/^[~^>=<]+/, '');
    if (declaredNorm !== installed) {
      mismatches.push({ name, declared, installed });
    }
  }

  if (mismatches.length > 0) {
    console.log('\n⚠️  Version mismatch between package.json and installed packages:');
    for (const m of mismatches) {
      console.log(`   ${m.name}: package.json="${m.declared}" installed="${m.installed}"`);
    }
    console.log('   Run `okcms update` again to align package.json.');
  }

  // 5. Apply pending migrations (unless --skip-migrate)
  if (!skipMigrate) {
    console.log('\n🗄️  Checking for pending migrations...');
    try {
      await runMigrate({ 
        dryRun, 
        skipValidation, 
        nonInteractive,
        dbUrl,
      });
    } catch (error) {
      console.error('❌ Migration failed:', (error as Error).message);
      if (nonInteractive) {
        process.exit(1);
      }
      throw error;
    }
  } else {
    console.log('\n⏭️  Migration skipped (--skip-migrate).');
  }

  console.log('\n✅ Update finished.');
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const options: UpdateOptions = {};
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--check') options.check = true;
    else if (arg === '--skip-migrate') options.skipMigrate = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--skip-validation' || arg === '--no-db-check') options.skipValidation = true;
    else if (arg === '--non-interactive') options.nonInteractive = true;
    else if (arg.startsWith('--db-url=')) options.dbUrl = arg.split('=')[1];
  }

  update(options).catch((error) => {
    console.error('❌ Update failed:', (error as Error).message);
    process.exit(1);
  });
}

export { update, isOutdated, detectPackageManager };