import { join, resolve } from 'path';
import { existsSync, mkdirSync, readFileSync, cpSync } from 'fs';
import { execSync } from 'child_process';

// Commands run in the user's project, not in the package directory: plugins,
// node_modules and temp files belong to the project.
const ROOT = process.cwd();

const PLUGINS_DIR = resolve(ROOT, 'plugins');

export async function installPlugin(source: string, version?: string) {
  console.log(`📦 Installing plugin: ${source}${version ? `@${version}` : ''}`);

  try {
    // Detect the source type
    if (source.startsWith('./') || source.startsWith('/') || source.startsWith('../')) {
      // Local path: use the existing build-plugin
      const { buildPlugin } = await import('./build-plugin');
      await buildPlugin(resolve(ROOT, source));
      console.log(`✅ Plugin ${source} installed successfully`);
      return;
    }

    // Tentar npm install primeiro
    try {
      await installFromNpm(source, version);
      return;
    } catch {
      // If it fails, try GitHub
    }

    // Tentar GitHub (formato: usuario/repo ou usuario/repo.git)
    if (source.includes('github.com') || (source.includes('/') && !source.startsWith('http'))) {
      await installFromGitHub(source, version);
      return;
    }

    throw new Error(`Could not install the plugin "${source}". Unrecognized source.`);
  } catch (error) {
    console.error(`❌ Failed to install plugin ${source}:`, (error as Error).message);
    throw error;
  }
}

async function installFromNpm(packageName: string, version?: string) {
  const packageSpec = version ? `${packageName}@${version}` : packageName;

  console.log(`📦 Installing plugin via npm: ${packageSpec}`);

  try {
    execSync(`npm install ${packageSpec}`, {
      cwd: ROOT,
      stdio: 'pipe',
      timeout: 120000,
    });
  } catch {
    try {
      execSync(`bun add ${packageSpec}`, {
        cwd: ROOT,
        stdio: 'pipe',
        timeout: 120000,
      });
    } catch {
      throw new Error(`Could not install ${packageSpec} via npm ou bun`);
    }
  }

  // After installing, try to find plugin.json
  const packageNamePart = packageName.split('/').pop();
  if (!packageNamePart) {
    throw new Error(`Could not determine the package name: ${packageName}`);
  }
  // Scoped packages keep the scope in the node_modules path.
  const pluginDir = resolve(ROOT, 'node_modules', packageName);
  const manifestPath = join(pluginDir, 'plugin.json');

  if (existsSync(manifestPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    const pluginDestDir = resolve(PLUGINS_DIR, manifest.slug);

    if (existsSync(pluginDestDir)) {
      await import('fs/promises').then(fs => fs.rm(pluginDestDir, { recursive: true }));
    }
    mkdirSync(pluginDestDir, { recursive: true });
    cpSync(pluginDir, pluginDestDir, { recursive: true });

    // Construir o plugin
    const { buildPlugin } = await import('./build-plugin');
    await buildPlugin(pluginDestDir);

    console.log(`✅ Plugin ${manifest.slug} installed via npm`);
  } else {
    throw new Error(`plugin.json not found in package ${packageName}`);
  }
}

async function installFromGitHub(repoSpec: string, version?: string) {
  let repoUrl: string;

  if (repoSpec.startsWith('http://') || repoSpec.startsWith('https://')) {
    repoUrl = repoSpec;
  } else if (repoSpec.includes('github.com')) {
    repoUrl = repoSpec;
  } else {
    repoUrl = `https://github.com/${repoSpec}`;
  }

  const safeRepoName = repoSpec.replace(/[^a-zA-Z0-9]/g, '_');
  const tmpDir = resolve(ROOT, 'tmp', 'plugin-install', safeRepoName);
  const pluginDir = resolve(tmpDir, 'repo');

  try {
    // Clone the repository
    execSync(`git clone --depth 1 ${repoUrl} ${pluginDir}`, {
      stdio: 'pipe',
      timeout: 120000,
    });

    // Check out the version/branch when specified
    if (version && version !== 'main') {
      try {
        execSync(`git checkout ${version}`, {
          cwd: pluginDir,
          stdio: 'pipe',
          timeout: 60000,
        });
      } catch {
        try {
          execSync(`git checkout tags/${version}`, {
            cwd: pluginDir,
            stdio: 'pipe',
            timeout: 60000,
          });
        } catch {
          throw new Error(`Could not check out version ${version}`);
        }
      }
    }

    // Look for plugin.json inside the cloned directory
    let manifestPath: string | null = null;
    const manifestPathDirect = join(pluginDir, 'plugin.json');
    if (existsSync(manifestPathDirect)) {
      manifestPath = manifestPathDirect;
    } else {
      const found = await findManifestRecursive(pluginDir);
      if (found) {
        manifestPath = found;
      }
    }

    if (!manifestPath) {
      throw new Error(`plugin.json not found in repository ${repoSpec}`);
    }

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    const manifestDir = resolve(manifestPath, '..');

    // Copy para plugins/
    const pluginDestDir = resolve(PLUGINS_DIR, manifest.slug);

    if (existsSync(pluginDestDir)) {
      await import('fs/promises').then(fs => fs.rm(pluginDestDir, { recursive: true }));
    }
    mkdirSync(pluginDestDir, { recursive: true });
    cpSync(manifestDir, pluginDestDir, { recursive: true });

    // Construir o plugin
    const { buildPlugin } = await import('./build-plugin');
    await buildPlugin(pluginDestDir);

    console.log(`✅ Plugin ${manifest.slug} installed via GitHub`);
  } finally {
    // Clean up the temporary directory
    try {
      await import('fs/promises').then(fs => fs.rm(tmpDir, { recursive: true }));
    } catch {
      // Ignore cleanup errors
    }
  }
}

async function findManifestRecursive(dir: string): Promise<string | null> {
  const entries = await import('fs/promises').then(fs => fs.readdir(dir, { withFileTypes: true }));
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      const result = await findManifestRecursive(fullPath);
      if (result) return result;
    } else if (entry.name === 'plugin.json') {
      return fullPath;
    }
  }
  return null;
}