#!/usr/bin/env bun
/**
 * Deploy script for okcms with Cloudflare tunnel support
 * Builds production image, runs migrations, starts container with cloudflared tunnel
 */

import { execSync, execFileSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, join } from 'path';

// Deploy runs from the user's project (Dockerfile, .env.prod, storage).
const ROOT = process.cwd();

interface DeployOptions {
  version?: string;
  envFile?: string;
  tunnelToken?: string;
  tunnelName?: string;
  port?: number;
  skipBuild?: boolean;
  skipMigrate?: boolean;
  runSeed?: boolean;
  healthCheckTimeout?: number;
  rollbackOnFailure?: boolean;
}

async function deploy(options: DeployOptions = {}) {
  const {
    version = 'latest',
    envFile = '.env.prod',
    tunnelToken = process.env.CLOUDFLARE_TUNNEL_TOKEN,
    tunnelName = process.env.CLOUDFLARE_TUNNEL_NAME || 'okcms',
    port = 3000,
    skipBuild = false,
    skipMigrate = false,
    runSeed = false,
    healthCheckTimeout = 60000,
    rollbackOnFailure = true,
  } = options;

  const imageName = `ghcr.io/oktis-works/okcms:${version}`;
  const containerName = `okcms-${tunnelName}`;

  console.log('🚀 Iniciando deploy do okcms...');
  console.log(`   Imagem: ${imageName}`);
  console.log(`   Tunnel: ${tunnelName}`);
  console.log(`   Porta: ${port}`);

  // 1. Verificar env file
  const envPath = resolve(ROOT, envFile);
  if (!existsSync(envPath)) {
    throw new Error(`❌ Arquivo ${envFile} não encontrado. Crie a partir do .env.example`);
  }

  // Docker keeps the quotes of an env file value, Bun removes them. Write a
  // normalized copy so the container gets the same values as the dev server.
  const dockerEnvPath = normalizeEnvFile(envPath, version);
  const publicUrl = readEnvValue(envPath, 'APP_URL');

  // 2. Verificar tunnel token
  if (!tunnelToken) {
    throw new Error('❌ CLOUDFLARE_TUNNEL_TOKEN não definido. Configure no .env.prod ou variável de ambiente');
  }

  // 3. Build da imagem (se não skipBuild)
  if (!skipBuild) {
    console.log('\n🔨 Building imagem de produção...');
    execSync(`docker build --target runner -t ${imageName} .`, {
      cwd: ROOT,
      stdio: 'inherit',
    });
    console.log('✅ Build concluído');
  }

  // 4. Pull imagem (se skipBuild)
  if (skipBuild) {
    console.log('\n📥 Pulling imagem...');
    execSync(`docker pull ${imageName}`, { stdio: 'inherit' });
  }

  // 5. Rodar migrações
  if (!skipMigrate) {
    console.log('\n🔄 Rodando migrações...');
    execFileSync('docker', [
      'run', '--rm', '--env-file', dockerEnvPath,
      '-v', `${resolve(ROOT, 'storage')}:/app/storage`,
      imageName, 'bunx', 'okcms', 'migrate',
    ], { cwd: ROOT, stdio: 'inherit' });
    console.log('✅ Migrações aplicadas');
  }

  // 6. Seed (opcional)
  if (runSeed) {
    console.log('\n🌱 Seed do banco...');
    execFileSync('docker', [
      'run', '--rm', '--env-file', dockerEnvPath, imageName, 'bunx', 'okcms', 'db:seed',
    ], { cwd: ROOT, stdio: 'inherit' });
    console.log('✅ Seed concluído');
  }

  // 7. Parar container anterior (se existir)
  await stopContainer(containerName);

  // 8. Iniciar container com cloudflared
  console.log('\n🌐 Iniciando container com Cloudflare Tunnel...');
  const containerId = await startContainerWithTunnel({
    imageName,
    containerName,
    envPath: dockerEnvPath,
    tunnelToken,
    port,
  });

  // 9. Health check
  console.log('\n🏥 Verificando health check...');
  const healthy = await waitForHealthCheck(`http://localhost:${port}/health`, healthCheckTimeout);

  if (!healthy) {
    console.error('❌ Health check falhou');
    if (rollbackOnFailure) {
      console.log('🔄 Fazendo rollback...');
      await stopContainer(containerName);
      // Tentar subir container anterior se existir
      await rollback(containerName);
    }
    throw new Error('Deploy falhou: health check não passou');
  }

  const tunnelUrl = publicUrl ?? null;

  console.log('\n✅ Deploy concluído com sucesso!');
  console.log(`   Local: http://localhost:${port}`);
  console.log(`   Público: ${tunnelUrl || 'Verifique o hostname no dashboard do Cloudflare'}`);
  console.log(`   Admin: ${tunnelUrl ? `${tunnelUrl}/admin` : 'N/A'}`);

  return {
    containerId,
    tunnelUrl,
    localUrl: `http://localhost:${port}`,
  };
}

