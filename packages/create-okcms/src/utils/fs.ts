import { promises as fs } from 'fs';
import { resolve } from 'path';
import Handlebars from 'handlebars';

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
      
      // Process handlebars templates
      if (entry.name.endsWith('.hbs')) {
        const template = Handlebars.compile(content);
        content = template(data);
        await fs.writeFile(destPath.replace('.hbs', ''), content);
      } else {
        // Check if file contains template syntax
        if (content.includes('{{') && content.includes('}}')) {
          const template = Handlebars.compile(content);
          content = template(data);
        }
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

export async function copyCoreTheme(projectRoot: string) {
  // The core theme comes from @oktis-works/okcms package
  // In development, we copy from the local packages/cms/themes/default
  const candidates = [
    resolve(__dirname, '../../../cms/themes/default'), // running from src/commands
    resolve(__dirname, '../../cms/themes/default'), // running from dist bundle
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
  } catch (error) {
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