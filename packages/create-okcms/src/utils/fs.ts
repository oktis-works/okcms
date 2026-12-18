import { promises as fs } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';

// Compute the directory at runtime. When Bun bundles the CLI it replaces the
// global __dirname with the build machine path, which does not exist on the
// user's machine.
const currentDir = dirname(fileURLToPath(import.meta.url));

export async function copyTemplate(
  src: string,
  dest: string,
  data: Record<string, any>
) {
  await fs.mkdir(dest, { recursive: true });
  
  const entries = await fs.readdir(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = resolve(src, entry.name);
    const destPath = resolve(dest, entry.name);
    
    if (entry.isDirectory()) {
      await copyTemplate(srcPath, destPath, data);
    } else if (entry.isFile()) {
      let content = await fs.readFile(srcPath, 'utf-8');
      
      // Process handlebars templates only (.hbs files)
      if (entry.name.endsWith('.hbs')) {
        const template = Handlebars.compile(content);
        content = template(data);
        await fs.writeFile(destPath.replace('.hbs', ''), content);
      } else {
        await fs.writeFile(destPath, content);
      }
    }
  }
}

export async function renderTemplate(
  templatePath: string,
  data: Record<string, any>
): Promise<string> {
  const content = await fs.readFile(templatePath, 'utf-8');
  const template = Handlebars.compile(content);
  return template(data);
}

export async function copyTheme(projectRoot: string, themeName: string) {
  // Theme templates are bundled inside create-okcms itself (self-contained),
  // so the scaffold works even before @oktis-works/okcms is installed.
  // Single source of truth: packages/cms/themes/<themeId>/ is the canonical
  // theme location. create-okcms copies from there during scaffold.
  const themeId = themeName.replace(/^theme-/, '');
  const candidates = [
    resolve(currentDir, '../../../cms/themes', themeId),          // monorepo src: packages/cms/themes/<themeId>/
    resolve(currentDir, '../../cms/themes', themeId),             // monorepo dist
    resolve(currentDir, '../../../cms/themes', themeName),        // monorepo src: packages/cms/themes/theme-<themeId>/
    resolve(currentDir, '../../cms/themes', themeName),           // monorepo dist
    resolve(currentDir, '../src/templates/themes', themeName),    // create-okcms bundled themes (dist bundle / published CLI)
    resolve(currentDir, '../../src/templates/themes', themeName), // create-okcms bundled themes (src in monorepo)
    resolve(currentDir, '../../../cms/src/scripts/templates', themeName), // running from monorepo src
    resolve(currentDir, '../../cms/src/scripts/templates', themeName),     // running from dist
    resolve(process.cwd(), 'node_modules/@oktis-works/okcms/dist/themes', themeName), // published package (built themes)
    resolve(process.cwd(), 'node_modules/@oktis-works/okcms/themes', themeName), // published package (legacy)
  ];

  let themePath: string | null = null;
  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      themePath = candidate;
      break;
    } catch {
      // try next candidate
    }
  }

  // The theme's project directory uses the theme id (e.g. "default"), not the
  // bundled folder name (e.g. "theme-default"). The CMS resolves themes by id
  // (theme-runtime.ts / dev-theme.ts) and the active theme is seeded as
  // "default" (seed.ts), so the scaffold must produce themes/default/.
  const destPath = resolve(projectRoot, 'themes', themeId);

  try {
    if (!themePath) throw new Error(`Theme "${themeName}" not found`);
    await copyDir(themePath, destPath, {
      ignore: ['node_modules', 'dist', '.git', '*.log'],
    });
    console.log(`✅ Theme "${themeName}" copied to themes/${themeId}/`);
  } catch {
    console.warn(`⚠️ Theme "${themeName}" not found locally, will be installed from npm`);
    await fs.mkdir(destPath, { recursive: true });
    await fs.writeFile(resolve(destPath, '.gitkeep'), '');
  }
}

export async function copyCoreTheme(projectRoot: string) {
  // The core theme comes from @oktis-works/okcms package
  // In development, we copy from the local packages/cms/themes/default
  const candidates = [
    resolve(currentDir, '../themes/default'), // published package (themes/ is shipped)
    resolve(currentDir, '../../../cms/themes/default'), // running from src/utils
    resolve(currentDir, '../../cms/themes/default'), // running from the dist bundle in the monorepo
    resolve(process.cwd(), 'node_modules/@oktis-works/okcms/themes/default'),
  ];

  let coreThemePath: string | null = null;
  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      coreThemePath = candidate;
      break;
    } catch {
      // try next candidate
    }
  }

  const destPath = resolve(projectRoot, 'themes/default');

  try {
    if (!coreThemePath) throw new Error('Core theme not found');
    await copyDir(coreThemePath, destPath, { 
      ignore: ['node_modules', 'dist', '.git', '*.log'] 
    });
    console.log('✅ Core theme copied');
  } catch {
    console.warn('⚠️ Core theme not found locally, will be installed from npm');
    // Create empty theme directory structure
    await fs.mkdir(destPath, { recursive: true });
    await fs.writeFile(resolve(destPath, '.gitkeep'), '');
  }
}

interface CopyDirOptions {
  ignore?: string[];
}

async function copyDir(src: string, dest: string, options: CopyDirOptions = {}) {
  const { ignore = [] } = options;
  
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const shouldIgnore = ignore.some(pattern => {
      if (pattern.endsWith('/')) {
        return entry.name === pattern.slice(0, -1);
      }
      if (pattern.startsWith('*')) {
        return entry.name.endsWith(pattern.slice(1));
      }
      return entry.name === pattern;
    });
    
    if (shouldIgnore) continue;
    
    const srcPath = resolve(src, entry.name);
    const destPath = resolve(dest, entry.name);
    
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath, options);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}