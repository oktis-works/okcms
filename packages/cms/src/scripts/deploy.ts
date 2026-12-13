#!/usr/bin/env bun
/**
 * Deploy script for okcms with Cloudflare tunnel support
 * Builds production image, runs migrations, starts container with cloudflared tunnel
 */

import { execSync, spawn } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { resolve, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../../..');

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
    execSync(
      `docker run --rm --env-file ${envPath} -v $(pwd)/storage:/app/storage ${imageName} bunx okcms migrate`,
      { cwd: ROOT, stdio: 'inherit' }
    );
    console.log('✅ Migrações aplicadas');
  }

  // 6. Seed (opcional)
  if (runSeed) {
    console.log('\n🌱 Seed do banco...');
    execSync(
      `docker run --rm --env-file ${envPath} ${imageName} bunx okcms db:seed`,
      { cwd: ROOT, stdio: 'inherit' }
    );
    console.log('✅ Seed concluído');
  }

  // 7. Parar container anterior (se existir)
  await stopContainer(containerName);

  // 8. Iniciar container com cloudflared
  console.log('\n🌐 Iniciando container com Cloudflare Tunnel...');
  const containerId = await startContainerWithTunnel({
    imageName,
    containerName,
    envPath,
    tunnelToken,
    tunnelName,
    port,
  });

  // 9. Health check
  console.log('\n🏥 Verificando health check...');
  const healthy = await waitForHealthCheck(`http://localhost:${port}/api/health`, healthCheckTimeout);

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

  // 10. Obter URL do tunnel
  const tunnelUrl = await getTunnelUrl(tunnelToken, tunnelName);

  console.log('\n✅ Deploy concluído com sucesso!');
  console.log(`   Local: http://localhost:${port}`);
  console.log(`   Tunnel: ${tunnelUrl || 'Verifique no dashboard do Cloudflare'}`);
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
  tunnelName: string;
  port: number;
}): Promise<string> {
  const { imageName, containerName, envPath, tunnelToken, tunnelName, port } = params;

  // Criar config do cloudflared
  const cloudflaredConfig = `
tunnel: ${tunnelName}
credentials-file: /etc/cloudflared/credentials.json
ingress:
  - hostname: ${tunnelName}.trycloudflare.com
    service: http://localhost:${port}
  - service: http_status:404
`;

  // Escrever config temporário
  const configDir = '/tmp/cloudflared-config';
  mkdirSync(configDir, { recursive: true });
  writeFileSync(join(configDir, 'config.yml'), cloudflaredConfig);

  // Iniciar container
  const cmd = [
    'docker run -d',
    `--name ${containerName}`,
    `--env-file ${envPath}`,
    `-p ${port}:${port}`,
    `-v ${configDir}:/etc/cloudflared/config:ro`,
    `-v $(pwd)/storage:/app/storage`,
    `-v $(pwd)/logs:/app/logs`,
    `--restart unless-stopped`,
    `${imageName}`,
    'sh -c "cloudflared tunnel --config /etc/cloudflared/config/config.yml run ${CLOUDFLARE_TUNNEL_TOKEN} & bunx okcms start"',
  ].join(' ');

  execSync(cmd, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, CLOUDFLARE_TUNNEL_TOKEN: tunnelToken } });

  // Obter container ID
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

async function getTunnelUrl(token: string, tunnelName: string): Promise<string | null> {
  try {
    // Tentar obter URL via API do Cloudflare
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    // Implementação simplificada - na prática, usaria a API para obter o hostname
    return `https://${tunnelName}.trycloudflare.com`;
  } catch {
    return null;
  }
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