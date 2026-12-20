#!/usr/bin/env bun
/**
 * Enhanced dev script for okcms
 * Auto-runs migrate, seedIfEmpty, theme:build (watch), then starts server
 */

import { spawn } from 'child_process';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { join, resolve } from 'path';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
// Commands must run in the user's project, not in the package directory:
// the project owns .env, themes/, storage/ and plugins/.
const ROOT = process.cwd();

// When installed from npm only dist/ exists, so the server entry lives beside
// this script. In development the TypeScript entry is used instead.
function resolveServerEntry(): string {
  const candidates = [
    resolve(__dirname, '../server/index.js'),
    resolve(__dirname, '../server/index.ts'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`Server entry not found. Checked: ${candidates.join(', ')}`);
}

// Always run this package's own CLI entry, never a remote `bunx okcms` lookup.
function resolveCliEntry(): string {
  const candidates = [
    resolve(__dirname, '../cli/index.js'),
    resolve(__dirname, '../cli/index.ts'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`CLI entry not found. Checked: ${candidates.join(', ')}`);
}

// Resolves the migration runner script. In development the TypeScript
// entry is used; when published only dist/ exists.
function resolveMigrateRunEntry(): string {
  const candidates = [
    resolve(__dirname, '../scripts/migrate-run.js'),
    resolve(__dirname, '../scripts/migrate-run.ts'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`migrate-run entry not found. Checked: ${candidates.join(', ')}`);
}

// Read .env explicitly so child processes do not depend on Bun auto-loading it.
function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  const env: Record<string, string> = {};
  for (const rawLine of readFileSync(path, 'utf-8').split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

function buildChildEnv(): NodeJS.ProcessEnv {
  const fileEnv = readEnvFile(resolve(ROOT, '.env'));
  // Explicit shell variables win over the file, like dotenv.
  return { ...fileEnv, ...process.env };
}

interface DevEnhancedOptions {
  port?: number;
  skipMigrate?: boolean;
  skipSeed?: boolean;
  skipI18n?: boolean;
  skipThemeBuild?: boolean;
  skipJobs?: boolean;
  skipSitemaps?: boolean;
  theme?: string;
}

interface ProjectTheme {
  name: string;
  headless: boolean;
}

function listProjectThemes(): ProjectTheme[] {
  const themesDir = resolve(ROOT, 'themes');
  if (!existsSync(themesDir)) return [];

  const themes: ProjectTheme[] = [];
  for (const entry of readdirSync(themesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = join(themesDir, entry.name, 'theme.json');
    if (!existsSync(manifestPath)) continue;
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
      themes.push({ name: entry.name, headless: manifest.headless === true });
    } catch {
      themes.push({ name: entry.name, headless: false });
    }
  }
  return themes;
}

/**
 * Choose a theme that can run in the Vite dev server. If the requested theme
 * is missing, use the only public theme of the project (blog/ecommerce
 * scaffolds). Headless projects have no public theme to run.
 */
function resolveDevTheme(requested: string): string | null {
  const themes = listProjectThemes();
  if (themes.length === 0) return null;
  const requestedTheme = themes.find((theme) => theme.name === requested && !theme.headless);
  if (requestedTheme) return requestedTheme.name;
  const publicThemes = themes.filter((theme) => !theme.headless);
  if (publicThemes.length === 0) return null;
  if (publicThemes.some((theme) => theme.name === 'default')) return 'default';
  return publicThemes[0].name;
}

async function devEnhanced(options: DevEnhancedOptions = {}) {
  const {
    port = 3000,
    skipMigrate = false,
    skipSeed = false,
    skipI18n = false,
    skipThemeBuild = false,
    skipJobs = false,
    skipSitemaps = false,
    theme: requestedTheme = 'default',
  } = options;
  const theme = resolveDevTheme(requestedTheme);

  console.log('🚀 Starting okcms dev (enhanced)...');
  console.log(`   Port: ${port}`);
  console.log(`   Theme: ${theme ?? 'headless'}`);

  const cliEntry = resolveCliEntry();
  const childEnv = buildChildEnv();

  // 1. Migrations (idempotent)
  // Smart migration runner: uses drizzle-kit push on empty databases and
  // drizzle-kit migrate on existing ones, with a destructive-safety layer.
  if (!skipMigrate) {
    console.log('\n🔄 Running migrations...');
    await runCommand('bun', [resolveMigrateRunEntry()], childEnv);
    console.log('✅ Migrations applied');
  }

  // 2. Seed (idempotent): always runs so missing defaults are restored.
  if (!skipSeed) {
    console.log('\n🌱 Running seed...');
    await runCommand('bun', [cliEntry, 'db:seed'], childEnv);
    console.log('✅ Seed completed');
  }

  // 3. i18n extract (best effort): keeps locale_strings in sync with the t()
  //    calls written since the last run. A failure never blocks the dev server.
  if (!skipI18n) {
    console.log('\n🌐 Extracting i18n keys...');
    try {
      await runCommand('bun', [cliEntry, 'i18n:extract'], childEnv);
      console.log('✅ i18n keys extracted');
    } catch {
      console.warn('⚠️  i18n:extract failed (non-blocking); run it manually to see the error');
    }
  }

  // 4. Theme build em watch mode (skipped for headless projects)
  let themeProcess: ReturnType<typeof spawn> | null = null;
  if (!skipThemeBuild && theme) {
    console.log('\n🎨 Starting theme:build (watch mode)...');
    themeProcess = spawn('bun', [cliEntry, 'theme:dev', theme, '--port', String(port + 2)], {
      cwd: ROOT,
      stdio: 'inherit',
      shell: true,
      env: childEnv,
    });
    // Aguardar theme server subir
    await sleep(3000);
    console.log('✅ Theme dev server running');
  } else if (!skipThemeBuild) {
    console.log('\n📭 No public theme found; starting in headless mode (API + Admin only)');
  }

  // 5. Start the main server
  console.log('\n🌐 Starting main server...');
  process.env.PORT = String(port);
  process.env.NODE_ENV = 'development';

  const serverProcess = spawn('bun', ['run', resolveServerEntry()], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: true,
    env: {
      ...childEnv,
      PORT: String(port),
      NODE_ENV: 'development',
      ...(themeProcess ? { OKCMS_THEME_DEV_URL: `http://localhost:${port + 2}` } : {}),
      OKCMS_SKIP_JOBS: skipJobs ? '1' : '0',
      OKCMS_SKIP_SITEMAPS: skipSitemaps ? '1' : '0',
    },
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

function runCommand(cmd: string, args: string[], env?: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, {
      cwd: ROOT,
      stdio: 'inherit',
      shell: true,
      env,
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
    console.error('❌ Dev failed:', err.message);
    process.exit(1);
  });
}

export { devEnhanced };