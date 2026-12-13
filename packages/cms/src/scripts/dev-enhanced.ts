#!/usr/bin/env bun
/**
 * Enhanced dev script for okcms
 * Auto-runs migrate, seedIfEmpty, theme:build (watch), then starts server
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { resolve } from 'path';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../../..');

interface DevEnhancedOptions {
  port?: number;
  skipMigrate?: boolean;
  skipSeed?: boolean;
  skipThemeBuild?: boolean;
  theme?: string;
}

async function devEnhanced(options: DevEnhancedOptions = {}) {
  const {
    port = 3000,
    skipMigrate = false,
    skipSeed = false,
    skipThemeBuild = false,
    theme = 'default',
  } = options;

  console.log('🚀 Iniciando okcms dev (enhanced)...');
  console.log(`   Porta: ${port}`);
  console.log(`   Tema: ${theme}`);

  // 1. Migrações (idempotente)
  if (!skipMigrate) {
    console.log('\n🔄 Rodando migrações...');
    await runCommand('bunx', ['okcms', 'migrate']);
    console.log('✅ Migrações aplicadas');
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

  const serverProcess = spawn('bun', ['run', 'src/server/index.ts'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, PORT: String(port), NODE_ENV: 'development' },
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