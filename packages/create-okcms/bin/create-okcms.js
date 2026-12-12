#!/usr/bin/env node
// The CLI is bundled into dist/index.js by `bun run build`.
// Resolve a partir da raiz do pacote (o bunx extrai o conteúdo de
// `package/` do tarball para a raiz de node_modules/create-okcms/).
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = dirname(__dirname); // raiz do pacote create-okcms

const distPath = join(pkgRoot, 'dist/index.js');

if (!existsSync(distPath)) {
  // Fallback para empacotadores que mantêm o diretório package/
  const fallbackPath = join(pkgRoot, 'package/dist/index.js');
  if (existsSync(fallbackPath)) {
    await import(fallbackPath);
    process.exit(0);
  }
  console.error(`❌ Could not find CLI bundle at ${distPath}`);
  process.exit(1);
}

await import(distPath);
