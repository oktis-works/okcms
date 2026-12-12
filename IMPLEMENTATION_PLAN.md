# 📋 Plano de Implementação Completo — OkCMS

> **Referência rápida:** Este plano referencia os documentos existentes. Não duplica conteúdo — use os links para detalhes técnicos.

---

## 📚 Referências Rápidas

| Documento | Conteúdo Principal |
|-----------|-------------------|
| [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md) | Spec completa (26 seções) |
| [`VERSIONING.md`](./VERSIONING.md) | Estratégia de versionamento dos pacotes |
| [`THEME.md`](./THEME.md) | Guia desenvolvimento de temas |
| [`PLUGIN.md`](./PLUGIN.md) | Guia desenvolvimento de plugins |
| [`CLI.md`](./CLI.md) | `create-okcms` scaffolding |
| [`diagramas/arquitetura.mmd`](./diagramas/arquitetura.mmd) | Arquitetura geral + SSR + Jobs + Storage |
| [`diagramas/autenticacao.mmd`](./diagramas/autenticacao.mmd) | Fluxo auth + logging |
| [`diagramas/comunicacao-backend-frontend.mmd`](./diagramas/comunicacao-backend-frontend.mmd) | Comunicação API + SEORoutes |
| [`diagramas/der-banco.mmd`](./diagramas/der-banco.mmd) | DER completo (tabelas, relacionamentos) |
| [`diagramas/sitemap-robots.mmd`](./diagramas/sitemap-robots.mmd) | Fluxo sitemap/robots |
| [`diagramas/i18n.mmd`](./diagramas/i18n.mmd) | Fluxo i18n 14 locales + RTL |
| [`diagramas/field-types.mmd`](./diagramas/field-types.mmd) | Field Types + Location Rules |
| [`diagramas/tema.mmd`](./diagramas/tema.mmd) | SSR Dual-Mode Dev/Prod |
| [`diagramas/conteudo.mmd`](./diagramas/conteudo.mmd) | Fluxo de conteúdo (CRUD + publish) |
| [`diagramas/midia.mmd`](./diagramas/midia.mmd) | Upload + storage drivers |
| [`diagramas/plugin.mmd`](./diagramas/plugin.mmd) | Sistema de plugins |
| [`diagramas/configuracoes.mmd`](./diagramas/configuracoes.mmd) | Configurações (options) |
| [`diagramas/comentarios.mmd`](./diagramas/comentarios.mmd) | Fluxo de comentários |
| [`diagramas/webhooks.mmd`](./diagramas/webhooks.mmd) | Webhooks + retries |
| [`diagramas/api-keys.mmd`](./diagramas/api-keys.mmd) | API keys para clientes externos |
| [`diagramas/dashboard.mmd`](./diagramas/dashboard.mmd) | Dashboard + widgets |

---

## 🎯 Visão Geral das Fases

| Fase | Foco | Duração Estimada | Entregável Principal |
|------|------|------------------|----------------------|
| **Fase 0** | Setup & Foundation | 1 semana | Monorepo, tooling, CI/CD |
| **Fase 1** | Core CMS (Auth, Content, Media, Users) | 3-4 semanas | CMS funcional básico |
| **Fase 2** | Admin SPA + Field Types + Admin SDK | 3 semanas | Admin funcional + Field Types |
| **Fase 3** | SSR + Temas + i18n | 4 semanas | Site público + 14 locales + RTL |
| **Fase 4** | Core Hooks Avançados | 6-7 semanas | Revisions, Scheduling, Preview, i18n Content, Collab |
| **Fase 5** | Plugins + Storage Drivers + SEO | 3 semanas | Plugin system, S3/R2, Sitemap/Robots |
| **Fase 6** | Polish, Tests, Docs, Release | 2-3 semanas | v1.0.0 ready |

**Total estimado: 22-25 semanas (~5-6 meses)**

---

## 📋 FASE 0 — Setup & Foundation (1 semana)

### Objetivo
Monorepo funcional, tooling, CI/CD, banco rodando.

### Checklist