async function startContainerWithTunnel(params: {
  imageName: string;
  containerName: string;
  envPath: string;
  tunnelToken: string;
  port: number;
}): Promise<string> {
  const { imageName, containerName, envPath, tunnelToken, port } = params;

  // The tunnel is created in the Cloudflare dashboard and it knows the public
  // hostname, so the container only needs the token.
  execFileSync('docker', [
    'run', '-d',
    '--name', containerName,
    '--env-file', envPath,
    '-e', `CLOUDFLARE_TUNNEL_TOKEN=${tunnelToken}`,
    '-p', `${port}:${port}`,
    '-v', `${resolve(ROOT, 'storage')}:/app/storage`,
    '-v', `${resolve(ROOT, 'logs')}:/app/logs`,
    '--restart', 'unless-stopped',
    imageName,
    'sh', '-c', 'cloudflared tunnel --no-autoupdate run --token "$CLOUDFLARE_TUNNEL_TOKEN" & exec bunx okcms start',
  ], { cwd: ROOT, stdio: 'inherit' });

  const containerId = execSync(`docker ps -q -f name=${containerName}`, { encoding: 'utf-8' }).trim();
  return containerId;
}

async function stopContainer(containerName: string): Promise<void> {
  try {
    execSync(`docker stop ${containerName}`, { stdio: 'ignore' });
    execSync(`docker rm ${containerName}`, { stdio: 'ignore' });
    console.log(`🛑 Container anterior parado: ${containerName}`);
  } catch {
    // Container não existia
  }
}

async function rollback(containerName: string): Promise<void> {
  try {
    const oldContainer = execSync(`docker ps -aq -f name=${containerName}-old`, { encoding: 'utf-8' }).trim();
    if (oldContainer) {
      execSync(`docker rename ${containerName}-old ${containerName}`, { stdio: 'inherit' });
      execSync(`docker start ${containerName}`, { stdio: 'inherit' });
      console.log('✅ Rollback concluído');
    }
  } catch {
    console.log('⚠️ Rollback não possível - nenhum container anterior');
  }
}

async function waitForHealthCheck(url: string, timeout: number): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json() as { status?: string };
        if (data.status === 'ok' || data.status === 'healthy') {
          return true;
        }
      }
    } catch {
      // Ignorar erros de conexão
    }
    await new Promise(r => setTimeout(r, 2000));
  }
  return false;
}

function readEnvValue(envPath: string, key: string): string | null {
  const match = readFileSync(envPath, 'utf-8').match(new RegExp(`^${key}\\s*=\\s*(.*)$`, 'm'));
  if (!match) return null;
  const value = match[1].trim().replace(/^(['\"])(.*)\1$/, '$2');
  return value || null;
}

// Docker does not strip quotes from --env-file values, Bun does. Normalize the
// file so production reads the same values as the dev server.
function normalizeEnvFile(envPath: string, version: string): string {
  const lines = readFileSync(envPath, 'utf-8').split('\n').map((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) return line;
    const value = match[2].trim().replace(/^(['\"])(.*)\1$/, '$2');
    return `${match[1]}=${value}`;
  });

  const target = join('/tmp', `okcms-deploy-${version}-${process.pid}.env`);
  writeFileSync(target, lines.join('\n'), { mode: 0o600 });
  return target;
}

// CLI
if (import.meta.main) {
  const args = process.argv.slice(2);
  const options: DeployOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--version' || arg === '-v') options.version = args[++i];
    else if (arg === '--env-file') options.envFile = args[++i];
    else if (arg === '--tunnel-token') options.tunnelToken = args[++i];
    else if (arg === '--tunnel-name') options.tunnelName = args[++i];
    else if (arg === '--port' || arg === '-p') options.port = parseInt(args[++i]);
    else if (arg === '--skip-build') options.skipBuild = true;
    else if (arg === '--skip-migrate') options.skipMigrate = true;
    else if (arg === '--seed') options.runSeed = true;
    else if (arg === '--health-timeout') options.healthCheckTimeout = parseInt(args[++i]);
    else if (arg === '--no-rollback') options.rollbackOnFailure = false;
  }

  deploy(options).catch(err => {
    console.error('❌ Deploy falhou:', err.message);
    process.exit(1);
  });
}

export { deploy };