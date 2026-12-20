# Relatório de Auditoria e Unificação — OkCMS (v2.6.2)

**Repositório:** proposal-cms-dev (OkCMS)
**Branch:** `release/v2.6.2` (criada a partir de `main` atualizada via `git pull`)
**Status:** Implementado, commitado e pushed para o GitHub
**Último commit:** `b235626 fix: unify shared utils in core CMS; remove dead locale scripts and legacy theme JSON locales`

---

## Resumo do que foi feito

### Remoções (código morto / duplicado / legado)

| Item | Ação | Motivo |
|------|------|--------|
| `scripts/compare-locales.mjs` | Removido | Lê caminho inexistente; i18n é 100% banco de dados |
| `scripts/check-locale-keys.mjs` | Removido | Mesmo motivo acima; função `flatten()` duplicada some junto |
| `packages/cms/plugins/customer-auth/plugin.json` | Removido | Cópia duplicada; canonical fica em `packages/plugins/customer-auth/` (pacote interno, sem `package.json`, não publicável no npm) |
| `packages/cms/themes/blog/locales/en.json` | Removido | Legado JSON de translate; temas usam banco de dados |
| `packages/cms/themes/default/locales/en.json` | Removido | Mesmo motivo acima |
| `packages/cms/themes/ecommerce/locales/en.json` | Removido | Mesmo motivo acima |
| `packages/cms/src/scripts/templates/theme/locales/en.json` | Removido | Mesmo motivo acima |

### Unificação de utilitários (core CMS → theme-sdk)

| Item | Ação |
|------|------|
| `packages/cms/src/lib/utils.ts` (novo) | Centraliza `cn`, `formatDate`, `formatDateTime`, `formatRelativeTime`, `truncate`, `slugify`, `getInitials`, `debounce`, `generateId`, `formatNumber`, `formatCurrency`, `readingTime` no núcleo do CMS |
| `packages/cms/src/theme-sdk/index.ts` | Re-exporta `export * from '../lib/utils'` (não define mais localmente) |
| `packages/cms/src/index.ts` | Exporta `cn`, `formatDate`, `formatDateTime`, `formatNumber`, `formatCurrency` de `./lib/utils` diretamente |

### Regras do usuário respeitadas

- **theme-sdk não exporta para o CMS:** as exportações saem do core CMS (`src/lib/utils.ts`) e vão para o theme-sdk e `src/index.ts`. Nunca do admin.
- **Admin inalterado:** `packages/cms/admin/src/lib/utils.ts` mantém sua cópia local original (não foi tocado).
- **Temas inalterados:** `themes/blog`, `default`, `ecommerce` mantêm seus `lib/utils.ts` originais (são first source, individuais; não foram unificados nem gerados a partir de templates).
- **`tsconfig.json` dos 3 temas:** mantidos individuais (sem ação de unificação).
- **`customer-auth`:** mantido como pacote interno (sem `package.json` → não publicável no npm).
- **Themes usam banco de dados:** nenhum vestígio de JSON de translate permanece nos temas.

### Versionamento

- `sync-version --write --bump=patch`: todas as versões sincronizadas para **2.6.2**:
  - `packages/cms/package.json` → 2.6.2
  - `packages/cms/admin/package.json` → 2.6.2
  - `packages/create-okcms/package.json` → 2.6.2
  - `package.json` (root) → 2.6.2
- CHANGELOG.md atualizado com entrada [2.6.2]

### Verificações executadas (passaram)

- `packages/cms` typecheck: OK (`tsc --noEmit` + `tsc -p tsconfig.admin-sdk.json --noEmit`)
- `packages/cms` build: OK (`bun run build` completado com sucesso)

---

## O que NÃO foi feito (conforme decisão do usuário)

- Não unificado `tsconfig.json` dos 3 temas (ficam individuais)
- Não removido `App.tsx`/`Archive.tsx` dos temas (são first source)
- Não gerado temas a partir de templates do `create-okcms`
- Não integrado `compare-locales.mjs`/`check-locale-keys.mjs` ao banco (removidos como código morto)
- Não mantido JSON de translate nos temas (banco é a fonte completa)
- Não modificado o admin (mantém seus próprios utils locais)

---

## Git

- Branch: `release/v2.6.2` (push efetuado para `origin/release/v2.6.2`)
- PR pode ser aberto em: https://github.com/oktis-works/okcms/pull/new/release/v2.6.2

---

## Próximo passo sugerido

Abrir Pull Request de `release/v2.6.2` para `main` e fazer merge via PR (conforme a regra do repositório: nunca push direto para `main`).
