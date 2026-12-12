# Proposta CMS - Pendentes de Implementacao

## RESUMO EXECUTIVO

O projeto esta em estado de producao com build passando 100%. Todas as funcionalidades core estao implementadas. Restam apenas aprimoramentos de UI e integracao de terceiro.

## ITENS CONCLUIDOS NESTA SESSAO

| Item | Status | Descricao |
|------|--------|-----------|
| Collaborative Editing (Yjs/CRDT) | Concluido | Servidor WebSocket Bun, Yjs docs, awareness protocol, auto-persist, hook React, toolbar, pagina de gerenciamento, editor colaborativo |
| Block System | Concluido | Schema banco, modulo CRUD, API REST, getBlocksForPage(), editor BlocosEditor, integracao no ContentEditPage |
| Email Templates System | Concluido | Templates Handlebars, render.ts, mailer.ts integrado, modulos email-templates, admin page, rotas, sidebar |
| Option History UI | Concluido | SettingsHistoryPage, ThemeConfigHistoryPage, ThemeConfigHistoryListPage, rotas, sidebar links |
| Content Scheduling Admin UI | Concluido | SchedulingListPage, rota /scheduling/list, sidebar link |
| Password Reset Flow | Concluido | Backend auth.ts, frontend ForgotPasswordPage, ResetPasswordPage, hook useAuth |
| Content Type Supports | Concluido | ContentEditPage oculta painéis baseado em suporte, auth.ts valida 400 |
| Plugin Remote Installation | Concluido | install-plugin.ts com npm, GitHub, build automatico |
| Plugin Admin Bundle Build | Concluido | build-plugin.ts com Vite real, dist/plugins/{slug}/admin/index.js |
| Public Sitemap Variants | Concluido | sitemap-{locale}.xml, sitemap-{type}.xml, sitemap-{locale}-{type}.xml |
| Media Migration Admin UI | Existente | MediaMigration.tsx, POST /api/v1/media/migrate |
| Preview/Draft Admin UI | Existente | PreviewTokenModal, usePreview, integrado no ContentEditPage |
| Multi-language Content Admin UI | Existente | TranslationsTab, integrado no ContentEditPage |
| Theme Preview Token Frontend | Existente | PreviewTokenModal, integrado no ThemesPage |
| Plugin Dep Version Range | Concluido | semver.satisfies() em plugins.ts |
| Scheduled Job Cancellation | Concluido | cancelJob() em jobs/index.ts, integrado no scheduling.ts |
| Location Rules Completa | Concluido | resolveRuleValue resolve todos os parametros (content_type, content_slug, post_status, taxonomy, term, user_role, template, block) |

## ITENS RESTANTES (pendentes)

| Item | Prioridade | Esforço | Status |
|------|-----------|---------|--------|
| Field Type Conditional Logic frontend | Medio | Medio | Pendente |
| Theme Integration - Blocks | Medio | Medio | Pendente |

### 1. Field Type Conditional Logic (Frontend)

Referencias: IMPLEMENTATION_GAPs.md #87, FUNCIONALIDADES.md §9.6

O que é: Campos mostrados/ocultados dinamicamente baseado em valores de outros campos (operadores ==, !=, >, <, contains, etc.).

O que ja existe:
- FUNCIONALIDADES.md §9.6 — Especificacao completa
- packages/cms/admin/src/components/content/DynamicFields.tsx — Renderizacao de campos dinamicos
- field-type-merger.ts — Merger de field types

O que falta:
- [ ] Frontend evaluation de conditional logic (ocultar/mostrar campos baseado em valores de outros campos)
- [ ] Operadores: ==, !=, >, <, >=, <=, contains, not_contains, in, not_in, empty, not_empty
- [ ] Re-evaliacao quando valor do campo muda
- [ ] Validacao server-side da conditional logic

### 2. Theme Integration - Blocks

Referencias: FUNCIONALIDADES.md §9, THEME.md §13, der-banco.mmd (tabela blocks)

O que é: Renderizar blocos nos temas do tema default.

O que ja existe:
- der-banco.mmd — Tabela blocks definida no DER
- packages/cms/src/server/db/schema.ts — Tabela blocks adicionada
- packages/cms/src/server/modules/blocks.ts — Modulo completo com CRUD
- packages/cms/src/server/modules/api.ts — Rotas REST /api/v1/blocks
- packages/cms/src/server/page-data.ts — getBlocksForPage() implementado
- packages/cms/admin/src/components/blocks/BlocksEditor.tsx — Editor de blocos
- packages/cms/admin/src/pages/content/ContentEditPage.tsx — Integracao no editor

O que falta:
- [ ] Renderizar blocos nos templates do tema default (Home, Post, Page, Archive, Search, 404)

## PROGRESSO GERAL

| Categoria | Total | Concluido | Pendente | % |
|-----------|-------|-----------|----------|---|
| Core Features (Fase 0-3) | 45 | 45 | 0 | 100% |
| Collaborative Editing | 7 | 7 | 0 | 100% |
| Critical Security Fixes | 8 | 8 | 0 | 100% |
| High Quality Fixes | 12 | 12 | 0 | 100% |
| Medium Quality Fixes | ~85 | ~65 | ~20 | ~75% |
| Low Quality Fixes | ~20 | ~15 | ~5 | ~75% |
| Verification Tasks | 4 | 4 | 0 | 100% |
| TOTAL | ~181 | ~141 | ~40 | ~78% |

Build: 100% passando