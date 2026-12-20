#!/usr/bin/env bun
/**
 * Dev commands for okcms CLI
 * Enhanced dev with auto-migrate/seed/theme:watch, and dev:all with Docker
 */

import { Command } from 'commander';
import { devEnhanced } from '../../scripts/dev-enhanced';
import { devAll } from '../../scripts/dev-all';

export function devCommand(program: Command) {
  // dev (enhanced)
  program
    .command('dev')
    .description('Start development server with auto-migrate, seed, theme:watch')
    .option('-p, --port <port>', 'Port to listen on', '3000')
    .option('-t, --theme <theme>', 'Theme name', 'default')
    .option('--skip-migrate', 'Skip database migrations')
    .option('--skip-seed', 'Skip database seed')
    .option('--skip-i18n', 'Skip i18n key extraction')
    .option('--skip-theme', 'Skip theme build')
    .option('--skip-jobs', 'Skip job scheduler startup')
    .option('--skip-sitemaps', 'Skip initial sitemap generation')
    .action(async (options) => {
      try {
        await devEnhanced({
          port: parseInt(options.port),
          theme: options.theme,
          skipMigrate: options.skipMigrate,
          skipSeed: options.skipSeed,
          skipI18n: options.skipI18n,
          skipThemeBuild: options.skipTheme,
          skipJobs: options.skipJobs,
          skipSitemaps: options.skipSitemaps,
        });
      } catch (error) {
        console.error('❌ Dev falhou:', error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });

  // dev:all
  program
    .command('dev:all')
    .description('Start full dev environment (Docker + okcms dev)')
    .option('-p, --port <port>', 'Port to listen on', '3000')
    .option('-t, --theme <theme>', 'Theme name', 'default')
    .option('--skip-docker', 'Skip Docker Compose (use external DB/Redis)')
    .option('--compose-file <file>', 'Docker Compose file', 'docker-compose.yml')
    .option('--wait-timeout <ms>', 'Health check timeout', '60000')
    .option('--no-auto-env', 'Skip automatic .env configuration for Docker')
    .option('--skip-jobs', 'Skip job scheduler startup')
    .option('--skip-sitemaps', 'Skip initial sitemap generation')
    .action(async (options) => {
      try {
        await devAll({
          port: parseInt(options.port),
          theme: options.theme,
          skipDocker: options.skipDocker,
          composeFile: options.composeFile,
          waitTimeout: parseInt(options.waitTimeout),
          autoEnv: options.autoEnv !== false,
          skipJobs: options.skipJobs,
          skipSitemaps: options.skipSitemaps,
        });
      } catch (error) {
        console.error('❌ Dev:all falhou:', error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}