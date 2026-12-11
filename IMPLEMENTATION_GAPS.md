# Implementation Gaps — OkCMS

> Generated from analysis of FUNCIONALIDADES.md, IMPLEMENTATION_PLAN.md, and all diagramas/*.mmd vs actual codebase.
> Date: 2026-12-10

---

## ❌ NOT IMPLEMENTED — Major Features

### 1. Collaborative Editing (Seção 22.5 / Fase 4.4)
- [ ] WebSocket server + Yjs (CRDT) infrastructure
- [ ] y-websocket + y-prosemirror integration
- [ ] Awareness system: cursors, selections, user presence
- [ ] Admin "Colaboração" tab in content editor
- [ ] Frontend integration in editor (TipTap/ProseMirror + Yjs)
- [ ] Real-time sync between multiple editors

### 2. Plugin Admin Bundle Build System (Fase 5.1.2/5.1.3)
- [ ] CLI command `okcms plugin:build` — no actual Vite build implementation
- [ ] `POST /api/v1/plugins/:id/build` endpoint returns "TODO: Implement actual build process"
- [ ] No automatic admin bundle compilation on plugin install/activate

### 3. Plugin Slot Rendering in Admin Frontend (Fase 5.1.4)
- [ ] Database/API for slots exists (`plugin_slots` table, CRUD)
- [ ] No frontend rendering of declared slots:
  - [ ] Sidebar pages
  - [ ] Dashboard widgets
  - [ ] Meta boxes
  - [ ] Action links
  - [ ] Column extensions
  - [ ] Field type extensions
  - [ ] Editor extensions

### 4. Public Sitemap Variants (Seção 21.2/21.10)
- [ ] Only `/sitemap.xml` (index) and `/sitemap-*` (chunks) implemented
- [ ] Missing public routes:
  - [ ] `/sitemap-{locale}.xml` (per locale)
  - [ ] `/sitemap-{type}.xml` (per content type)
  - [ ] `/sitemap-{locale}-{type}.xml` (locale + type combo)
- [ ] Static routes only serve generated files from disk, no dynamic generation

### 5. Media Migration Admin UI & Trigger (Seção 4.1.8 / 5.1.8)
- [ ] Job `media.migrate` exists in `jobs/index.ts`
- [ ] No API endpoint to trigger it
- [ ] No Admin UI (Settings → Mídia → "Migrar Arquivos" button)
- [ ] No dry-run / progress feedback in UI

### 6. Content Scheduling Admin UI (Seção 22.2 / Fase 4.2)
- [ ] Full backend API exists (`/api/v1/scheduling/*`)
- [ ] No Admin UI:
  - [ ] Date/time pickers for publish/unpublish
  - [ ] Range scheduling (publish + unpublish)
  - [ ] Recurrence UI (daily/weekly/monthly)
  - [ ] "Agendamento" tab in content editor
  - [ ] Visual list of scheduled actions with cancel buttons

### 7. Preview/Draft Mode Admin UI (Seção 22.3 / Fase 4.3)
- [ ] Backend tokens + SSR integration complete
- [ ] No Admin UI:
  - [ ] "Visualizar" button in content editor toolbar
  - [ ] Preview token generation modal
  - [ ] Preview token management (list, revoke)
  - [ ] Draft mode indicator in editor

### 8. Multi-language Content Admin UI (Seção 22.4 / Fase 4.3)
- [ ] Backend API exists (`/api/v1/i18n/content/:id/translate`, `/translations`)
- [ ] No Admin UI:
  - [ ] "Traduções" tab in content editor
  - [ ] Language selector with flags/status badges
  - [ ] Copy content to new locale workflow
  - [ ] Sync non-translatable fields (featured image, SEO)

### 9. Theme Preview Token Frontend Integration
- [ ] `POST /api/v1/themes/:id/preview-token` endpoint exists
- [ ] No frontend usage in ThemesPage or theme preview flow

### 10. Plugin Remote Installation (npm/GitHub)
- [ ] `plugin:install` CLI and API only support local paths (`./` or `/`)
- [ ] Returns 501 "Remote plugin installation not yet implemented" for npm/GitHub

---

## ⚠️ PARTIALLY IMPLEMENTED / NEEDS VERIFICATION

| Feature | Status | Notes | Action Needed |
|---------|--------|-------|---------------|
| **Field Type conditional logic** | Backend only | `conditionalLogic` stored, validated in merger, but no frontend evaluation UI | Implement frontend conditional logic evaluation in FieldGroupsPage/ContentEditPage |
| **Location rules: taxonomy/term/user_role/template/block** | Stubbed | `resolveRuleValue` returns `null` for these params (lines 343-349 in field-groups.ts) | Implement rule resolution for all location rule types |
| **Plugin dependency version range checking** | TODO comment | Compatibility check skipped (line 118-119 in plugins.ts) | Implement semver range checking for plugin dependencies |
| **Admin SDK `registerAdminComponents()`** | Need verify | Export exists but usage in plugins untested | Test and document plugin component registration |
| **Scheduled job cancellation** | TODO comment | `jobs.cancel()` not implemented (lines 197-198, 232-233 in scheduling.ts) | Implement pg-boss job cancellation for scheduling CRUD |
| **Content type `supports` field usage** | Schema only | Not used to enable/disable features (revisions, scheduling, etc.) | Wire `supports` to feature flags in content editor/UI |
| **Blocks system** | Stub | `getBlocksForPage()` returns empty array (line 688-691 in page-data.ts) | Implement blocks API + storage + rendering |

---

## 📋 Implementation Priority Order

### Phase A: Admin UI for Existing Backend APIs (High Impact, Low Effort)
1. Content Scheduling Admin UI
2. Preview/Draft Mode Admin UI  
3. Multi-language Content Admin UI
4. Media Migration Admin UI
5. Theme Preview Token Integration

### Phase B: Public Routes & Plugin System (Medium Effort)
6. Public Sitemap Variants
7. Plugin Admin Bundle Build System
8. Plugin Slot Rendering in Admin Frontend
9. Plugin Remote Installation

### Phase C: Core Architecture (High Effort)
10. Collaborative Editing (WebSocket + Yjs)

### Phase D: Completing Partial Features
11. Location rules: taxonomy/term/user_role/template/block
12. Field Type conditional logic frontend
13. Plugin dependency version range checking
14. Scheduled job cancellation
15. Content type `supports` field wiring
16. Blocks system

---

## 🔗 References

- **FUNCIONALIDADES.md** — Complete spec (26 sections)
- **IMPLEMENTATION_PLAN.md** — 6-phase plan with checkboxes
- **diagramas/*.mmd** — Architecture, auth, content, media, field-types, theme, plugin, i18n, webhooks, api-keys, dashboard, DER, sitemap-robots, comments, config
- **TASKS.md** — Current task tracking (shows Phases 0-6 as complete but gaps remain)