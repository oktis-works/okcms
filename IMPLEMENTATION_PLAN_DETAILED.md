# Detailed Implementation Plan — OkCMS

> Based on FUNCIONALIDADES.md, IMPLEMENTATION_PLAN.md, and all diagramas/*.mmd
> Target: Complete all ❌ and ⚠️ gaps from IMPLEMENTATION_GAPS.md

---

## 🎯 Phase A: Admin UI for Existing Backend APIs (Weeks 1-3)

### A.1 Content Scheduling Admin UI
**Files to create/modify:**
- `packages/cms/admin/src/pages/content/ContentEditPage.tsx` — Add "Agendamento" tab
- `packages/cms/admin/src/components/scheduler/PublishScheduler.tsx` — New component
- `packages/cms/admin/src/hooks/useScheduling.ts` — New hook for scheduling API

**Checklist:**
- [ ] Date/time pickers for single publish
- [ ] Range scheduling (publish + unpublish)
- [ ] Recurrence UI (daily/weekly/monthly with interval, days of week, end date)
- [ ] Visual list of scheduled actions with cancel/retry buttons
- [ ] Integration with `/api/v1/scheduling` endpoints
- [ ] Toast notifications for success/error

### A.2 Preview/Draft Mode Admin UI
**Files to create/modify:**
- `packages/cms/admin/src/pages/content/ContentEditPage.tsx` — Add "Visualizar" button + preview token modal
- `packages/cms/admin/src/components/preview/PreviewTokenModal.tsx` — New component
- `packages/cms/admin/src/hooks/usePreview.ts` — New hook

**Checklist:**
- [ ] "Visualizar" button in editor toolbar (next to Save/Publish)
- [ ] Preview token generation modal (TTL, single/multi-use)
- [ ] Opens new tab with `/preview/:token`
- [ ] Preview token management (list active tokens, revoke)
- [ ] Draft mode indicator badge in editor when viewing draft

### A.3 Multi-language Content Admin UI
**Files to create/modify:**
- `packages/cms/admin/src/pages/content/ContentEditPage.tsx` — Add "Traduções" tab
- `packages/cms/admin/src/components/i18n/TranslationsTab.tsx` — New component
- `packages/cms/admin/src/hooks/useTranslations.ts` — New hook

**Checklist:**
- [ ] Language selector with flags and native names
- [ ] Status badges: ✓ Original, ○ Not translated, ◐ In progress
- [ ] "Criar tradução" action per locale
- [ ] Copy content from base locale (title, body, SEO, featured image)
- [ ] Sync non-translatable fields toggle
- [ ] Edit existing translations inline or navigate to them

### A.4 Media Migration Admin UI
**Files to create/modify:**
- `packages/cms/admin/src/pages/settings/SettingsPage.tsx` — Add "Migrar Arquivos" section in Media settings
- `packages/cms/admin/src/components/media/MediaMigration.tsx` — New component
- `packages/cms/admin/src/hooks/useMediaMigration.ts` — New hook
- `packages/cms/src/server/modules/media.ts` — Add POST `/api/v1/media/migrate` endpoint

**Checklist:**
- [ ] Source driver selector (from current driver)
- [ ] Target driver selector (to new driver)
- [ ] Batch size input
- [ ] Dry-run checkbox
- [ ] Progress bar with migrated/failed counts
- [ ] Cancel button
- [ ] Trigger `media.migrate` job via new API endpoint

### A.5 Theme Preview Token Frontend Integration
**Files to create/modify:**
- `packages/cms/admin/src/pages/themes/ThemesPage.tsx` — Add "Preview" button per theme
- `packages/cms/admin/src/hooks/useThemePreview.ts` — New hook

**Checklist:**
- [ ] "Preview" button next to "Activate" for each theme
- [ ] Calls `POST /api/v1/themes/:id/preview-token`
- [ ] Opens new tab with generated preview URL
- [ ] Shows token expiry info

---

## 🎯 Phase B: Public Routes & Plugin System (Weeks 4-6)

### B.1 Public Sitemap Variants
**Files to create/modify:**
- `packages/cms/src/server/modules/seo.ts` — Add dynamic route handlers
- `packages/cms/src/server/modules/static.ts` — Add dynamic sitemap routes (or handle in seo.ts)
- `packages/cms/src/server/index.ts` — Register public sitemap routes

**Checklist:**
- [ ] `GET /sitemap-{locale}.xml` — Dynamic generation per locale
- [ ] `GET /sitemap-{type}.xml` — Dynamic generation per content type
- [ ] `GET /sitemap-{locale}-{type}.xml` — Dynamic generation per locale + type
- [ ] Proper cache headers: `public, max-age=3600, stale-while-revalidate=86400`
- [ ] Reuse existing `generateSitemaps()` logic but filter by locale/type
- [ ] Fallback to static files if exist, otherwise generate on-demand

### B.2 Plugin Admin Bundle Build System
**Files to create/modify:**
- `packages/cms/src/scripts/build-plugin.ts` — Implement actual Vite build
- `packages/cms/src/server/modules/plugins.ts` — Complete `/:id/build` endpoint
- `packages/cms/src/cli/index.ts` — Verify `plugin:build` command works

**Checklist:**
- [ ] Vite config for plugin admin bundle (similar to theme build)
- [ ] Build outputs to `dist/plugins/{slug}/admin/`
- [ ] Handle plugin's `adminComponentPath`, `adminRendererPath` from manifest
- [ ] Auto-install plugin dependencies before build
- [ ] Update plugin manifest with build metadata (hash, timestamp)
- [ ] Error handling and logging
- [ ] `okcms plugin:build <plugin>` CLI works end-to-end

### B.3 Plugin Slot Rendering in Admin Frontend
**Files to create/modify:**
- `packages/cms/admin/src/lib/component-registry.ts` — Core registry for slot components
- `packages/cms/admin/src/components/slots/SlotRenderer.tsx` — Generic slot renderer
- `packages/cms/admin/src/pages/dashboard/DashboardPage.tsx` — Render dashboardWidget slots
- `packages/cms/admin/src/components/layout/Sidebar.tsx` — Render sidebar slots
- `packages/cms/admin/src/pages/content/ContentEditPage.tsx` — Render metaBox slots
- `packages/cms/admin/src/hooks/usePluginSlots.ts` — Fetch and provide slots

**Checklist by slot type:**
- [ ] **sidebar** — Render custom pages in admin sidebar navigation
- [ ] **dashboardWidget** — Render widgets in dashboard grid
- [ ] **metaBox** — Render meta boxes in content editor (side/normal/after_title)
- [ ] **actionLink** — Render action links in content list row actions
- [ ] **column** — Render custom columns in content list table
- [ ] **fieldType** — Register custom field type components (via FieldTypeExtensions)
- [ ] **editor** — Register custom editor extensions (TipTap/ProseMirror)

### B.4 Plugin Remote Installation (npm/GitHub)
**Files to create/modify:**
- `packages/cms/src/scripts/install-plugin.ts` — Implement npm/GitHub download
- `packages/cms/src/server/modules/plugins.ts` — Update `/install` endpoint

**Checklist:**
- [ ] npm package: `npm pack <package>@<version>` → extract → read plugin.json
- [ ] GitHub: `git clone --depth=1 --branch=<tag> <url>` → read plugin.json
- [ ] Support shorthand: `owner/repo#tag` for GitHub
- [ ] Temp directory cleanup after install
- [ ] Verify manifest compatibility before install
- [ ] Progress output for CLI

---

## 🎯 Phase C: Collaborative Editing (Weeks 7-10)

### C.1 WebSocket Server + Yjs Infrastructure
**Files to create:**
- `packages/cms/src/server/websocket/collab.ts` — WebSocket server setup
- `packages/cms/src/server/websocket/yjs-setup.ts` — Yjs doc management
- `packages/cms/src/server/modules/collab.ts` — REST endpoints for collab
- `packages/cms/src/server/index.ts` — Mount WebSocket server

**Checklist:**
- [ ] WebSocket server on separate port or path (`/ws/collab`)
- [ ] Yjs Doc per content ID (in-memory Map with persistence option)
- [ ] `y-websocket` provider integration
- [ ] Awareness protocol (user presence, cursors, selections)
- [ ] Auth via JWT token in connection query params
- [ ] Rate limiting on WebSocket messages
- [ ] Cleanup idle docs (TTL)

### C.2 Admin "Colaboração" Tab
**Files to create/modify:**
- `packages/cms/admin/src/pages/content/ContentEditPage.tsx` — Add "Colaboração" tab
- `packages/cms/admin/src/components/collab/CollaborationTab.tsx` — New component
- `packages/cms/admin/src/hooks/useCollaboration.ts` — New hook

**Checklist:**
- [ ] Enable/disable toggle for collaborative editing
- [ ] Show online users with avatars and colors
- [ ] Real-time cursor positions with user names
- [ ] Selection highlights from other users
- [ ] "Convidar para editar" — generate shareable link with token

### C.3 Frontend Editor Integration
**Files to create/modify:**
- `packages/cms/admin/src/components/editor/CollaborativeEditor.tsx` — Wrapper for TipTap + Yjs
- `packages/cms/admin/src/hooks/useCollaborativeEditor.ts` — Yjs + y-prosemirror integration
- Update `ContentEditPage.tsx` to use collaborative editor when enabled

**Checklist:**
- [ ] `y-prosemirror` binding for TipTap editor
- [ ] `WebsocketProvider` connection to collab server
- [ ] Awareness cursors overlay (`AwarenessCursors` component)
- [ ] Conflict-free editing (CRDT)
- [ ] Offline support (local-first, sync on reconnect)
- [ ] Debounced persistence to backend (content.afterUpdate hook)

---

## 🎯 Phase D: Completing Partial Features (Weeks 11-13)

### D.1 Location Rules: taxonomy/term/user_role/template/block
**Files to modify:**
- `packages/cms/src/server/modules/field-groups.ts` — `resolveRuleValue` function
- `packages/cms/src/server/page-data.ts` — `resolveFieldTypeGroupsForContent` function

**Checklist:**
- [ ] `taxonomy` — Resolve from content's taxonomies
- [ ] `term` — Resolve from content's taxonomy terms
- [ ] `user_role` — Resolve from current user's roles
- [ ] `template` — Resolve from content's template (if applicable)
- [ ] `block` — Resolve from content's blocks (when blocks system implemented)
- [ ] Cache slug→ID lookups for performance

### D.2 Field Type Conditional Logic Frontend
**Files to create/modify:**
- `packages/cms/admin/src/components/field-types/ConditionalLogic.tsx` — Evaluation logic
- `packages/cms/admin/src/components/field-types/FieldRenderer.tsx` — Apply conditional logic
- `packages/cms/admin/src/hooks/useConditionalLogic.ts` — Reactive evaluation

**Checklist:**
- [ ] Parse `conditionalLogic` from field config
- [ ] Reactive evaluation on form value changes
- [ ] Support operators: `==`, `!=`, `>`, `<`, `>=`, `<=`, `contains`, `not_contains`, `in`, `not_in`, `empty`, `not_empty`
- [ ] Show/hide fields with animation
- [ ] Validate hidden fields are not required

### D.3 Plugin Dependency Version Range Checking
**Files to modify:**
- `packages/cms/src/server/modules/plugins.ts` — Lines 118-119, 236-243
- `packages/cms/src/server/modules/plugin-system.ts` — Same

**Checklist:**
- [ ] Use `semver` package for range checking
- [ ] Parse `manifest.dependencies` version ranges
- [ ] Check against installed plugin versions
- [ ] Block activation if dependencies not satisfied
- [ ] Clear error messages with required versions

### D.4 Scheduled Job Cancellation
**Files to modify:**
- `packages/cms/src/server/modules/scheduling.ts` — Lines 197-198, 232-233
- `packages/cms/src/server/jobs/index.ts` — Add job cancellation support

**Checklist:**
- [ ] Track pg-boss job IDs in `content_schedules` table (add `jobId` column)
- [ ] Implement `jobs.cancel(jobId)` using pg-boss `cancel()`
- [ ] Cancel job on schedule update/delete
- [ ] Handle race conditions (job already running)

### D.5 Content Type `supports` Field Wiring
**Files to modify:**
- `packages/cms/src/server/modules/content.ts` — Check `supports` before enabling features
- `packages/cms/admin/src/pages/content/ContentEditPage.tsx` — Show/hide tabs based on `supports`
- `packages/cms/admin/src/pages/content/ContentListPage.tsx` — Filter by supported features

**Checklist:**
- [ ] Define standard `supports` keys: `revisions`, `scheduling`, `preview`, `translations`, `collab`, `seo`, `comments`
- [ ] Default `supports` for built-in content types (post, page)
- [ ] UI respects `supports` — hide tabs/buttons for unsupported features
- [ ] API returns 400 for unsupported actions

### D.6 Blocks System
**Files to create/modify:**
- `packages/cms/src/server/db/schema.ts` — Add `blocks` table
- `packages/cms/src/server/modules/blocks.ts` — New module with CRUD
- `packages/cms/src/server/page-data.ts` — Implement `getBlocksForPage`
- `packages/cms/admin/src/pages/content/ContentEditPage.tsx` — Add blocks UI
- `packages/cms/admin/src/components/blocks/BlocksEditor.tsx` — New component

**Checklist:**
- [ ] Schema: `blocks` table (id, page_id, name, type, content JSONB, order)
- [ ] API: CRUD + reorder for blocks
- [ ] Page data: resolve blocks for content/page
- [ ] Admin UI: block editor (add, remove, reorder, configure)
- [ ] Theme integration: render blocks in templates

---

## 📦 Dependencies to Add

```json
{
  "dependencies": {
    "yjs": "^13.6.0",
    "y-websocket": "^1.5.0",
    "y-prosemirror": "^1.2.0",
    "prosemirror-state": "^1.4.0",
    "prosemirror-view": "^1.33.0",
    "prosemirror-model": "^1.21.0",
    "ws": "^8.16.0",
    "semver": "^7.6.0",
    "tar": "^6.2.0"
  },
  "devDependencies": {
    "@types/ws": "^8.5.0",
    "@types/semver": "^7.5.0",
    "@types/tar": "^6.1.0"
  }
}
```

---

## 🚀 Execution Order

1. **Week 1**: A.1 (Scheduling UI) + A.2 (Preview UI) — parallel
2. **Week 2**: A.3 (Translations UI) + A.4 (Media Migration UI) — parallel
3. **Week 3**: A.5 (Theme Preview) + B.1 (Sitemap Variants) — parallel
4. **Week 4**: B.2 (Plugin Build) — core Vite setup
5. **Week 5**: B.3 (Plugin Slots) — registry + sidebar/dashboard/metaBox
6. **Week 6**: B.4 (Remote Install) + D.3 (Version Checking) — parallel
7. **Week 7-8**: C.1 (WebSocket + Yjs) — core infrastructure
8. **Week 9**: C.2 (Admin Collab Tab)
9. **Week 10**: C.3 (Frontend Editor Integration)
10. **Week 11**: D.1 (Location Rules) + D.2 (Conditional Logic) — parallel
11. **Week 12**: D.4 (Job Cancellation) + D.5 (Supports Field) — parallel
12. **Week 13**: D.6 (Blocks System) + Integration testing

---

## ✅ Definition of Done per Feature

| Feature | DoD |
|---------|-----|
| Admin UI features | Component renders, API calls work, error toasts, E2E test passes |
| Public routes | Returns valid XML, correct cache headers, 404 for invalid params |
| Plugin build | `okcms plugin:build` produces working admin bundle in dist/ |
| Plugin slots | Slot components render in correct admin locations |
| Collaborative editing | Two browser tabs show each other's cursors/selections in real-time |
| Location rules | All rule types resolve correctly in field group resolution |
| Conditional logic | Fields show/hide reactively based on sibling field values |
| Blocks | Can add/remove/reorder blocks, they render in theme |

---

## 🧪 Testing Strategy

- **Unit**: Vitest for services, hooks, utils (>80% coverage)
- **Integration**: Hono test client for all API endpoints
- **E2E**: Playwright for admin UI flows (login, CRUD, scheduling, preview, translations)
- **Collab**: Custom test with 2 browser contexts via Playwright
- **Visual**: Playwright + pixelmatch for admin + theme regression