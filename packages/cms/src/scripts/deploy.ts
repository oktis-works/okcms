#!/usr/bin/env bun
/**
 * Deploy script for okcms with Cloudflare tunnel support
 * Builds production image, runs migrations, starts container with cloudflared tunnel
 */

import { execSync, execFileSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, join } from 'path';
import { stopContainer as stopDockerContainer } from './docker-utils';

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

  console.log('🚀 Starting okcms deploy...');
  console.log(`   Image: ${imageName}`);
  console.log(`   Tunnel: ${tunnelName}`);
  console.log(`   Port: ${port}`);

  // 1. Check env file
  const envPath = resolve(ROOT, envFile);
  if (!existsSync(envPath)) {
    throw new Error(`❌ File ${envFile} not found. Create it from .env.example`);
  }

  // Docker keeps the quotes of an env file value, Bun removes them. Write a
  // normalized copy so the container gets the same values as the dev server.
  const dockerEnvPath = normalizeEnvFile(envPath, version);
  const publicUrl = readEnvValue(envPath, 'APP_URL');

  // 2. Check tunnel token
  if (!tunnelToken) {
    throw new Error('❌ CLOUDFLARE_TUNNEL_TOKEN is not set. Configure it in .env.prod or as an environment variable');
  }

  // 3. Build the image (unless skipBuild)
  if (!skipBuild) {
    console.log('\n🔨 Building the production image...');
    execSync(`docker build --target runner -t ${imageName} .`, {
      cwd: ROOT,
      stdio: 'inherit',
    });
    console.log('✅ Build finished');
  }

  // 4. Pull the image (when skipBuild)
  if (skipBuild) {
    console.log('\n📥 Pulling the image...');
    execSync(`docker pull ${imageName}`, { stdio: 'inherit' });
  }

  // 5. Run migrations
  if (!skipMigrate) {
    console.log('\n🔄 Running migrations...');
    execFileSync('docker', [
      'run', '--rm', '--env-file', dockerEnvPath,
      '-v', `${resolve(ROOT, 'storage')}:/app/storage`,
      imageName, 'bunx', 'okcms', 'migrate',
    ], { cwd: ROOT, stdio: 'inherit' });
    console.log('✅ Migrations applied');
  }

  // 6. Seed (opcional)
  if (runSeed) {
    console.log('\n🌱 Seed do banco...');
    execFileSync('docker', [
      'run', '--rm', '--env-file', dockerEnvPath, imageName, 'bunx', 'okcms', 'db:seed',
    ], { cwd: ROOT, stdio: 'inherit' });
    console.log('✅ Seed finished');
  }

  // 7. Stop the previous container (when present)
  try {
    await stopDockerContainer(containerName);
    execSync(`docker rm ${containerName}`, { stdio: 'ignore' });
  } catch {
    // There was no previous container
  }

  // 8. Start container with cloudflared
  console.log('\n🌐 Starting container with Cloudflare Tunnel...');
  const containerId = await startContainerWithTunnel({
    imageName,
    containerName,
    envPath: dockerEnvPath,
    tunnelToken,
    port,
  });

  // 9. Health check
  console.log('\n🏥 Checking health...');
  const healthy = await waitForHealthCheck(`http://localhost:${port}/health`, healthCheckTimeout);

  if (!healthy) {
    console.error('❌ Health check failed');
    if (rollbackOnFailure) {
      console.log('🔄 Fazendo rollback...');
      try {
        await stopDockerContainer(containerName);
        execSync(`docker rm ${containerName}`, { stdio: 'ignore' });
      } catch {
        // There was no previous container
      }
      // Try to start the previous container again when it exists
      await rollback(containerName);
    }
    throw new Error('Deploy failed: health check did not pass');
  }

  const tunnelUrl = publicUrl ?? null;

  console.log('\n✅ Deploy finished successfully!');
  console.log(`   Local: http://localhost:${port}`);
  console.log(`   Public URL: ${tunnelUrl || 'Check the hostname in the Cloudflare dashboard'}`);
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

async function rollback(containerName: string): Promise<void> {
  try {
    const oldContainer = execSync(`docker ps -aq -f name=${containerName}-old`, { encoding: 'utf-8' }).trim();
    if (oldContainer) {
      execSync(`docker rename ${containerName}-old ${containerName}`, { stdio: 'inherit' });
      execSync(`docker start ${containerName}`, { stdio: 'inherit' });
      console.log('✅ Rollback finished');
    }
  } catch {
    console.log('⚠️ Rollback not possible - no previous container');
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
      // Ignore connection errors
    }
    await new Promise(r => setTimeout(r, 2000));
  }
  return false;
}

function readEnvValue(envPath: string, key: string): string | null {
  const match = readFileSync(envPath, 'utf-8').match(new RegExp(`^${key}\\s*=\\s*(.*)$`, 'm'));
  if (!match) return null;
  const value = match[1].trim().replace(/^(['"])(.*)\1$/, '$2');
  return value || null;
}

// Docker does not strip quotes from --env-file values, Bun does. Normalize the
// file so production reads the same values as the dev server.
function normalizeEnvFile(envPath: string, version: string): string {
  const lines = readFileSync(envPath, 'utf-8').split('\n').map((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) return line;
    const value = match[2].trim().replace(/^(['"])(.*)\1$/, '$2');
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
    console.error('❌ Deploy failed:', err.message);
    process.exit(1);
  });
}

export { deploy };