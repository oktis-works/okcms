import { join, resolve } from 'path';
import { existsSync, mkdirSync, readFileSync, writeFileSync, cpSync } from 'fs';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '../../..');

const PLUGINS_DIR = resolve(ROOT, 'plugins');

export async function installPlugin(source: string, version?: string) {
  console.log(`📦 Installing plugin: ${source}${version ? `@${version}` : ''}`);

  try {
    // Detectar tipo de origem
    if (source.startsWith('./') || source.startsWith('/') || source.startsWith('../')) {
      // Caminho local - usar build-plugin existente
      const { buildPlugin } = await import('./build-plugin');
      await buildPlugin(source);
      console.log(`✅ Plugin ${source} instalado com sucesso`);
      return;
    }

    // Tentar npm install primeiro
    try {
      await installFromNpm(source, version);
      return;
    } catch {
      // Se falhar, tentar GitHub
    }

    // Tentar GitHub (formato: usuario/repo ou usuario/repo.git)
    if (source.includes('github.com') || (source.includes('/') && !source.startsWith('http'))) {
      await installFromGitHub(source, version);
      return;
    }

    throw new Error(`Não foi possível instalar o plugin "${source}". Fonte não reconhecida.`);
  } catch (error) {
    console.error(`❌ Falha ao instalar plugin ${source}:`, (error as Error).message);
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
      throw new Error(`Não foi possível instalar ${packageSpec} via npm ou bun`);
    }
  }

  // Após instalar, tentar encontrar o plugin.json
  const packageNamePart = packageName.split('/').pop();
  if (!packageNamePart) {
    throw new Error(`Não foi possível determinar o nome do pacote: ${packageName}`);
  }
  const pluginDir = resolve(ROOT, 'node_modules', packageNamePart);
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

    console.log(`✅ Plugin ${manifest.slug} instalado via npm`);
  } else {
    throw new Error(`plugin.json não encontrado no pacote ${packageName}`);
  }
}

async function installFromGitHub(repoSpec: string, version?: string) {
  let repoUrl: string;
  let ref = version || 'main';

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
    // Clonar repositório
    execSync(`git clone --depth 1 ${repoUrl} ${pluginDir}`, {
      stdio: 'pipe',
      timeout: 120000,
    });

    // Checkout da versão/branch se especificada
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
          throw new Error(`Não foi possível fazer checkout da versão ${version}`);
        }
      }
    }

    // Procurar plugin.json no diretório clonado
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
      throw new Error(`plugin.json não encontrado no repositório ${repoSpec}`);
    }

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    const manifestDir = resolve(manifestPath, '..');

    // Copiar para plugins/
    const pluginDestDir = resolve(PLUGINS_DIR, manifest.slug);

    if (existsSync(pluginDestDir)) {
      await import('fs/promises').then(fs => fs.rm(pluginDestDir, { recursive: true }));
    }
    mkdirSync(pluginDestDir, { recursive: true });
    cpSync(manifestDir, pluginDestDir, { recursive: true });

    // Construir o plugin
    const { buildPlugin } = await import('./build-plugin');
    await buildPlugin(pluginDestDir);

    console.log(`✅ Plugin ${manifest.slug} instalado via GitHub`);
  } finally {
    // Limpar diretório temporário
    try {
      await import('fs/promises').then(fs => fs.rm(tmpDir, { recursive: true }));
    } catch {
      // Ignorar erro de limpeza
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