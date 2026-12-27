import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, promises as fs, readFileSync } from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';
import { randomBytes } from 'crypto';
import { select, confirm } from '@clack/prompts';
import { copyTemplate } from '../utils/fs';
import { getTemplates, getTemplateTheme } from '../templates';
import { copyCoreTheme, copyTheme } from '../utils/fs';

const execAsync = promisify(exec);

function generateSecret(): string {
  return randomBytes(32).toString('hex');
}

const __dirname = resolve(fileURLToPath(import.meta.url), '..');

/** Reads the create-okcms version from the package root in dev and dist layouts. */
function readOwnVersion(): string {
  const candidates = [
    resolve(__dirname, '../package.json'),
    resolve(__dirname, '../../package.json'),
  ];
  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    try {
      const pkg = JSON.parse(readFileSync(candidate, 'utf-8'));
      if (typeof pkg.version === 'string') return pkg.version;
    } catch {
      // try the next candidate
    }
  }
  return '0.0.0';
}

/**
 * Locate the bundled template directory. In development the command runs from
 * `src/commands/` (templates at `../templates`); in the published dist bundle
 * it runs from `dist/` (templates copied from `src/templates`).
 */
function resolveTemplatesDir(): string {
  const candidates = [
    resolve(__dirname, '../templates'),
    resolve(__dirname, '../src/templates'),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

export async function initCommand(
  projectName: string,
  options: { template?: string; git?: boolean; packageManager?: string; skipInstall?: boolean },
  okcmsVersion?: string,
  projectVersion?: string
) {
  const cwd = resolve(process.cwd(), projectName);
  
  // 1. Check if directory exists
  try {
    await fs.stat(cwd);
    const overwrite = await confirm({ message: 'Directory already exists. Overwrite?' });
    if (!overwrite) {
      console.log('Operation cancelled.');
      process.exit(0);
    }
  } catch {
    // Directory doesn't exist, continue
  }

  // 2. Select template if not provided
  let template = options.template;
  if (!template) {
    const templates = getTemplates();
    template = await select({
      message: 'Choose a template:',
      options: templates.map(t => ({ value: t.name, label: t.label, hint: t.description })),
    }) as string;
  }

  // 3. Get project configuration
  const config = await getProjectConfig(projectName, options, okcmsVersion, projectVersion);
  const templateTheme = getTemplateTheme(template);
  const activeTheme = templateTheme?.replace(/^theme-/, '') ?? 'minimal';
  config.activeTheme = activeTheme;
  config.template = template;

  // 4. Copy base template
  const templatesDir = resolveTemplatesDir();
  const templatePath = resolve(templatesDir, template);
  await copyTemplate(
    resolve(templatesDir, 'base'),
    cwd,
    { projectName, ...config }
  );

  // 5. Copy template-specific files when the template has an override directory.
  // Shared files live in base/ and theme files come from the theme package.
  try {
    await fs.access(templatePath);
    await copyTemplate(templatePath, cwd, { projectName, ...config });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  // 6. Copy the template theme (minimal copies the headless marker)
  if (templateTheme) {
    await copyTheme(cwd, templateTheme);
    if (activeTheme === 'minimal') {
      console.log('\n📭 Headless marker copied; public pages are disabled');
    }
  } else {
    console.log('\n📭 Skipping public theme (headless/minimal template)');
  }

  // 7. Install dependencies
  if (!options.skipInstall) {
    await runInstall(cwd, options.packageManager || 'bun');
  }

  // 8. Initialize git
  if (options.git !== false) {
    await initGit(cwd);
  }

  console.log(`\n✅ Project "${projectName}" created successfully!`);
  console.log(`\n  cd ${projectName}`);
  console.log(`  bun run dev`);
}

async function getProjectConfig(projectName: string, options: any, okcmsVersion?: string, projectVersion?: string) {
  // Fall back to the range for this CLI release when no explicit range is passed.
  const okcmsRange = okcmsVersion || `^${readOwnVersion()}`;
  const config: Record<string, any> = {
    projectName,
    description: options.description || projectName,
    author: options.author || '',
    license: 'MIT',
    okcmsVersion: okcmsRange,
    projectVersion: projectVersion || '0.1.0',
    jwtSecret: generateSecret(),
    jwtRefreshSecret: generateSecret(),
    adminJwtSecret: generateSecret(),
    csrfSecret: generateSecret(),
  };

  return config;
}

async function runInstall(cwd: string, packageManager: string) {
  console.log('\n📦 Installing dependencies...');
  const commands: Record<string, string[]> = {
    bun: ['bun', 'install'],
    npm: ['npm', 'install'],
    yarn: ['yarn', 'install'],
    pnpm: ['pnpm', 'install'],
  };

  const cmd = commands[packageManager] || commands.bun;
  
  try {
    await execAsync(cmd.join(' '), { cwd });
    console.log('✅ Dependencies installed');
  } catch (error) {
    console.error('❌ Failed to install dependencies:', error);
    console.log(`Run "${cmd.join(' ')}" manually in ${cwd}`);
  }
}

async function initGit(cwd: string) {
  console.log('\n🔧 Initializing git...');
  try {
    await execAsync('git init', { cwd });
    await execAsync('git add .', { cwd });
    await execAsync('git commit -m "chore: initial commit"', { cwd });
    console.log('✅ Git initialized');
  } catch (error) {
    console.warn('⚠️ Failed to initialize git:', error);
  }
}