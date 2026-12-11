import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { promises as fs } from 'fs';
import { select, text, confirm } from '@clack/prompts';
import { copyTemplate, renderTemplate } from '../utils/fs';
import { getTemplates } from '../templates';
import { copyCoreTheme } from '../utils/fs';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');

export async function initCommand(
  projectName: string,
  options: { template?: string; git?: boolean; packageManager?: string; skipInstall?: boolean }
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
  const config = await getProjectConfig(projectName, options);

  // 4. Copy base template
  const templatePath = resolve(__dirname, '../src/templates', template);
  await copyTemplate(
    resolve(__dirname, '../src/templates/base'),
    cwd,
    { projectName, ...config }
  );

  // 5. Copy template-specific files
  await copyTemplate(templatePath, cwd, { projectName, ...config });

  // 6. Copy core theme
  await copyCoreTheme(cwd);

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

async function getProjectConfig(projectName: string, options: any) {
  const config: Record<string, any> = {
    projectName,
    description: '',
    author: '',
    license: 'MIT',
  };

  // Interactive prompts for missing config
  if (!options.description) {
    config.description = await text({
      message: 'Project description:',
      placeholder: 'My OkCMS project',
      validate: (v?: string) => (v && v.length > 0 ? undefined : 'Description is required'),
    }) as string;
  }

  if (!options.author) {
    config.author = await text({
      message: 'Author name:',
      placeholder: 'Your Name',
    }) as string;
  }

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
    const proc = Bun.spawn(cmd, { cwd, stdout: 'inherit', stderr: 'inherit' });
    await proc.exited;
    console.log('✅ Dependencies installed');
  } catch (error) {
    console.error('❌ Failed to install dependencies:', error);
    console.log(`Run "${cmd.join(' ')}" manually in ${cwd}`);
  }
}

async function initGit(cwd: string) {
  console.log('\n🔧 Initializing git...');
  try {
    await Bun.spawn(['git', 'init'], { cwd, stdout: 'pipe', stderr: 'pipe' });
    await Bun.spawn(['git', 'add', '.'], { cwd, stdout: 'pipe', stderr: 'pipe' });
    await Bun.spawn(['git', 'commit', '-m', 'chore: initial commit'], { cwd, stdout: 'pipe', stderr: 'pipe' });
    console.log('✅ Git initialized');
  } catch (error) {
    console.warn('⚠️ Failed to initialize git:', error);
  }
}