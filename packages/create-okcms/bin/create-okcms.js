#!/usr/bin/env node
// The CLI is bundled into dist/index.js by `bun run build`.
// Resolve a partir da raiz do pacote para funcionar tanto no layout
// padrão do npm (dist/ na raiz) quanto no layout com subpasta package/.
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = dirname(__dirname); // raiz do pacote create-okcms

let dist;
try {
  dist = await import(join(pkgRoot, 'dist/index.js'));
} catch {
  dist = await import(join(pkgRoot, 'package/dist/index.js'));
}
