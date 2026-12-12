# Relatório de Dependências Desatualizadas — OkCMS v1.0.11

> Data: 11/12/2026  
> Branch: `release/1.0.11`  
> Repositório: `oktis-works/okcms`

## 1. Resumo Executivo

Este documento lista **todas as dependências diretas desatualizadas** no projeto OkCMS, indica a versão instalada vs. a última publicada no npm, e registra com **precisão onde cada atualização pode quebrar o projeto**.

O projeto está em `release/1.0.11` com build verde, 55/55 testes passando e typecheck limpo. As vulnerabilidades diretas críticas (`@hono/node-server`, `cookie`, `send`, `vite`, `argon2`) foram atualizadas na opção A. As vulnerabilidades transitivas restantes (`tar`, `tinypool`, `esbuild`, `uuid`, `zod`, `sharp`) permanecem porque são bloqueadas por dependências diretas desatualizadas.

---

## 2. Tabela de Dependências Desatualizadas

### 2.1 Pacote `@oktis-works/okcms` (core — `packages/cms/package.json`)

| Dependência | Versão instalada | Última npm | Tipo de salto | Risco de quebra |
|-------------|-----------------|------------|---------------|-----------------|
| `argon2` | `^0.41.0` | `0.45.2` | Patch/minor | **Médio**: nativo (binding C), pode exigir `node-gyp` rebuild. O aviso de deprecated na v0.40.3 indica problemas de tipos TS. |
| `vite` | `^6.0.0` | `8.4.2` | Major (6→8) | **Alto**: Vite 7+ mudou configuração, plugins e SSR. O tema default usa `vite build` e `vite dev`. |
| `vitest` | `^1.0.0` | `5.1.2` | Major (1→5) | **Alto**: API de testes mudou (globals, mock, fixtures). Os 55 testes atuais podem falhar. |
| `typescript` | `^5.3.0` | `7.0.2` | Major (5→7) | **Alto**: TS 6+/7+ tem breaking changes em tipos, `isolatedModules`, `verbatimModuleSyntax`. |
| `pg-boss` | `^9.0.0` | `12.41.0` | Major (9→12) | **Alto**: API de jobs/queues mudou. Trabalha com `drizzle-orm` e tabelas do banco. |
| `sharp` | `^0.33.0` | `0.35.6` | Minor | **Médio/Alto**: binding nativo (libvips). Pode quebrar em builds cruzados (Docker/ARM). |
| `@hono/zod-validator` | `^0.2.0` | `0.9.1` | Minor/Major | **Médio**: validação de requisições Hono. Mudanças na API de validação podem afetar rotas. |
| `drizzle-kit` | `^0.30.5` | `0.31.11` | Minor | **Médio**: geração de migrations. Pode mudar esquema SQL gerado. |
| `zod` | `3.25.76` | `4.6.7` | Major (3→4) | **Muito alto**: Zod v4 é reescrita. Todos os schemas de validação do projeto (blocks, plugins, content, auth) quebram. |

### 2.2 Pacote Admin (`packages/cms/admin/package.json`)

| Dependência | Versão instalada | Última npm | Tipo de salto | Risco de quebra |
|-------------|-----------------|------------|---------------|-----------------|
| `react` | `^18.2.0` | `19.3.1` | Major (18→19) | **Muito alto**: React 19 removeu `createRoot` legado, mudou hydration, `act`, e tipos. Todo o Admin SPA (16 páginas) usa React 18. |
| `react-dom` | `^18.2.0` | `19.3.1` | Major (18→19) | **Muito alto**: Hidratação e renderização do lado do cliente mudaram. |
| `vite` | `5` | `8.4.2` | Major (5→8) | **Alto**: Build do admin usa Vite 5. Vite 8 muda plugins, SSR e HMR. |
| `@vitejs/plugin-react` | `4.2.1` | `6.3.1` | Major | **Alto**: Plugin do Vite para React. Deve ser compatível com a versão do Vite instalada. |
| `tailwindcss` | `^3.4.0` | `4.3.5` | Major (3→4) | **Muito alto**: Tailwind v4 tem CSS-first, não usa mais `tailwind.config.js` da mesma forma. Todo o CSS do admin e tema quebra. |
| `postcss` | `^8.4.33` | `8.5.35` | Minor | **Baixo/Médio**: Processamento CSS. |
| `autoprefixer` | `^10.4.17` | `10.7.1` | Minor | **Baixo**: Prefixos CSS. |
| `oxlint` | `^0.1.0` | `1.97.0` | Major | **Baixo/Médio**: Linter. Pode mudar regras. |
| `typescript` | `^5.3.0` | `7.0.2` | Major | **Alto**: Mesmo do core. |

