#!/usr/bin/env bun
import { Command } from 'commander';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';

import { devCommand } from './commands/dev';
import { deployCommand } from './commands/deploy';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../..');
const pkgJson = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf-8'));

const program = new Command();

program
  .name('okcms')
  .description('OkCMS - Headless CMS with Admin SPA, SSR Themes, Plugins, i18n')
  .version(pkgJson.version);

// Dev commands (enhanced + dev:all)
devCommand(program);

// Deploy command (Cloudflare tunnel)
deployCommand(program);

// Build
program
  .command('build')
  .description('Build for production')
  .action(async () => {
    process.env.NODE_ENV = 'production';
    await build();
  });

// Start (production server)
program
  .command('start')
  .description('Start production server')
  .option('-p, --port <port>', 'Port to listen on', '3000')
  .action(async (options) => {
    process.env.PORT = options.port;
    process.env.NODE_ENV = 'production';
    const { start } = await import('../server/index');
    await start();
  });

// Database
program
  .command('migrate')
  .description('Run database migrations')
  .option('--push', 'Push schema changes directly to database')
  .action(async (options) => {
    await migrate(options.push);
  });

program
  .command('db:seed')
  .description('Seed database with initial data')
  .option('--if-empty', 'Only seed if database is empty')
  .action(async (options) => {
    await seed(options.ifEmpty);
  });

// Plugins
program
  .command('plugin:build')
  .description('Build plugin admin bundle')
  .argument('<plugin>', 'Plugin name or path')
  .action(async (plugin) => {
    await buildPlugin(plugin);
  });

program
  .command('plugin:install')
  .description('Install plugin')
  .argument('<source>', 'Plugin source (npm, github, local path)')
  .option('-v, --version <version>', 'Plugin version')
  .action(async (source, options) => {
    await installPlugin(source, options.version);
  });

program
  .command('plugin:activate')
  .description('Activate plugin')
  .argument('<plugin>', 'Plugin slug')
  .action(async (plugin) => {
    await activatePlugin(plugin);
  });

program
  .command('plugin:deactivate')
  .description('Deactivate plugin')
  .argument('<plugin>', 'Plugin slug')
  .action(async (plugin) => {
    await deactivatePlugin(plugin);
  });

program
  .command('plugin:create')
  .description('Create a new plugin skeleton')
  .argument('<name>', 'Plugin name')
  .action(async (name) => {
    await createPlugin(name);
  });

// Themes
program
  .command('theme:create')
  .description('Create a new theme skeleton')
  .argument('<name>', 'Theme name')
  .action(async (name) => {
    await createTheme(name);
  });

program
  .command('theme:build')
  .description('Build theme for production')
  .argument('[theme]', 'Theme name', 'default')
  .action(async (theme) => {
    await buildTheme(theme);
  });

program
  .command('theme:dev')
  .description('Start theme development server')
  .argument('[theme]', 'Theme name', 'default')
  .option('-p, --port <port>', 'Port for theme SSR', '3002')
  .action(async (theme, options) => {
    await devTheme(theme, options.port);
  });

// Update (pacotes + migrations)
program
  .command('update')
  .description('Atualiza pacotes do projeto e aplica migrations pendentes')
  .option('--check', 'Apenas verificar atualizações disponíveis (não aplicar)')
  .option('--skip-migrate', 'Pular execução de migrations após atualizar')
  .option('--dry-run', 'Mostrar o que seria feito sem executar')
  .action(async (options) => {
    await updateCommand(options);
  });

// Version sync
program
  .command('sync-version')
  .description('Sync package versions')
  .option('--write', 'Write changes')
  .option('--bump <type>', 'Bump version (patch|minor|major)')
  .action(async (options) => {
    await syncVersion(options);
  });

async function build() {
  const { build: buildServer } = await import('../scripts/build');
  await buildServer();
}

async function migrate(push?: boolean) {
  const { migrate: runMigrate } = await import('../scripts/migrate');
  await runMigrate(push);
}

async function seed(ifEmpty?: boolean) {
  const { seed: runSeed } = await import('../scripts/seed');
  await runSeed(ifEmpty);
}

async function buildPlugin(plugin: string) {
  const { buildPlugin: runBuildPlugin } = await import('../scripts/build-plugin');
  await runBuildPlugin(plugin);
}

async function installPlugin(source: string, version?: string) {
  const { installPlugin: runInstallPlugin } = await import('../scripts/install-plugin');
  await runInstallPlugin(source, version);
}

async function activatePlugin(plugin: string) {
  const { activatePlugin: runActivatePlugin } = await import('../scripts/activate-plugin');
  await runActivatePlugin(plugin);
}

async function deactivatePlugin(plugin: string) {
  const { deactivatePlugin: runDeactivatePlugin } = await import('../scripts/deactivate-plugin');
  await runDeactivatePlugin(plugin);
}

async function createTheme(name: string) {
  const { createTheme: runCreateTheme } = await import('../scripts/create-theme');
  await runCreateTheme(name);
}

async function createPlugin(name: string) {
  const { createPlugin: runCreatePlugin } = await import('../scripts/create-plugin');
  await runCreatePlugin(name);
}

async function buildTheme(theme: string) {
  const { buildTheme: runBuildTheme } = await import('../scripts/build-theme');
  await runBuildTheme(theme);
}

async function devTheme(theme: string, port: string) {
  const { devTheme: runDevTheme } = await import('../scripts/dev-theme');
  await runDevTheme(theme, port);
}

async function syncVersion(options: { write?: boolean; bump?: string }) {
  const { syncVersion: runSyncVersion } = await import('../scripts/sync-version');
  await runSyncVersion(options);
}

async function updateCommand(options: { check?: boolean; skipMigrate?: boolean; dryRun?: boolean }) {
  const { update: runUpdate } = await import('../scripts/update');
  await runUpdate(options);
}

program.parse();