#!/usr/bin/env bun
/**
 * Dev:all script for okcms
 * Starts full dev environment: Docker Compose (postgres + redis) + okcms dev (enhanced)
 * Auto-configures .env for Docker Compose if missing
 */

import { spawn, execSync } from 'child_process';
import { resolve } from 'path';
import { existsSync, readFileSync, writeFileSync } from 'fs';

// Use process.cwd() so it works from the project directory
const ROOT = process.cwd();

interface DevAllOptions {
  port?: number;
  theme?: string;
  skipDocker?: boolean;
  composeFile?: string;
  waitTimeout?: number;
  autoEnv?: boolean;
  skipJobs?: boolean;
  skipSitemaps?: boolean;
}

async function devAll(options: DevAllOptions = {}) {
  const {
    port = 3000,
    theme = 'default',
    skipDocker = false,
    composeFile = 'docker-compose.yml',
    waitTimeout = 60000,
    autoEnv = true,
    skipJobs = false,
    skipSitemaps = false,
  } = options;

  console.log('🚀 Iniciando okcms dev:all (ambiente completo)...');
  console.log(`   Porta: ${port}`);
  console.log(`   Tema: ${theme}`);
  console.log(`   Compose: ${composeFile}`);
  console.log(`   Auto-env: ${autoEnv}`);

  // 0. Auto-configurar .env para Docker Compose
  if (autoEnv && !skipDocker) {
    await setupEnvForDockerCompose(composeFile);
  }

  let composeProcess: ReturnType<typeof spawn> | null = null;

  // 1. Subir Docker Compose (postgres + redis)
  if (!skipDocker) {
    console.log('\n🐳 Subindo PostgreSQL + Redis via Docker Compose...');
    
    const composePath = resolve(ROOT, composeFile);
    const { existsSync } = await import('fs');
    if (!existsSync(composePath)) {
      throw new Error(`❌ ${composeFile} não encontrado`);
    }

    // Only start infrastructure. The `cms` service runs the app itself, so
    // starting it here would run a second server (and recurse into dev:all).
    composeProcess = spawn('docker', ['compose', '-f', composeFile, 'up', '-d', 'postgres', 'redis'], {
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
    skipJobs,
    skipSitemaps,
  });
}

async function setupEnvForDockerCompose(composeFile: string): Promise<void> {
  const envPath = resolve(ROOT, '.env');
  const envExamplePath = resolve(ROOT, '.env.example');

  // Se .env já existe, não sobrescrever
  if (existsSync(envPath)) {
    console.log('\n📄 .env já existe, mantendo configuração atual');
    return;
  }

  // Se não tem .env.example, não pode fazer nada
  if (!existsSync(envExamplePath)) {
    console.warn('\n⚠️ .env.example não encontrado, pulando auto-config');
    return;
  }

  console.log('\n🔧 Configurando .env para Docker Compose...');

  let envContent = readFileSync(envExamplePath, 'utf-8');

  // Extrair config do docker-compose para obter DB name, user, password
  let dbName = 'okcms';
  let dbUser = 'postgres';
  let dbPass = 'postgres';
  // dev:all runs on the host, so the published ports are used. The `cms`
  // container gets its own service hostnames from docker-compose.yml.
  let dbHost = 'localhost';
  let dbPort = '5432';
  let redisUrl = 'redis://localhost:6379';

  try {
    const composeContent = readFileSync(resolve(ROOT, composeFile), 'utf-8');
    
    // Parse básico do docker-compose.yml para pegar env vars do postgres
    const dbMatch = composeContent.match(/POSTGRES_DB:\s*["']?([^"'\s]+)["']?/);
    if (dbMatch) dbName = dbMatch[1];
    
    const userMatch = composeContent.match(/POSTGRES_USER:\s*["']?([^"'\s]+)["']?/);
    if (userMatch) dbUser = userMatch[1];
    
    const passMatch = composeContent.match(/POSTGRES_PASSWORD:\s*["']?([^"'\s]+)["']?/);
    if (passMatch) dbPass = passMatch[1];
  } catch {
    // Usar defaults
  }

  // Substituir DATABASE_URL no .env
  const databaseUrl = `postgresql://${dbUser}:${dbPass}@${dbHost}:${dbPort}/${dbName}`;
  
  envContent = envContent.replace(
    /^DATABASE_URL=.*$/m,
    `DATABASE_URL="${databaseUrl}"`
  );

  // Substituir REDIS_URL
  envContent = envContent.replace(
    /^REDIS_URL=.*$/m,
    `REDIS_URL="${redisUrl}"`
  );

  // Garantir NODE_ENV=development
  envContent = envContent.replace(
    /^NODE_ENV=.*$/m,
    `NODE_ENV="development"`
  );

  // Garantir PORT
  envContent = envContent.replace(
    /^PORT=.*$/m,
    `PORT="3000"`
  );

  writeFileSync(envPath, envContent);
  console.log(`✅ .env criado com DATABASE_URL="${databaseUrl}"`);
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
    else if (arg === '--no-auto-env') options.autoEnv = false;
    else if (arg === '--skip-jobs') options.skipJobs = true;
    else if (arg === '--skip-sitemaps') options.skipSitemaps = true;
  }

  devAll(options).catch(err => {
    console.error('❌ Dev:all falhou:', err.message);
    process.exit(1);
  });
}

export { devAll };