# 📦 Versionamento Sincronizado — 2 Pacotes Sempre na Mesma Versão

> **Regra de Ouro:** Os 2 pacotes **sempre** compartilham a mesma versão. Projeto novo, começando em **v1.0.0**.

---

## 📦 Pacotes Sincronizados

| Pacote | Nome no Registry | Tipo | Versionamento |
|--------|------------------|------|---------------|
| Core | `@oktis-works/okcms` | Scoped | Sincronizado |
| CLI | `create-okcms` | Não-scoped | Sincronizado |

> **Plugin SDK** não é pacote separado: é um *subpath export* do core — `@oktis-works/okcms/plugin-sdk` (mesmo padrão de `admin-sdk` e `theme-sdk`), publicado junto com `@oktis-works/okcms`.

**Regra:** `v1.0.0` → `v1.0.1` → `v1.1.0` → `v2.0.0` — **todos juntos, sempre**.

---

## 🔧 Script de Sincronização (`scripts/sync-version.mjs`)

```javascript
#!/usr/bin/env node
// scripts/sync-version.mjs
// Uso: bun run sync-version [--write] [--bump=patch|minor|major]

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();
const PKG_ROOT = resolve(ROOT, 'packages');

const PACKAGES = [
  { name: '@oktis-works/okcms', path: 'packages/cms' },
  { name: 'create-okcms', path: 'packages/create-okcms' },
];

function readVersion(pkgPath) {
  const pkg = JSON.parse(readFileSync(resolve(pkgPath, 'package.json'), 'utf-8'));
  return pkg.version;
}

function writeVersion(pkgPath, version) {
  const pkgPathFull = resolve(pkgPath, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPathFull, 'utf-8'));
  pkg.version = version;
  writeFileSync(pkgPathFull, JSON.stringify(pkg, null, 2) + '\n');
}

function bumpVersion(version, type) {
  const [major, minor, patch] = version.split('.').map(Number);
  switch (type) {
    case 'major': return `${major + 1}.0.0`;
    case 'minor': return `${major}.${minor + 1}.0`;
    case 'patch': return `${major}.${minor}.${patch + 1}`;
    default: throw new Error(`Tipo inválido: ${type}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const bumpArg = args.find(a => a.startsWith('--bump='));
  const bumpType = bumpArg ? bumpArg.split('=')[1] : null;

  // 1. Lê versão atual do core (referência)
  const coreVersion = readVersion(resolve(PKG_ROOT, 'cms'));

  // 2. Verifica se todos estão sincronizados
  const outOfSync = [];
  for (const pkg of PACKAGES) {
    const v = readVersion(resolve(PKG_ROOT, pkg.path));
    if (v !== coreVersion) {
      outOfSync.push({ name: pkg.name, version: v, expected: coreVersion });
    }
  }

  if (outOfSync.length > 0) {
    console.error('❌ Versões dessincronizadas:');
    outOfSync.forEach(p => console.error(`  ${p.name}: ${p.version} (esperado ${p.expected})`));
    if (!write) {
      console.error('\nExecute com --write para sincronizar.');
      process.exit(1);
    }
  }

  // 3. Bump se solicitado
  let newVersion = coreVersion;
  if (bumpType) {
    newVersion = bumpVersion(coreVersion, bumpType);
    console.log(`🔼 Bump ${bumpType}: ${coreVersion} → ${newVersion}`);
  }

  // 4. Escreve nova versão em todos
  if (write) {
    for (const pkg of PACKAGES) {
      writeVersion(resolve(PKG_ROOT, pkg.path), newVersion);
      console.log(`✅ ${pkg.name} → ${newVersion}`);
    }
    // Atualiza root package.json também
    const rootPkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf-8'));
    rootPkg.version = newVersion;
    writeFileSync(resolve(ROOT, 'package.json'), JSON.stringify(rootPkg, null, 2) + '\n');
    console.log(`✅ root package.json → ${newVersion}`);
  } else {
    console.log(`\n📋 Versão atual: ${coreVersion}`);
    if (bumpType) console.log(`   Próxima (${bumpType}): ${newVersion}`);
    console.log(`\nUse --write para aplicar.`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
```

---

## 📦 `package.json` Raiz (Root)

```json
{
  "name": "okcms",
  "version": "1.0.0",
  "private": true,
  "workspaces": [
    "packages/*"
  ],
  "scripts": {
    "sync-version": "bun scripts/sync-version.mjs",
    "sync-version:patch": "bun scripts/sync-version.mjs --write --bump=patch",
    "sync-version:minor": "bun scripts/sync-version.mjs --write --bump=minor",
    "sync-version:major": "bun scripts/sync-version.mjs --write --bump=major",
    "version-packages": "bun run sync-version --write && bun run build",
    "publish": "bun run build && bun run sync-version --write && npm publish --workspaces"
  },
  "devDependencies": {
    "@changesets/cli": "^2.27.0"
  }
}
```

---

## 🔧 Como Usar

### Verificar Status
```bash
bun run sync-version
# Output:
# 📋 Versão atual: 1.0.0
#    Próxima (patch): 1.0.1
```

### Bump Patch (Bugfix)
```bash
bun run sync-version:patch
# ✅ @oktis-works/okcms → 1.0.1
# ✅ create-okcms → 1.0.1
# ✅ root package.json → 1.0.1
```

### Bump Minor (Nova Feature)
```bash
bun run sync-version:minor
# 1.0.1 → 1.1.0
```

### Bump Major (Breaking Change)
```bash
bun run sync-version:major
# 1.1.0 → 2.0.0
```

### Verificar Sem Escrever (Dry-run)
```bash
bun run sync-version
# Mostra versões atuais e próxima versão
```

---

## 🔄 Integração com Changesets (Opcional)

Para changelogs automáticos:

```bash
# Instala
bun add -D @changesets/cli

# Inicializa
bunx changeset init

# Cria changeset
bunx changeset add
# Seleciona pacotes: cms, create-okcms
# Tipo: patch | minor | major
# Mensagem: "fix: corrige bug no upload S3"

# Consome changesets e bumpa versões
bunx changeset version
# Atualiza CHANGELOG.md de cada pacote
# Atualiza package.json versions
```

---

## 📦 Publicação Sincronizada

### Workflow de Release (`.github/workflows/publish.yml`)

```yaml
name: Publish to npm

on:
  push:
    tags:
      - 'v*'  # Ex: v1.0.0, v1.0.1, v2.0.0

jobs:
  publish:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write  # Para npm provenance
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      
      - name: Setup npm
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          registry-url: https://registry.npmjs.org
      
      - name: Install
        run: bun install --frozen-lockfile
      
      - name: Build
        run: bun run build
      
      - name: Sync Versions
        run: bun run sync-version --write
      
      - name: Publish Core
        run: |
          cd packages/cms
          npm publish --access public --provenance
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
      
      - name: Publish CLI
        run: |
          cd packages/create-okcms
          npm publish --access public --provenance
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
      
      
      - name: Create GitHub Release
        uses: softprops/action-gh-release@v1
        with:
          generate_release_notes: true
```

---

## 🔐 Regras de Versionamento

| Tipo de Mudança | Bump | Exemplo |
|-----------------|------|---------|
| Bugfix, typo, docs, chore | **patch** | `1.0.0 → 1.0.1` |
| Nova feature, API compatível | **minor** | `1.0.1 → 1.1.0` |
| Breaking change | **major** | `1.1.0 → 2.0.0` |

### Regras de Ouro
1. **Sempre os 2 juntos** — nunca publique só um
2. **Sempre mesma versão** — `1.2.3` em todos
3. **Tag Git = Versão** — `git tag v1.2.3` dispara publish
4. **Changelog automático** — `@changesets/cli` ou manual
5. **Provenance** — `npm publish --provenance` (OIDC)

---

## 🔧 Scripts no package.json (Root)

```json
{
  "scripts": {
    "sync-version": "bun scripts/sync-version.mjs",
    "sync-version:patch": "bun run sync-version --write --bump=patch",
    "sync-version:minor": "bun run sync-version --write --bump=minor",
    "sync-version:major": "bun run sync-version --write --bump=major",
    "version-packages": "bun run sync-version --write && bun run build",
    "prepublishOnly": "bun run sync-version --write && bun run build",
    "publish": "bun run build && bun run sync-version --write && npm publish --workspaces"
  }
```

---

## 📋 Checklist de Release

- [ ] `bun run sync-version:patch|minor|major` (bump + sync)
- [ ] `bun run build` (compila tudo)
- [ ] `bun test` (todos testes passam)
- [ ] `bun run lint` (zero warnings)
- [ ] `git commit -am "chore(release): vX.Y.Z"`
- [ ] `git tag vX.Y.Z`
- [ ] `git push origin main --tags`
- [ ] GitHub Actions publica automaticamente
- [ ] Verifica no npm: `@oktis-works/okcms` (inclui `plugin-sdk`, `admin-sdk`, `theme-sdk`), `create-okcms`
- [ ] GitHub Release criado automaticamente

---

## 🔗 Referências no Proposal

| Documento | Seção |
|-----------|-------|
| `CLI.md` | Seção 9 (Integração com Core) |
| `IMPLEMENTATION_PLAN.md` | Fase 6 — Release |
| `FUNCIONALIDADES.md` | Seção 22 (Core Hooks) |
| `PLUGIN.md` | Seção 18 (Boas Práticas — inclui Versionamento) |