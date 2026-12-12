#!/usr/bin/env node
// The CLI is bundled into dist/index.js by `bun run build`.
// Tenta ../dist/index.js (layout npm padrão); cai para ./package/dist/index.js
// quando o empacotador mantém o diretório package/ dentro de node_modules.
let dist;
try {
  dist = await import('../dist/index.js');
} catch {
  dist = await import('./package/dist/index.js');
}
