#!/usr/bin/env bun
import { Command } from 'commander';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync, existsSync, promises as fs } from 'fs';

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
  .option('--skip-validation', 'Skip PostgreSQL connection validation')
  .option('--no-db-check', 'Alias for --skip-validation')
  .option('--non-interactive', 'Fail fast without interactive prompts')
  .option('--db-url <url>', 'Override DATABASE_URL for this command')
  .action(async (options) => {
    await migrate(options.push, options);
  });

program
  .command('db:seed')
  .description('Seed database with initial data')
  .option('--if-empty', 'Only seed if database is empty')
  .option('--template <template>', 'Template to seed (default, blog, ecommerce, minimal)')
  .action(async (options) => {
    await seed(options.ifEmpty, options.template);
  });

program
  .command('db:check')
  .description('Validate PostgreSQL connection without running migrations')
  .option('--non-interactive', 'Fail fast without interactive prompts')
  .option('--db-url <url>', 'Override DATABASE_URL for this command')
  .action(async (options) => {
    await dbCheck(options);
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
    const { deactivatePlugin: runDeactivatePlugin } = await import('../scripts/deactivate-plugin');
    await runDeactivatePlugin(plugin);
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

// Theme eject (copia tema canônico para o projeto do consumidor)
program
  .command('theme:eject')
  .description('Eject a canonical theme into the consumer project')
  .argument('<name>', 'Theme name (blog, default, ecommerce)')
  .action(async (name) => {
    await ejectTheme(name);
  });

// Update (packages + migrations)
program
  .command('update')
  .description('Update project packages and apply pending migrations')
  .option('--check', 'Only check for available updates (apply nothing)')
  .option('--skip-migrate', 'Skip running migrations after updating')
  .option('--dry-run', 'Show what would be done without executing')
  .option('--skip-validation', 'Skip PostgreSQL connection validation')
  .option('--no-db-check', 'Alias for --skip-validation')
  .option('--non-interactive', 'Fail fast without interactive prompts (CI/CD)')
  .option('--db-url <url>', 'Override DATABASE_URL for this command')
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

async function migrate(push?: boolean, options?: { skipValidation?: boolean; noDbCheck?: boolean; nonInteractive?: boolean; dbUrl?: string }) {
  // O build do schema (dist/) é exigido pelo drizzle.config.ts e é encadeado
  // antes do migrate dentro do migrate-run.
  const { main: runMigrateRun } = await import('../scripts/migrate-run');
  await runMigrateRun();
}

async function seed(ifEmpty?: boolean, template?: string) {
  const { seed: runSeed } = await import('../scripts/seed');
  await runSeed(ifEmpty, template);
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

async function ejectTheme(name: string) {
  const ROOT = resolve(__dirname, '../..');
  const srcTheme = resolve(ROOT, 'themes', name);
  const destTheme = resolve(process.cwd(), 'themes', name);

  if (!existsSync(srcTheme)) {
    console.error(`❌ Tema canônico "${name}" não encontrado em packages/cms/themes/`);
    process.exit(1);
  }

  if (existsSync(destTheme)) {
    console.error(`❌ Tema "${name}" já existe em themes/${name}. Não sobrescrevendo.`);
    process.exit(1);
  }

  await fs.cp(srcTheme, destTheme, { recursive: true });
  console.log(`✅ Tema "${name}" ejetado para themes/${name}/`);
}

async function syncVersion(options: { write?: boolean; bump?: string }) {
  const { syncVersion: runSyncVersion } = await import('../scripts/sync-version');
  await runSyncVersion(options);
}

async function updateCommand(options: { check?: boolean; skipMigrate?: boolean; dryRun?: boolean; skipValidation?: boolean; noDbCheck?: boolean; nonInteractive?: boolean; dbUrl?: string }) {
  const { update: runUpdate } = await import('../scripts/update');
  await runUpdate({
    check: options.check,
    skipMigrate: options.skipMigrate,
    dryRun: options.dryRun,
    skipValidation: options.skipValidation || options.noDbCheck,
    nonInteractive: options.nonInteractive,
    dbUrl: options.dbUrl,
  });
}

async function dbCheck(options: { nonInteractive?: boolean; dbUrl?: string }) {
  const { validatePostgresConnection, getDatabaseUrl } = await import('../scripts/validate-db');
  const { showSuccess, showError, showInfo } = await import('../scripts/prompts');
  
  const dbUrl = options.dbUrl || await getDatabaseUrl();
  console.log('🔍 Validating PostgreSQL connection...');
  
  const result = await validatePostgresConnection(dbUrl, { timeout: 15000, retries: 1 });
  
  if (result.success) {
    showSuccess(`Connection OK (${result.connectionType}) - ${result.latencyMs}ms`);
    if (result.containerInfo) {
      showInfo(`Container: ${result.containerInfo.name} (${result.containerInfo.status})`);
      showInfo(`Image: ${result.containerInfo.image}`);
      showInfo(`Ports: ${result.containerInfo.ports.map(p => `${p.hostPort}:${p.containerPort}`).join(', ')}`);
    }
    showInfo(`Host: ${result.host}:${result.port}`);
    showInfo(`Database: ${result.database}`);
    showInfo(`User: ${result.user || '(default)'}`);
    process.exit(0);
  } else {
    showError(result.error?.message || 'Connection failed');
    if (result.error?.suggestion) {
      showInfo(result.error.suggestion);
    }
    if (result.containerInfo) {
      showInfo(`Container: ${result.containerInfo.name} (${result.containerInfo.status})`);
    }
    if (options.nonInteractive) {
      process.exit(1);
    }
    process.exit(1);
  }
}

// i18n CLI
program
  .command('i18n:extract')
  .description('Extract translation keys from code and register missing keys')
  .option('--dry-run', 'Only report missing keys without writing')
  .option('--locale <locale>', 'Locale for new keys', 'en')
  .option('--namespace <namespace>', 'Limit to one namespace')
  .action(async (options) => {
    const cli = await import('../scripts/i18n-cli');
    try {
      const result = await cli.i18nExtract(options);
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await cli.closeI18nCli();
    }
  });

program
  .command('i18n:validate')
  .description('Validate database strings against keys used in code')
  .option('--namespace <namespace>', 'Limit to one namespace')
  .option('--locale <locale>', 'Locale to validate', 'en')
  .action(async (options) => {
    const cli = await import('../scripts/i18n-cli');
    try {
      const result = await cli.i18nValidate(options);
      console.log(JSON.stringify(result, null, 2));
      if (result.missingInDb > 0 || result.invalidIcu > 0) process.exitCode = 1;
    } finally {
      await cli.closeI18nCli();
    }
  });

program
  .command('i18n:types')
  .description('Generate TypeScript LocaleKey types')
  .option('--output <path>', 'Output file path', 'i18n/keys.generated.ts')
  .option('--from-json <path>', 'Generate from a locale JSON file instead of the database')
  .action(async (options) => {
    const cli = await import('../scripts/i18n-cli');
    try {
      const result = await cli.i18nTypes(options);
      console.log(`Generated ${result.keys.length} keys -> ${result.output}`);
    } finally {
      await cli.closeI18nCli();
    }
  });

program
  .command('i18n:import')
  .description('Import translations from JSON or XLIFF')
  .option('--format <format>', 'Format (json|xliff)', 'json')
  .option('--namespace <namespace>', 'Namespace (required for JSON)')
  .option('--locale <locale>', 'Locale')
  .option('--file <path>', 'Input file')
  .option('--allow-invalid-icu', 'Store invalid ICU strings as obsolete instead of failing')
  .action(async (options) => {
    const cli = await import('../scripts/i18n-cli');
    try {
      const result = await cli.i18nImport({
        format: options.format === 'xliff' ? 'xliff' : 'json',
        namespace: options.namespace,
        locale: options.locale,
        file: options.file,
        allowInvalidIcu: options.allowInvalidIcu,
      });
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await cli.closeI18nCli();
    }
  });

program
  .command('i18n:export')
  .description('Export translations to JSON or XLIFF')
  .option('--locale <locale>', 'Locale (required)')
  .option('--namespace <namespace>', 'Namespace')
  .option('--format <format>', 'Format (json|xliff)', 'json')
  .option('--output <path>', 'Output file')
  .action(async (options) => {
    if (!options.locale) {
      console.error('--locale is required');
      process.exitCode = 1;
      return;
    }
    const cli = await import('../scripts/i18n-cli');
    try {
      const result = await cli.i18nExport({
        locale: options.locale,
        namespace: options.namespace,
        format: options.format === 'xliff' ? 'xliff' : 'json',
        output: options.output,
      });
      if (!result.output) console.log(result.content);
      else console.log(`Exported ${result.units} strings -> ${result.output}`);
    } finally {
      await cli.closeI18nCli();
    }
  });

program
  .command('i18n:migrate-json')
  .description('Migrate a legacy locale JSON file into the database')
  .option('--file <path>', 'Locale JSON file')
  .option('--namespace <namespace>', 'Namespace', 'cms')
  .option('--locale <locale>', 'Locale', 'en')
  .option('--allow-invalid-icu', 'Store invalid ICU strings as obsolete instead of skipping')
  .option('--dry-run', 'Only report what would be imported')
  .option('--no-backup', 'Keep the JSON file in place')
  .action(async (options) => {
    const cli = await import('../scripts/i18n-cli');
    const migrate = await import('../scripts/migrate-i18n-json-to-db');
    try {
      const result = await migrate.migrateI18nJsonToDb({
        file: options.file,
        namespace: options.namespace,
        locale: options.locale,
        allowInvalidIcu: options.allowInvalidIcu,
        dryRun: options.dryRun,
        backup: options.backup,
      });
      if (!result.file) {
        console.error('No locale JSON file found. Pass --file <path> to migrate a legacy catalog.');
        process.exitCode = 1;
        return;
      }
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await cli.closeI18nCli();
    }
  });

program
  .command('i18n:cleanup')
  .description('Mark or purge a namespace catalog')
  .requiredOption('--namespace <namespace>', 'Namespace')
  .option('--grace-period-days <days>', 'Delete obsolete rows older than this many days')
  .option('--purge', 'Delete all rows of the namespace')
  .action(async (options) => {
    const cli = await import('../scripts/i18n-cli');
    try {
      const result = await cli.i18nCleanup({
        namespace: options.namespace,
        gracePeriodDays: options.gracePeriodDays ? Number(options.gracePeriodDays) : undefined,
        purge: options.purge,
      });
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await cli.closeI18nCli();
    }
  });

program
  .command('i18n:review-conflicts')
  .description('List CMS/Weblate translation conflicts and optionally resolve one')
  .option('--locale <locale>', 'Filter by locale')
  .option('--status <status>', 'Filter by status', 'pending')
  .option('--id <id>', 'Conflict id to resolve')
  .option('--resolve <resolution>', 'Resolution (local|incoming)')
  .action(async (options) => {
    const cli = await import('../scripts/i18n-cli');
    try {
      const result = await cli.i18nReviewConflicts({
        locale: options.locale,
        status: options.status,
        id: options.id,
        resolve: options.resolve === 'incoming' || options.resolve === 'local' ? options.resolve : undefined,
      });
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await cli.closeI18nCli();
    }
  });

program.parse();