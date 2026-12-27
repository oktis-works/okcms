# Migration Guide

## 2.6.11

### `okcms update` now updates `@oktis-works/okcms`

Projects scaffolded before 2.6.11 may pin `@oktis-works/okcms` to an exact version (for example `"2.6.10"`) and keep the top-level project `version` at the old okcms version. `okcms update` now updates exact specs to the highest version in the same major line, preserves the original operator and keeps the top-level `version` in sync when it matched the previous okcms version.

If the project still runs an older `okcms` CLI, bootstrap the update once:

```bash
bunx @oktis-works/okcms@latest update
# or
bun add @oktis-works/okcms@latest && bun run update
```

New projects scaffolded by `create-okcms` 2.6.11 receive `"@oktis-works/okcms": "^2.6.11"` (injected at scaffold time, not baked into the template), so regular `bun run update` follows later releases. Use `okcms update --latest` when a major jump is intended.

No database migration is required for this change.

---

## 2.5.1

Run `bun run migrate` to apply pending migrations.

### New tables
- `customer_users` — public customer accounts (independent from admin `users`)
- `customer_sessions` — customer authentication sessions (`session_type = 'customer'`)
- `customer_password_reset_tokens` — password reset tokens for customer accounts

Migration file: `packages/cms/drizzle/0010_customer_auth.sql`

### Changed
- `customerAuthMiddleware` is now a safe no-op when no customer auth is configured. Plugins must register it explicitly via `registerPublicRoute({ middlewares: [customerAuthMiddleware] })`.
- Themes follow single source of truth: `packages/cms/themes/<theme>/` is canonical. `create-okcms` copies from there during scaffold. Duplicate copies in `create-okcms/themes/` and `cms/src/scripts/templates/theme/src/` were removed.
- Collaboration (Yjs) documents now persist to Redis for cross-instance sync, with local in-memory cache fallback.
- Admin SDK reorganized with complete hook exports (`useAuth`, `useSettings`, `useContentTypes`, `useTranslation`, `useDraftMode`, `useCollaboration`, `usePreview`, `useScheduling`, `useToast`, `useModal`, `useConfirm`, `useApiClient`).
- 14 admin field type editor components added: `TextField`, `TextareaField`, `RichTextField`, `ImageField`, `GalleryField`, `RelationshipField`, `RepeaterField`, `FlexibleContentField`, `GroupField`, `SelectField`, `DatePickerField`, `ColorPickerField`, `CodeField`, `LinkField`, plus `FieldRenderer` dispatcher and `ConditionalLogic`.
- E2E test suite added (Playwright): `packages/cms/tests/e2e/`.

### Reference plugin
`@okcms/plugin-customer-auth` — demonstrates `/customer/login`, `/customer/register`, `/customer/refresh`, `/customer/logout`, `/customer/forgot-password`, `/customer/reset-password` routes registered via `registerPublicRoute`.

---

## 2.5.0

Run `bun run migrate` to apply pending migrations.

### Breaking changes
- **Blocks system removed entirely** (no compatibility layer):
  - `blocks` table dropped via migration `0008_drop_blocks.sql`
  - `packages/cms/src/server/modules/blocks.ts` and `/api/v1/blocks` routes removed
  - Admin: `BlocksEditor.tsx`, `blocks/registry.ts`, `blocks/core-blocks.ts`, `useBlockRegistry.ts`, `registerBlock` from Admin SDK removed
  - `packages/cms/src/blocks/registry.ts` removed

### Changed
- Field type extensions schema gained `value_schema`, `version`, `supports_children`, `max_nesting_depth`, `admin_component_id` columns
- Plugin registry validates field type contract (`configSchema`, `valueSchema` as plain JSON objects) at registration time
- `drizzle-kit push` removed; migrations use `drizzle-kit migrate` only, which works on empty and existing databases without destructive `DROP TABLE`/`DROP COLUMN` warnings

### Added
- Template-specific themes: `theme-default`, `theme-blog`, `theme-ecommerce`, `theme-minimal`
- Template-specific seeds: English content for default, blog, ecommerce, minimal
- `seed.ts` accepts `--template` flag
- `create-okcms` maps template → theme and applies correct theme + seed on project creation

---

## 2.4.3

Run the normal CMS migration command. This release adds the `content_locks`
table for short-lived edit coordination.

Plugin manifests that declare `admin.sidebar.pages` must export an `adminPages`
map from the admin entrypoint. Plugin builds now fail when the bundle is
missing or does not expose that map.

Production responses include baseline browser security headers. Set
`OKCMS_CSP` when a theme or plugin needs additional trusted origins.

TipTap collaborative editing now binds to the shared Yjs document, and
administrators can disable collaboration from the collaboration page.