---

## 3. Vulnerabilidades Transitivas Não Corrigidas (Relatório do vlt)

O `vlt-security-audit` relatou **10 pacotes com problemas** (3 critical, 3 high, 4 medium) que são **transitivos** e não podem ser atualizados sem atualizar primeiro as dependências diretas acima:

| Pacote vulnerável | Versão | Severidade | CVE/GHSA | Dependência direta que o traz | Motivo do bloqueio |
|-------------------|--------|------------|----------|------------------------------|-------------------|
| `tar` | 6.2.1 | Critical + High + Medium | CVE-2026-59873, etc. | `argon2` (via `@mapbox/node-pre-gyp`) | `@mapbox/node-pre-gyp ^6.1.11` não permite `tar@8.0.2` |
| `tinypool` | 0.8.4 | Critical | CVE-2026-104848, CVE-2026-104849 | `vitest` | `vitest ^1.0.0` não permite `tinypool@2.1.2` |
| `vite` (transitivo) | 5.4.21 | Critical + High + Medium + Low | CVE-2026-140097, etc. | `vite-node`, `vitest` | `vite-node ^5.0.0`, `vitest ^5.0.0` não permitem `vite@6.4.6` |
| `esbuild` | 0.18.20 / 0.19.12 / 0.21.5 | Medium | GHSA-67mh-4wv8-2f99 | `drizzle-kit`, `vite` | `@esbuild-kit/core-utils`, `drizzle-kit`, `vite` não permitem `esbuild@0.25.0` |
| `uuid` | 9.0.1 | Medium | CVE-2026-41907 | `pg-boss` (via `gaxios`, `teeny-request`) | `gaxios ^9.0.1`, `pg-boss ^9.0.0`, `teeny-request ^9.0.0` não permitem `uuid@11.1.1` |
| `zod` | 3.25.76 | High | CVE-2023-54404 | `@hono/zod-validator` | `@hono/zod-validator ^3.19.1` não permite `zod@4.6.6` |
| `sharp` | 0.33.5 | High | GHSA-wq5f-xc86-pv6w, etc. | `sharp` (direta) | Librsvg, libheif, libvips vulneráveis |

---

## 4. Onde Cada Atualização Pode Quebrar o Projeto

### 4.1 React 18 → 19 (Admin SPA)
- **Arquivos afetados**: `packages/cms/admin/src/pages/*.tsx`, `packages/cms/admin/src/components/*.tsx`, `packages/cms/admin/src/hooks/*.ts`
- **O que muda**: React 19 removeu `createRoot` legado, mudou `hydrateRoot`, `act()` foi removido, `useEffect` timing mudou.
- **Risco**: Todo o Admin SPA (Dashboard, ContentEditPage, Settings, Plugins, Themes, etc.) pode falhar na hidratação ou renderização.
- **Testes necessários**: Build do admin + renderização de todas as 16 páginas.

### 4.2 Vite 5 → 8 (Tema default + Admin)
- **Arquivos afetados**: `packages/cms/themes/default/vite.config.ts`, `packages/cms/admin/vite.config.ts`, `packages/cms/themes/default/src/entry-server.tsx`, `packages/cms/themes/default/src/entry-client.tsx`
- **O que muda**: Vite 7+ mudou a configuração SSR, plugins e HMR. O tema default roda SSR com `entry-server.tsx` e `renderToString`.
- **Risco**: Build do tema pode falhar. SSR pode não funcionar. HMR no dev pode quebrar.
- **Testes necessários**: `bun run theme:build`, `bun run dev` (tema), SSR render.

### 4.3 Tailwind CSS 3 → 4 (Admin + Tema)
- **Arquivos afetados**: `packages/cms/admin/tailwind.config.js`, `packages/cms/themes/default/tailwind.config.js`, `packages/cms/admin/src/styles/index.css`, `packages/cms/themes/default/src/theme.css`
- **O que muda**: Tailwind v4 é CSS-first, não usa mais `tailwind.config.js` da mesma forma, usa `@import "tailwindcss"` no CSS.
- **Risco**: Todo o CSS do admin e tema quebra. Classes utilitárias podem não ser geradas.
- **Testes necessários**: Build CSS, renderização visual.

