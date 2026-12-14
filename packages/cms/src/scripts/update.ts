#!/usr/bin/env bun
/**
 * okcms update
 *
 * Atualiza todos os pacotes do projeto (dependências e devDependencies)
 * para a versão mais recente compatível com os ranges do package.json e,
 * em seguida, aplica migrations pendentes do banco de dados.
 *
 * Se já não houver nada a atualizar e o banco já estiver em dia, nada é
 * baixado nem executado.
 */

import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = process.cwd();

interface UpdateOptions {
  check?: boolean;
  skipMigrate?: boolean;
  dryRun?: boolean;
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

/** Detecta o gerenciador de pacotes pelo lockfile presente. */
function detectPackageManager(): 'bun' | 'npm' | 'yarn' | 'pnpm' {
  if (existsSync(resolve(ROOT, 'bun.lockb'))) return 'bun';
  if (existsSync(resolve(ROOT, 'package-lock.json'))) return 'npm';
  if (existsSync(resolve(ROOT, 'yarn.lock'))) return 'yarn';
  if (existsSync(resolve(ROOT, 'pnpm-lock.yaml'))) return 'pnpm';
  return 'bun';
}

/** Consulta o npm registry pela versão mais recente de um pacote. */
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

/** Compara versões semver simples (ignora range ^ ~ >= etc). */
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
    console.log(`[dry-run] executaria: ${cmd}`);
    return;
  }

  console.log(`\n📦 Atualizando pacotes com ${pm}...`);
  execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
}

async function runMigrate(dryRun: boolean): Promise<void> {
  if (dryRun) {
    console.log('[dry-run] executaria: okcms migrate');
    return;
  }
  const { migrate } = await import('./migrate');
  await migrate(false);
}

async function update(options: UpdateOptions = {}) {
  const { check = false, skipMigrate = false, dryRun = false } = options;

  const pm = detectPackageManager();
  console.log(`🔍 Gerenciador de pacotes: ${pm}`);
  console.log(`📁 Projeto: ${ROOT}\n`);

  // 1. Ler dependências do projeto
  let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  try {
    pkg = await readPkg();
  } catch (error) {
    console.error('❌', (error as Error).message);
    process.exit(1);
  }

  const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  const depNames = Object.keys(allDeps);

  // 2. Consultar versões mais recentes no npm
  console.log('🔎 Consultando versões disponíveis no npm...');
  const outdated: Array<{ name: string; installed: string; latest: string }> = [];

  for (const name of depNames) {
    const installed = allDeps[name];
    const latest = await latestVersion(name);
    if (!latest) {
      console.log(`   ⚠️  ${name}: não foi possível consultar o registro`);
      continue;
    }
    if (isOutdated(installed, latest)) {
      outdated.push({ name, installed, latest });
      console.log(`   🔄 ${name}: ${installed} → ${latest}`);
    } else {
      console.log(`   ✅ ${name}: ${installed} (atualizado)`);
    }
  }

  // 3. Modo --check: apenas relatar (não aplica nada)
  if (check) {
    console.log(`\n📋 Resumo (--check):`);
    console.log(`   Pacotes desatualizados: ${outdated.length}`);
    if (outdated.length > 0) {
      console.log('   Rode `okcms update` (sem --check) para aplicar.');
    } else {
      console.log('   Tudo atualizado.');
    }
    process.exit(outdated.length > 0 ? 1 : 0);
  }

  // 4. Atualizar pacotes (quando houver algo desatualizado)
  if (outdated.length > 0) {
    await updatePackages(pm, dryRun);
    console.log('✅ Pacotes atualizados.');
  } else {
    console.log('\n✅ Todos os pacotes já estão em suas versões mais recentes.');
  }

  // 5. Aplicar migrations pendentes (a menos que --skip-migrate)
  if (!skipMigrate) {
    console.log('\n🗄️  Verificando migrations pendentes...');
    await runMigrate(dryRun);
  } else {
    console.log('\n⏭️  Migração pulada (--skip-migrate).');
  }

  console.log('\n✅ Update concluído.');
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const options: UpdateOptions = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--check') options.check = true;
    else if (arg === '--skip-migrate') options.skipMigrate = true;
    else if (arg === '--dry-run') options.dryRun = true;
  }

  update(options).catch((error) => {
    console.error('❌ Update falhou:', (error as Error).message);
    process.exit(1);
  });
}

export { update };