- [ ] **Monorepo Structure**
  - [ ] `bun` + `turbo` (ou `bun workspaces`)
  - [ ] `packages/cms` (core — inclui `admin-sdk`, `theme-sdk` e `plugin-sdk` como subpath exports)
  - [ ] `packages/create-okcms` (CLI)

- [ ] **Tooling**
  - [ ] TypeScript strict mode
  - [ ] ESLint (oxlint) + Prettier
  - [ ] Vitest + Playwright
  - [ ] Husky + lint-staged

- [ ] **Database**
  - [ ] PostgreSQL 16 + pg-boss
  - [ ] Drizzle ORM + migrations
  - [ ] Seed básico (admin user, content types default)

- [ ] **CI/CD**
  - [ ] GitHub Actions: lint, typecheck, test, build
  - [ ] Docker multi-stage (dev/prod)
  - [ ] Deploy preview (Vercel/Netlify ou self-hosted)

- [ ] **Documentação**
  - [ ] `README.md` com quickstart
  - [ ] `CONTRIBUTING.md`

### Entregável
`bun run dev` sobe API + Admin + Vite dev servers. `bun run test` passa.

### Referências
- [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md) — Seções 1-3 (Auth, Users, Content)
- [`diagramas/arquitetura.mmd`](./diagramas/arquitetura.mmd) — Arquitetura geral
- [`diagramas/autenticacao.mmd`](./diagramas/autenticacao.mmd) — Auth flow

---

## 🏗️ FASE 1 — Core CMS (3-4 semanas)

### Objetivo
CMS funcional: Auth, Content, Media, Users, Taxonomy, Menus, Settings.