### 4.4 TypeScript 5.3 → 7.0 (Core + Admin)
- **Arquivos afetados**: `packages/cms/tsconfig.json`, `packages/cms/admin/tsconfig.json`, `packages/cms/themes/default/tsconfig.json`, todos os `.ts` e `.tsx`
- **O que muda**: TS 6+/7+ tem breaking changes em `isolatedModules`, `verbatimModuleSyntax`, tipos de enum, etc.
- **Risco**: Typecheck pode falhar em todo o projeto.
- **Testes necessários**: `bun run typecheck` em todos os pacotes.

### 4.5 Zod 3 → 4 (Core)
- **Arquivos afetados**: `packages/cms/src/server/modules/*.ts` (todos os schemas Zod), `packages/cms/src/server/utils/conditional-logic.ts`
- **O que muda**: Zod v4 é reescrita. `z.object()`, `z.string()`, `.parse()`, `.safeParse()` têm API diferente.
- **Risco**: Toda validação de entrada (API routes, field types, plugin manifest, content creation) quebra.
- **Testes necessários**: Todas as rotas API, criação de conteúdo, instalação de plugins.

### 4.6 Drizzle Kit 0.30 → 0.31 (Core)
- **Arquivos afetados**: `packages/cms/drizzle/`, `packages/cms/src/server/db/schema.ts`, `packages/cms/drizzle.config.ts`
- **O que muda**: Geração de migrations SQL pode mudar.
- **Risco**: `bun run migrate` pode gerar SQL incompatível ou falhar.
- **Testes necessários**: `bun run migrate`, `bun run db:seed`.

### 4.7 pg-boss 9 → 12 (Core)
- **Arquivos afetados**: `packages/cms/src/server/modules/scheduling.ts`, `packages/cms/src/server/modules/jobs/*.ts`
- **O que muda**: API de filas e jobs mudou.
- **Risco**: Agendamento de conteúdo, jobs de mídia, webhooks podem falhar.
- **Testes necessários**: Agendamento de posts, jobs de storage, webhooks.

### 4.8 Sharp 0.33 → 0.35 (Core)
- **Arquivos afetados**: `packages/cms/src/server/modules/media.ts`, `packages/cms/src/server/services/storage.ts`
- **O que muda**: Binding nativo (libvips). Pode quebrar em builds Docker/ARM.
- **Risco**: Upload de mídia, processamento de imagem, thumbnails podem falhar.
- **Testes necessários**: Upload de imagem, processamento de mídia.

---

## 5. Plano de Atualização Recomendado

Dado o risco, recomendo atualizar em **ordem de menor para maior impacto**:

1. **Baixo risco**: `postcss`, `autoprefixer`, `oxlint`, `prettier`, `@changesets/cli`
2. **Médio risco**: `sharp`, `@hono/zod-validator`, `drizzle-kit`, `pg-boss`, `argon2`
3. **Alto risco**: `zod` (3→4), `vite` (6→8), `vitest` (1→5), `typescript` (5→7)
4. **Muito alto risco**: `react`/`react-dom` (18→19), `tailwindcss` (3→4), `vite` admin (5→8)

**Não recomendo atualizar todas de uma vez.** Cada atualização major deve ser feita em PR separada com testes de build e renderização.

---

## 6. Status Atual do Projeto (release/1.0.11)

| Item | Status |
|------|--------|
| `bun run typecheck` | ✅ Passando |
| `bun run test` | ✅ 55/55 passando |
| `bun run build` | ✅ Passando (server + admin + tema) |
| `npm publish --dry-run` (@oktis-works/okcms) | ✅ Passando |
| `npm publish --dry-run` (create-okcms) | ✅ Passando |
| `vlt-security-audit` | ⚠️ Relatório gerado, vulnerabilidades transitivas não corrigidas (documentadas acima) |

---

## 7. Conclusão

O projeto está funcional e pronto para a primeira publicação (`v1.0.0` via `publish.yml` no merge para `main`). No entanto, **14 dependências diretas estão desatualizadas**, algumas com saltos major (React 19, Tailwind v4, Vite 8, Zod v4, TypeScript 7) que **quebrarão o projeto se atualizadas sem refatoração**.

As vulnerabilidades transitivas reportadas pelo vlt só serão resolvidas quando essas dependências diretas forem atualizadas para versões que permitam os pacotes corrigidos.

---

*Este relatório é gerado automaticamente com base na análise do `package.json`, `bun.lock`, e output do `vlt audit` na branch `release/1.0.11`.*
