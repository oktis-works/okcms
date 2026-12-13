#!/usr/bin/env bun
/**
 * Deploy command for okcms CLI
 * Deploys to production with Cloudflare tunnel
 */

import { Command } from 'commander';
import { deploy } from '../../scripts/deploy';

export function deployCommand(program: Command) {
  program
    .command('deploy')
    .description('Deploy to production with Cloudflare tunnel')
    .option('-v, --version <version>', 'Docker image version/tag', 'latest')
    .option('--env-file <file>', 'Environment file', '.env.prod')
    .option('--tunnel-token <token>', 'Cloudflare tunnel token (or CLOUDFLARE_TUNNEL_TOKEN env)')
    .option('--tunnel-name <name>', 'Tunnel name', 'okcms')
    .option('-p, --port <port>', 'Local port', '3000')
    .option('--skip-build', 'Skip Docker build (use existing image)')
    .option('--skip-migrate', 'Skip database migrations')
    .option('--seed', 'Run database seed')
    .option('--health-timeout <ms>', 'Health check timeout in ms', '60000')
    .option('--no-rollback', 'Disable rollback on failure')
    .action(async (options) => {
      try {
        await deploy({
          version: options.version,
          envFile: options.envFile,
          tunnelToken: options.tunnelToken,
          tunnelName: options.tunnelName,
          port: parseInt(options.port),
          skipBuild: options.skipBuild,
          skipMigrate: options.skipMigrate,
          runSeed: options.seed,
          healthCheckTimeout: parseInt(options.healthTimeout),
          rollbackOnFailure: options.rollback !== false,
        });
      } catch (error) {
        console.error('❌ Deploy falhou:', error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}