### Sprint 1.1 — Auth & Users (1 semana)
- [ ] **Auth System**
  - [ ] `argon2` + `bcryptjs` fallback (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#1-autenticação-e-sessão))
  - [ ] JWT (jose) — access 15min + refresh 7d
  - [ ] Cookies HttpOnly + CSRF (`csrf` lib)
  - [ ] Rate limit login (IP + email)
  - [ ] Refresh proativo (5min) + cross-tab lock
  - [ ] Middleware `authMiddleware` + `authGuard`
  - [ ] Referência: [`diagramas/autenticacao.mmd`](./diagramas/autenticacao.mmd)

- [ ] **Users & Roles**
  - [ ] CRUD users + roles + permissions
  - [ ] `argon2` hash + `last_login_at`
  - [ ] Permissions granulares (matrix)

### Sprint 1.2 — Content Core (1.5 semanas)
- [ ] **Content Types** (CRUD + schema JSON)
- [ ] **Content CRUD** (create, read, update, delete, publish, unpublish, trash)
- [ ] **Status**: DRAFT, PUBLISHED, TRASHED
- [ ] **SEO fields** (title, description, og:image, slug)
- [ ] **Field Type Groups** + Location Rules (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#9-field-types-field-types--field-type-groups))
- [ ] **Revisions** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#221-revisions--versioning-histórico-de-conteúdo))
- [ ] **Field Types** (ver [`diagramas/field-types.mmd`](./diagramas/field-types.mmd))

### Sprint 1.3 — Media, Taxonomy, Menus, Users (1 semana)
- [ ] **Media**: Upload, list, replace, delete, metadata (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#4-mídia))
- [ ] **Taxonomy**: Categorias, tags, termos hierárquicos
- [ ] **Menus**: CRUD + items + locations
- [ ] **Users/Roles**: CRUD + permissões granulares
- [ ] **Settings** (Options table JSONB)

### Entregável Fase 1
`bun run dev` → API completa + Admin básico funcional.

### Referências
- [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md) — Seções 1-8
- [`diagramas/arquitetura.mmd`](./diagramas/arquitetura.mmd) — Arquitetura core
- [`diagramas/conteudo.mmd`](./diagramas/conteudo.mmd) — Content flow
- [`diagramas/field-types.mmd`](./diagramas/field-types.mmd) — Field Types flow

---

## 🎨 FASE 2 — Admin SPA + Field Types + Admin SDK (3 semanas)

### Objetivo
Admin SPA completo + Field Types system + Admin SDK.

### Sprint 2.1 — Admin SPA Foundation (1.5 semanas)
- [ ] **Admin SPA** (React 18 + Vite + React Router)
  - [ ] Layout: Header, Sidebar, Footer
  - [ ] Auth pages: Login, Logout, Password Reset
  - [ ] Dashboard: widgets (At a Glance, Quick Draft, Activity)
  - [ ] Sidebar navigation + breadcrumbs
  - [ ] Dark mode + RTL support
  - [ ] Ver [`THEME.md`](./THEME.md) — Seções 1-8
  - [ ] Ver [`diagramas/arquitetura.mmd`](./diagramas/arquitetura.mmd) — Admin Layer

- [ ] **Admin SDK** (`@oktis-works/okcms/admin-sdk`)
  - `useApiClient`, `useCurrentUser`, `useSettings`, `useToast`, `useModal`, `useConfirm`
  - `registerAdminComponents()`

### Sprint 2.2 — Content Editor + Field Types (1.5 semanas)
- [ ] **Editor de Conteúdo**
  - [ ] Rich text (TipTap/Slate)
  - [ ] Flexible Content / Repeater / Groups
  - [ ] Media picker + Media library
  - [ ] SEO panel + Preview button
  - [ ] Field Type Groups rendering (ver [`diagramas/field-types.mmd`](./diagramas/field-types.mmd))

- [ ] **Field Types Core** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#93-tipos-de-campo-suportados-field-types))
  - [ ] Core: text, textarea, number, email, url, select, radio, checkbox, date, color, rich_text, image, gallery, file, relationship, post_object, taxonomy_term, group, repeater, flexible_content
  - [ ] JSON Schema validation (Zod)
  - [ ] Conditional Logic
  - [ ] Custom Field Types via plugins (entregue na Fase 5 — ver [`PLUGIN.md`](./PLUGIN.md#9-field-types-customizados))

### Entregável Fase 2
Admin SPA completo + Field Types funcionais + Admin SDK operacional.
(Sistema completo de plugins é entregue na Fase 5.)

### Referências
- [`THEME.md`](./THEME.md) — Admin UI components
- [`diagramas/field-types.mmd`](./diagramas/field-types.mmd) — Field Types flow

---

## 🌐 FASE 3 — SSR + Temas + i18n (4 semanas)

### Objetivo
Site público com SSR, temas React, 14 locales + RTL.

### Sprint 3.1 — SSR Dual-Mode + Temas (2 semanas)
- [ ] **SSR Dual-Mode** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#11-temas))
  - [ ] Dev: `okcms dev` → Vite dev servers (Admin :3001, Theme SSR :3002) + Hono proxy
  - [ ] Prod: `vite build` → `dist/themes/{theme}/` → Hono static + import dinâmico
  - [ ] Runtime unificado `renderTheme()` (dev/prod mesmo código)
  - Ver [`diagramas/tema.mmd`](./diagramas/tema.mmd) — SSR Dual-Mode

- [ ] **Tema Base** (React + Vite + Shadcn UI + Tailwind)
  - [ ] `entry-server.tsx` + `entry-client.tsx` + `App.tsx`
  - [ ] 6 templates: `home`, `single`, `page`, `archive`, `404`, `search`
  - [ ] `theme.css` (Tailwind + CSS variables + RTL)
  - [ ] `theme.json` manifesto
  - Ver [`THEME.md`](./THEME.md) — Guia completo

### Sprint 3.2 — i18n 14 Locales + RTL (1.5 semanas)
- [ ] **14 Locales** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#10-internacionalização-i18n--14-locales-com-suporte-rtlltr))
  - `pt-BR`, `en`, `es-ES`, `fr-FR`, `de-DE`, `it-IT`, `pt-PT`, `ru-RU`, `zh-CN`, `ja-JP`, `ko-KR`, `ar-SA`, `he-IL`, `fa-IR`
  - **3 RTL**: `ar-SA`, `he-IL`, `fa-IR`

- [ ] **Sistema i18n** (ver [`diagramas/i18n.mmd`](./diagramas/i18n.mmd))
  - `runtimeApiUrl()`, `runtimeWebUrl()`
  - `loadLocale()`, `useTranslation()`, `useI18n()`
  - CSS Logical Properties (margin-inline-start, etc.)
  - `Intl.DateTimeFormat`, `Intl.NumberFormat`, `Intl.PluralRules`

### Sprint 3.3 — Tema Admin + Build (0.5 semana)
- [ ] **Tema Admin** (Settings, Preview, Export/Import)
- [ ] Build `okcms theme:build` + `okcms theme:dev`

### Entregável Fase 3
Site público com SSR + 14 locales + RTL + Admin temático.
(Conteúdo multi-idioma, Preview/Draft e Core Hooks são entregues na Fase 4.)

### Referências
- [`THEME.md`](./THEME.md) — Guia completo temas
- [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md) — Seções 10, 11
- [`diagramas/tema.mmd`](./diagramas/tema.mmd) — SSR Dual-Mode
- [`diagramas/i18n.mmd`](./diagramas/i18n.mmd) — i18n flow

---

## ⚙️ FASE 4 — Core Hooks Avançados (6-7 semanas)

### Objetivo
Funcionalidades editoriais avançadas: Revisions, Scheduling, Preview, i18n Content, Collab.

### Sprint 4.1 — Revisions / Versioning (1.5 semanas)
- [ ] Schema `content_revisions` + migration (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#221-revisions--versioning-histórico-de-conteúdo))
- [ ] Hook `content.afterUpdate` → auto-revision
- [ ] Hook `content.afterPublish` → revision + event
- [ ] Auto-save (debounce 2s) → revision `auto-save`
- [ ] Diff visual + Restore + Retenção (100/content)

### Sprint 4.2 — Scheduled Publishing/Unpublishing (1.5 semanas)
- [ ] **UI Sem Cron** — Date/Time pickers + Range + Recorrência opcional (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#222-scheduled-publishing--unpublishing-agendamento-visual))
- [ ] Job Scheduler (pg-boss) — `content.publish` / `content.unpublish`
- [ ] UI Cancelamento + Lista agendamentos

### Sprint 4.3 — Preview/Draft Mode + Multi-lang Content (1.5 semanas)
- [ ] **Preview/Draft** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#223-preview--draft-mode-modo-visualização))
  - Preview token (30 min, uso único/multi-use)
  - Draft mode frontend (`/preview/:token` + `?preview=<token>` + header `X-Preview-Token`, classe `preview-mode`)
  - Permissões autor/editor
  - Frontend: `useDraftMode()` hook

- [ ] **Multi-language Content** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#224-multi-language-content-conteúdo-multi-idioma))
  - Schema: `locale` + `translation_of` (self-ref FK)
  - Admin "Traduções" tab + seletor de idioma
  - `hreflang` automático + URL `/locale/path`
  - URL locale detection no tema

### Sprint 4.4 — Collaborative Editing (2 semanas)
- [ ] WebSocket + Yjs (CRDT) (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#225-collaborative-editing-edição-colaborativa-em-tempo-real))
- [ ] WebSocket server + Yjs + `y-websocket` + `y-prosemirror`
- [ ] Awareness: cursors, seleções, presença
- [ ] Admin "Colaboração" tab
- [ ] Frontend: `y-prosemirror` + `y-websocket` + awareness

### Entregável Fase 4
CMS com Revisions, Scheduling, Preview/Draft, Multi-lang, Collab.

### Referências
- [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md) — Seção 22 (22.1 a 22.6)
- [`diagramas/conteudo.mmd`](./diagramas/conteudo.mmd) — Content flow (publish/unpublish)
- [`diagramas/field-types.mmd`](./diagramas/field-types.mmd) — Field Types + Editor flow

---

## 🔌 FASE 5 — Plugins + Storage Drivers + SEO (3 semanas)

### Sprint 5.1 — Plugin System + Storage Drivers (1.5 semanas)
- [ ] **Plugin System** (ver [`PLUGIN.md`](./PLUGIN.md))
  - [ ] `plugin.json` manifest completo
  - [ ] `src/index.ts` (server) + `src/admin/index.ts` (admin bundle)
  - [ ] `registerAdminComponents()` + Admin SDK
  - [ ] Slots: sidebar, dashboard widgets, meta boxes, columns, action links, field types, editors
  - [ ] Admin bundle build (Vite) + `okcms plugin:build`
  - [ ] `okcms plugin:install/activate/deactivate`

- [ ] **Storage Drivers** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#41-storage-drivers-configuráveis-via-admin))
  - [ ] Drivers: Local, S3, R2, MinIO, DO Spaces, Wasabi, B2, GCS, Azure
  - [ ] Admin: Settings → Mídia → Driver ativo + config + fallback chain
  - [ ] Upload Service: `StorageDriver` interface + fallback chain
  - [ ] Job `media.migrate` (migração entre drivers)
  - Ver [`diagramas/arquitetura.mmd`](./diagramas/arquitetura.mmd) — StorageDrivers

### Sprint 5.2 — Sitemap & Robots.txt + SEO (1.5 semanas)
- [ ] **Sitemap & Robots.txt** (ver [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md#21-sitemap--robotstxt--seo-technical))
  - Endpoints: `/sitemap.xml`, `/sitemap-{locale}.xml`, `/sitemap-{type}.xml`, `/robots.txt`
  - hreflang (14 locales), `x-default`, `lastmod` = `updated_at`
  - `robots.txt` dinâmico via Admin
  - Job `system.sitemap-generation` (diário 02:00) + `system.sitemap-regenerate` (sob demanda)
  - Ping Google/Bing automático
  - Cache headers: `max-age=3600, stale-while-revalidate=86400`

- [ ] **Admin SEO Config** (Settings → SEO)
  - Enable/disable, changefreq, priority, exclusões, locale na URL

### Entregável Fase 5
Plugin system + Storage Drivers (S3/R2/etc) + Sitemap/Robots.txt automatizado.

### Referências
- [`PLUGIN.md`](./PLUGIN.md) — Guia completo plugins
- [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md) — Seções 4.1, 21
- [`diagramas/arquitetura.mmd`](./diagramas/arquitetura.mmd) — StorageDrivers + SitemapJobs
- [`diagramas/sitemap-robots.mmd`](./diagramas/sitemap-robots.mmd) — Fluxo sitemap/robots

---

## 🚀 FASE 6 — Polish, Tests, Docs, Release (2-3 semanas)

### Sprint 6.1 — Testes & Qualidade (1 semana)
- [ ] **Testes**
  - [ ] Unit: Vitest (services, hooks, utils) — coverage > 80%
  - [ ] Integration: API endpoints (Hono test client)
  - [ ] E2E: Playwright (login, CRUD content, login, publish, preview)
  - [ ] Visual regression: Playwright + pixelmatch (Admin + Tema)

- [ ] **Qualidade**
  - [ ] TypeScript strict (zero errors)
  - [ ] ESLint (oxlint) + Prettier (zero warnings)
  - [ ] Bundle size analysis (Admin < 500KB gzipped)
  - [ ] Lighthouse CI (Performance > 90, Accessibility > 95)

### Sprint 6.2 — Documentação + Release (1-2 semanas)
- [ ] **Documentação**
  - [ ] `README.md` completo (install, dev, deploy, config)
  - [ ] `CONTRIBUTING.md` (code style, commit conventions, PR template)
  - [ ] API Reference (auto-generated from OpenAPI)
  - [ ] Guias: `THEME.md`, `PLUGIN.md`, `CLI.md` (já existem)
  - [ ] Changelog (`CHANGELOG.md`)

- [ ] **Release v1.0.0**
  - [ ] Version bump (`bun run version-packages`)
  - [ ] `bun run build` → `npm publish` (core + CLI)
  - [ ] Docker image multi-arch (amd64/arm64)
  - [ ] GitHub Release + Changelog
  - [ ] Anúncio (blog, Twitter, Discord)

### Entregável Fase 6
**v1.0.0 Released** — Pronto para produção.

### Referências
- [`README.md`](./README.md) — Atualizar
- [`CHANGELOG.md`](./CHANGELOG.md) — Criar
- `.github/workflows/` — CI/CD pipelines

---

## 📅 Cronograma Resumido (Gantt Simplificado)

```
Semana 1:       ████ Fase 0 (1 sem)
Semana 2-5:     ████████████ Fase 1 (Core) — 3.5 sem
Semana 6-8:     ██████████ Fase 2 (Admin + Field Types + Admin SDK) — 3 sem
Semana 9-12:    ████████████ Fase 3 (SSR + Temas + i18n) — 4 sem
Semana 13-19:   ██████████████████ Fase 4 (Core Hooks Avançados) — 6.5 sem
Semana 20-22:   ██████████ Fase 5 (Plugins + Storage + SEO) — 3 sem
Semana 23-25:   ████████ Fase 6 (Polish + Release) — 2.5 sem
```

---

## 🎯 Critérios de Sucesso por Fase

| Fase | Critério de Sucesso (Definition of Done) |
|------|------------------------------------------|
| **Fase 0** | `bun run dev` sobe tudo; `bun test` passa; CI verde |
| **Fase 1** | API REST completa + Admin básico; `bun test` > 80% coverage |
| **Fase 2** | Admin SPA completo; Field Types funcionais; Admin SDK funcional |
| **Fase 3** | SSR funciona (Dev/Prod); 14 locales + RTL; Admin temático |
| **Fase 4** | Revisions, Scheduling, Preview, i18n Content, Collab funcionando |
| **Fase 5** | Plugins instalam/ativam; S3/R2 funcionando; Sitemap/Robots automáticos |
| **Fase 6** | v1.0.0 publicado no npm; Docker image; Docs completas; CI/CD verde |

---

## 🚨 Riscos & Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|------|---------------|---------|-----------|
| **Yjs/CRDT complexidade** | Alta | Alto | Spike 1 semana antes da Fase 4; fallback: sem collab na v1.0 |
| **SSR + Vite + Hono integração** | Média | Alto | Spike Fase 3.1; fallback: só SPA (sem SSR) na v1.0 |
| **i18n RTL complexidade** | Média | Médio | Usar `dir` + CSS logical properties; testar ar-SA/he-IL/fa-IR cedo |
| **Plugin system stability** | Média | Alto | Isolamento de processes; sandbox admin bundle |
| **Storage Drivers migration** | Baixa | Alto | Job `media.migrate` com dry-run; testar S3→R2, Local→S3 |
| **Bundle size Admin** | Média | Médio | Code splitting + lazy load; budget 500KB gz |
| **Cross-browser RTL** | Média | Médio | Testes automáticos (Playwright) + manual ar-SA/he-IL/fa-IR |

---

## 📦 Entregáveis Finais (v1.0.0)

| Artefato | Local |
|----------|-------|
| **Core CMS** | `packages/cms` (npm: `@oktis-works/okcms`) |
| **CLI Scaffolding** | `packages/create-okcms` (npm: `create-okcms`) |
| **Tema Base** | `themes/default` (incluído no core) |
| **Documentação** | `README.md`, `CHANGELOG.md`, `THEME.md`, `PLUGIN.md`, `CLI.md` |
| **Docker** | `Dockerfile` + `docker-compose.yml` (dev/prod) |
| **CI/CD** | `.github/workflows/ci.yml` + `publish.yml` |
| **Documentação Online** | GitBook / VitePress (opcional) |

---

## 🚀 Próximos Passos Imediatos

1. **Clone & Setup** — `git clone` + `bun install` + `bun run dev`
2. **Spike 1** — Hono + Vite + React Router + SSR (2 dias)
3. **Spike 2** — Argon2 + JWT + Cookies + Middleware (1 dia)
4. **Iniciar Fase 0** → **Fase 1** → ...

---

> **Dica:** Mantenha este `IMPLEMENTATION_PLAN.md` atualizado conforme avança. Marque `[x]` nos checkboxes conforme completa. Use `git commit -m "feat: fase X.Y - descrição"` com referências aos documentos.

---

> **Última atualização:** 2026-12-06 | **Versão do Projeto:** 1.0.0 | **Status:** Pronto para implementação