#!/usr/bin/env bun
/**
 * Dev:all script for okcms
 * Starts full dev environment: Docker Compose (postgres + redis) + okcms dev (enhanced)
 */

import { spawn, execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { resolve } from 'path';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../../..');

interface DevAllOptions {
  port?: number;
  theme?: string;
  skipDocker?: boolean;
  composeFile?: string;
  waitTimeout?: number;
}

async function devAll(options: DevAllOptions = {}) {
  const {
    port = 3000,
    theme = 'default',
    skipDocker = false,
    composeFile = 'docker-compose.yml',
    waitTimeout = 60000,
  } = options;

  console.log('🚀 Iniciando okcms dev:all (ambiente completo)...');
  console.log(`   Porta: ${port}`);
  console.log(`   Tema: ${theme}`);
  console.log(`   Compose: ${composeFile}`);

  let composeProcess: ReturnType<typeof spawn> | null = null;

  // 1. Subir Docker Compose (postgres + redis)
  if (!skipDocker) {
    console.log('\n🐳 Subindo PostgreSQL + Redis via Docker Compose...');
    
    // Verificar se compose file existe
    const composePath = resolve(ROOT, composeFile);
    const { existsSync } = await import('fs');
    if (!existsSync(composePath)) {
      throw new Error(`❌ ${composeFile} não encontrado`);
    }

    composeProcess = spawn('docker', ['compose', '-f', composeFile, 'up', '-d', '--build'], {
      cwd: ROOT,
      stdio: 'inherit',
      shell: true,
    });

    await new Promise<void>((resolve, reject) => {
      composeProcess!.on('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`docker compose up exited with code ${code}`));
      });
    });
    console.log('✅ Containers subidos');

    // 2. Aguardar healthchecks
    console.log('\n🏥 Aguardando healthchecks (postgres + redis)...');
    await waitForHealthChecks(composeFile, waitTimeout);
    console.log('✅ Serviços saudáveis');
  }

  // 3. Rodar okcms dev (enhanced)
  console.log('\n🌐 Iniciando okcms dev (enhanced)...');
  const { devEnhanced } = await import('./dev-enhanced');
  await devEnhanced({
    port,
    theme,
    skipMigrate: false,
    skipSeed: false,
    skipThemeBuild: false,
  });
}

async function waitForHealthChecks(composeFile: string, timeout: number): Promise<void> {
  const start = Date.now();
  const services = ['postgres', 'redis'];

  while (Date.now() - start < timeout) {
    try {
      const output = execSync(`docker compose -f ${composeFile} ps --format json`, {
        cwd: ROOT,
        encoding: 'utf-8',
      });
      const lines = output.trim().split('\n').filter(l => l);
      const statuses = lines.map(l => JSON.parse(l));
      
      const allHealthy = services.every(svc => 
        statuses.some(s => s.Service === svc && s.Health === 'healthy')
      );

      if (allHealthy) return;
    } catch {
      // Ignorar erros
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  throw new Error(`Timeout aguardando healthchecks (${timeout}ms)`);
}

// CLI
if (import.meta.main) {
  const args = process.argv.slice(2);
  const options: DevAllOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--port' || arg === '-p') options.port = parseInt(args[++i]);
    else if (arg === '--theme' || arg === '-t') options.theme = args[++i];
    else if (arg === '--skip-docker') options.skipDocker = true;
    else if (arg === '--compose-file') options.composeFile = args[++i];
    else if (arg === '--wait-timeout') options.waitTimeout = parseInt(args[++i]);
  }

  devAll(options).catch(err => {
    console.error('❌ Dev:all falhou:', err.message);
    process.exit(1);
  });
}

export { devAll };