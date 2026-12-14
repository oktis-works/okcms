#!/usr/bin/env bun
/**
 * Enhanced dev script for okcms
 * Auto-runs migrate, seedIfEmpty, theme:build (watch), then starts server
 */

import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { resolve } from 'path';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
// Commands must run in the user's project, not in the package directory:
// the project owns .env, themes/, storage/ and plugins/.
const ROOT = process.cwd();

// When installed from npm only dist/ exists, so the server entry lives beside
// this script. In development the TypeScript entry is used instead.
function resolveServerEntry(): string {
  const candidates = [
    resolve(__dirname, '../server/index.js'),
    resolve(__dirname, '../server/index.ts'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`Server entry not found. Checked: ${candidates.join(', ')}`);
}

interface DevEnhancedOptions {
  port?: number;
  skipMigrate?: boolean;
  skipSeed?: boolean;
  skipThemeBuild?: boolean;
  skipJobs?: boolean;
  skipSitemaps?: boolean;
  theme?: string;
}

async function devEnhanced(options: DevEnhancedOptions = {}) {
  const {
    port = 3000,
    skipMigrate = false,
    skipSeed = false,
    skipThemeBuild = false,
    skipJobs = false,
    skipSitemaps = false,
    theme = 'default',
  } = options;

  console.log('🚀 Iniciando okcms dev (enhanced)...');
  console.log(`   Porta: ${port}`);
  console.log(`   Tema: ${theme}`);

  // 1. Migrations (idempotent)
  if (!skipMigrate) {
    console.log('\n🔄 Running migrations...');
    await runCommand('bunx', ['okcms', 'migrate']);
    console.log('✅ Migrations applied');
  }

  // 2. Seed apenas se vazio (seedIfEmpty)
  if (!skipSeed) {
    console.log('\n🌱 Verificando seed...');
    await runCommand('bunx', ['okcms', 'db:seed', '--if-empty']);
    console.log('✅ Seed verificado');
  }

  // 3. Theme build em watch mode
  let themeProcess: ReturnType<typeof spawn> | null = null;
  if (!skipThemeBuild) {
    console.log('\n🎨 Iniciando theme:build (watch mode)...');
    themeProcess = spawn('bunx', ['okcms', 'theme:dev', theme, '--port', String(port + 2)], {
      cwd: ROOT,
      stdio: 'inherit',
      shell: true,
    });
    // Aguardar theme server subir
    await sleep(3000);
    console.log('✅ Theme dev server rodando');
  }

  // 4. Iniciar servidor principal
  console.log('\n🌐 Iniciando servidor principal...');
  process.env.PORT = String(port);
  process.env.NODE_ENV = 'development';

  const serverProcess = spawn('bun', ['run', resolveServerEntry()], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'development',
      OKCMS_SKIP_JOBS: skipJobs ? '1' : '0',
      OKCMS_SKIP_SITEMAPS: skipSitemaps ? '1' : '0',
    },
  });

  // Graceful shutdown
  const cleanup = async () => {
    console.log('\n🛑 Encerrando...');
    if (themeProcess) themeProcess.kill('SIGTERM');
    serverProcess.kill('SIGTERM');
    await sleep(1000);
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  // Aguardar processos
  await new Promise<void>((resolve) => {
    serverProcess.on('exit', () => resolve());
    themeProcess?.on('exit', () => resolve());
  });
}

function runCommand(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, {
      cwd: ROOT,
      stdio: 'inherit',
      shell: true,
    });
    proc.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// CLI
if (import.meta.main) {
  const args = process.argv.slice(2);
  const options: DevEnhancedOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--port' || arg === '-p') options.port = parseInt(args[++i]);
    else if (arg === '--skip-migrate') options.skipMigrate = true;
    else if (arg === '--skip-seed') options.skipSeed = true;
    else if (arg === '--skip-theme') options.skipThemeBuild = true;
    else if (arg === '--theme' || arg === '-t') options.theme = args[++i];
  }

  devEnhanced(options).catch(err => {
    console.error('❌ Dev falhou:', err.message);
    process.exit(1);
  });
}

export { devEnhanced };