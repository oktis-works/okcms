# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.6.11] - 2026-12-27

### Fixed

- `okcms update` now updates `@oktis-works/okcms` and every other project dependency instead of relying on `bun update`:
  - Range specs move to the highest published version that satisfies the range and keep the original operator; exact specs move to the highest version in the same major line (same minor line for `0.x`). `--latest` allows major jumps.
  - Selected exact versions are installed with the detected package manager (bun, npm, yarn or pnpm; `bun.lock` is now detected too), then `package.json` is rewritten atomically, preserving key order, indentation and the original operator.
  - The top-level `version` of a consumer project that declares `@oktis-works/okcms` follows the new okcms version only when its current value matches the previous okcms version. Monorepo and internal manifests keep their own version.
  - `--check` and `--dry-run` are read-only; `--dry-run` no longer writes `package.json`.
  - Range specs are validated with `semver.satisfies(installed, declared)` instead of comparing the range prefix with the installed version, removing false mismatch warnings.
  - Pending migrations run through the newly installed `node_modules/.bin/okcms` child process, not the old in-memory `migrate` module.
- `create-okcms` keeps `{{okcmsVersion}}` in `package.json.hbs`; `sync-version` no longer replaces it with a literal version, so new projects receive `^2.6.11` and can follow releases. The vestigial `^2.1.0` fallback in `init.ts` now derives from the CLI version.
- Publish workflow runs `sync-version` before `build`; CI and publish validate that the scaffold template still contains `{{okcmsVersion}}`.
- `okcms update` refuses to run on internal monorepo workspaces. Under Vitest it requires injected `fetchPackument`, `runInstall` and `runMigrate`, so tests can never run a real package manager, registry call or migration.
- `scripts/verify-release.sh` asserts that the scaffolded project declares `"@oktis-works/okcms": "^<current version>"` and that its top-level `version` matches the current okcms version.
- Added regression tests for `sync-version --write` (package bump, README badge update, placeholder preserved) and for rejecting a template without `{{okcmsVersion}}`.

### Changed

- `sync-version` has one implementation in `packages/cms/src/scripts/sync-version.ts`; `scripts/sync-version.mjs` is a thin wrapper. Writing versions also updates the README version badge and never touches the scaffold template.
- Legacy projects with an exact okcms pin can run `bunx @oktis-works/okcms@latest update` (or `bun add @oktis-works/okcms@latest && bun run update`) once to move to the current release. See `MIGRATION.md`.
- Added "Update and versioning invariants" to `AGENTS.md`, plus warnings in the scaffold template and publish workflow.
- Bumped all package versions to 2.6.11.

Regression tests: `packages/cms/src/scripts/update.test.ts`, `packages/cms/src/scripts/sync-version.test.ts` and `packages/create-okcms/src/package-template.test.ts`.

## [2.6.10] - 2026-12-24

### Fixed

- `okcms update`: `fixExactVersions()` now rewrites `package.json` with installed versions after `bun update`, so exact-version deps (e.g. `"@oktis-works/okcms": "2.6.8"`) that `bun update` silently skipped get aligned. Added final validation that reports `⚠️ Version mismatch` if declared versions don't match installed versions.

## [2.6.9] - 2026-12-24

### Fixed

- Blank screen on `/admin/content/edit/[uuid]`:
  - `useScheduling.ts`: `response.data` now accesses `response.data.data` because the API returns an envelope `{ data, pagination }`, not the array directly (`TypeError: n.filter is not a function`).
  - `CollaborativeEditor.tsx`: removed duplicate TipTap extensions `link`/`underline` (already included by StarterKit), disabled `undoRedo` on StarterKit (incompatible with `@tiptap/extension-collaboration` history via Yjs), WebSocket now sends the CSRF token and uses a base URL without the duplicated contentId UUID (`y-websocket` appends `roomname` automatically).
  - `useCollaboration.ts`: same WebSocket URL and token fixes.

### Settings > Media (`/admin/settings?tab=media`)

- `StorageSettings.tsx`: added English default fallback values (2nd argument of `t()`) for all `storageDriver.*` and `storageField.*` keys so labels show `Local`, `Directory`, `Public URL`, etc. instead of raw translation keys.
- `seed.ts`: new step 7.1 seeds storage translation strings into the `locale_strings` table for `en` and `pt-BR` (drivers: Local, S3, R2, MinIO, Spaces, Wasabi, Backblaze B2, Google Cloud Storage, Azure Blob Storage; fields: Directory, Public URL, Bucket, Region, Access Key ID, Secret Access Key, Endpoint, Access Key, Secret Key, etc.).
- Fixed `ENOENT: no such file or directory` on Local Driver test: `LocalStorageDriver` constructor now creates the base directory with `fs.mkdir(recursive: true)` at initialization.
- `MediaMigration.tsx`: source/destination driver selects now list **all** configured drivers regardless of connection test result, so options appear even when a driver fails its test (e.g. directory not yet created).

### Sidebar navigation

- `LocaleProvider.tsx`: `en` moved to first position in `LOCALES` so English is the default language in the language selector.
- `Layout.tsx`: sidebar dropdowns now use a single global open state — only one dropdown open at a time, clicking any other sidebar link closes the previous dropdown, clicking the same dropdown link again keeps it open, removed the secondary chevron toggle buttons.
- Content type URLs fixed: `/content/type/{slug}` → `/content/{slug}` to match `App.tsx` routes (`/content/:typeSlug`). New Content Types link now points to `/content-types` with label `cms.nav.contentTypes` and `LayoutDashboard` icon.
- Sidebar links updated in `ContentListPage.tsx`, `ContentEditPage.tsx`, `TaxonomyTermsPage.tsx`, `ContentTypeFormPage.tsx` for consistency.

## [2.6.8] - 2026-12-23

### Fixed

- Path resolution in project-facing CLI commands now uses the current project directory instead of the package location: `okcms plugin:build` resolves local plugin paths, `<project>/plugins/<slug>` and the monorepo `packages/plugins/` layout, and writes to `<project>/dist/plugins`; `okcms plugin:install` uses `<project>/plugins`, `<project>/node_modules` (including scoped packages) and `<project>/tmp`.
- `okcms build` copies `src/scripts/templates` to `dist/scripts/templates`, so `okcms theme:create` and `okcms plugin:create` work from the published package; `create-plugin` now defines `__dirname` explicitly for ESM.
- `okcms sync-version` finds the workspace root from the project directory when it has the workspace layout, instead of relying only on the package location.
- Plugin install API reads the okcms version from the package's own `package.json` for compatibility checks (not the project version) and resolves local plugin paths against the project directory.
- `create-okcms init` finds the template directory both when running from `src/commands` and from the published `dist` bundle.

## [2.6.7] - 2026-12-20

### Fixed

- `create-okcms` scaffold: replaced hardcoded `'^2.1.0'` okcms version range with `^${pkg.version}` in both CLI actions so new projects resolve to the current release line instead of an outdated 2.1.x range. The `package.json.hbs` template now injects `{{okcmsVersion}}` so scaffolded projects start on the correct published version.
- `drizzle.config.ts` path resolution: fixed `findDrizzleConfig()` in `migrate.ts`, `db-util.ts` and `migrate-run.ts` to resolve `drizzle.config.ts` correctly both in monorepo dev and in the published npm package (`node_modules/@oktis-works/okcms/dist/`). Removed dead candidate path that pointed to a non-existent nested `@oktis-works/okcms/drizzle.config.ts`.

## [2.6.4] - 2026-12-20

### Fixed

- Sidebar now renders dynamic content types (page, post, etc. from seed) via `buildNavigation(contentTypes)` instead of an empty array.
- Settings > Reading page selector now lists existing contents dynamically (title/slug) instead of two hardcoded static options.
- Field Groups: `GET /api/v1/field-groups/types/list` permission changed from `content:read` to `field-types:read`, consistent with all other routes in the module; removed duplicate dead route registration.
- Theme default header: replaced `t('theme.search')` (missing translation key, rendered raw key) with literal `Search`.
- Settings > History: fixed infinite loading spinner when accessing without `?key=` parameter by initializing `loading` as `false`.
- Settings > Timezone combobox: now closes when clicking outside and toggles open/closed when clicking the wrapper again.
- Field Groups: `GET /api/v1/field-groups/hidden-default-fields` no longer 500s when a plugin's `config_schema.hidable_default_fields` is not an array (null, string, object, number) or contains invalid items; each extension is validated defensively and skipped gracefully so the endpoint always returns the core fields plus any valid plugin fields.
- CollaborativeEditor: fixed React error `Cannot read properties of null (reading 'useRef')` caused by duplicate React instances in the bundle and `new Y.Doc()` being created during render. Removed the no-op `'use client'` directive (Vite does not recognize it), moved `new Y.Doc()` into `useMemo`, and added a `react` alias in `vite.config.ts` to force a single React instance across all dependencies.

## [2.6.3] - 2026-12-19

### Fixed

- `PublishScheduler` passed date patterns (`'DD/MM/YYYY HH:mm'`, `'DD/MM/YYYY'`) as the **locale** argument of `formatDate`, which made `Intl.DateTimeFormat` throw: the schedules list fell back to raw ISO timestamps and a recurrence end date crashed the scheduling page. Now uses `formatDateTime`/`formatDate` with the default locale.
- Admin sidebar i18n: `t()` returned raw keys ("chave flatten") instead of translated text for navigation entries (`nav.dashboard`, `nav.media`, `nav.users`, `nav.settings`, etc.) because 33 keys were missing from the `locale_strings` database catalog. Added missing `cms.nav.*`, `cms.settings.tab*`, `cms.sidebar.allOf`, `cms.sidebar.typeSettings`, `cms.locale.pt-BR`, `cms.locale.en` keys via migration `0002_i18n_sidebar_keys.sql`.
- Prefixed sidebar translation keys with `cms.` in `packages/cms/admin/src/components/layout/Layout.tsx`, `packages/cms/admin/src/pages/content/ContentEditPage.tsx` and `packages/cms/admin/src/pages/content/ContentListPage.tsx` so they resolve through the database-backed catalog instead of falling back to the raw key.
- Removed JSON locale remnants: deleted broken `check-categories.mjs` (referenced non-existent paths), deleted `packages/cms/src/scripts/templates/plugin/locales/en.json` template, removed `'locales/en.json'` copy line from `packages/cms/src/scripts/create-plugin.ts`.
- Removed `importNamespaceFromDirectory()` from `packages/cms/src/server/modules/i18n-service.ts` and its call sites in `packages/cms/src/scripts/seed.ts`, `packages/cms/src/scripts/activate-plugin.ts` and `packages/cms/src/server/modules/plugins.ts` — theme/plugin activation no longer reads `locales/*.json` from disk.
- Removed the `okcms i18n:migrate-json` CLI command (`packages/cms/src/cli/index.ts`) and the legacy migration script `packages/cms/src/scripts/migrate-i18n-json-to-db.ts` plus its test; the catalog is seeded by migrations only.
- Removed leftover empty `locales/` directories from the theme and plugin templates and from `plugins/customer-auth`.
- Docs cleanup: `README.md`, `CLI.md`, `THEME.md`, `PLUGIN.md`, `FUNCIONALIDADES.md`, `docs/i18n-for-theme-plugin-devs.md` and the `create-okcms` scaffold templates (`README.md.hbs`, `THEME.md`, `PLUGIN.md`, `docs/i18n-for-theme-plugin-devs.md`) no longer describe JSON locale files; all documentation is in English per `AGENTS.md`. Deleted obsolete plan/report documents (`I18N_IMPLEMENTATION_PLAN.md`, `RELATORIO_AUDITORIA_PONYTAIL.md`, `PLANO_REFACTOR_FRONTEIRA_DUAS_CAMADAS.md`).
- Migration `0002_i18n_sidebar_keys.sql` was never registered in the Drizzle journal, so it never ran on a fresh database; registered it in `drizzle/meta/_journal.json` with a mirrored snapshot (`0002_snapshot.json`).
- `i18n:validate` reported 53 false-positive missing keys because it only did exact matching. It now resolves keys the way the admin catalog does (exact match → `cms.` prefix → unique suffix, ambiguous suffixes not guessed) via `resolveCatalogKey()`, and scoped validation (`--namespace`) resolves against that namespace only.
- `PluginPageRouter` called `t('plugin.pageNotFound')`, `t('plugin.pageNotFoundDesc')`, `t('plugin.loadError')` and `t('plugin.reload')` with a prefix that never resolves in the admin (those keys live under `cms.plugin.*`); fixed the four calls and the test fixture, and regenerated `keys.generated.ts` (drops obsolete unprefixed/theme entries, adds the `cms.nav.*`/`cms.locale.*` keys).

### Added

- Migration `packages/cms/drizzle/0002_i18n_sidebar_keys.sql` — inserts 33 missing sidebar/navigation/settings i18n keys into the `locale_strings` table (namespace `cms`, locale `en`). Database remains the single source of truth; no JSON files are read at runtime.
- `i18n:extract` now reads literal default values from `t('key', 'Default text')` calls (`extractEntriesFromSource()`) and uses them for new keys instead of the humanized key guess; defaults flow through `ExtractedKeys.defaults`.
- Plugin activation imports the catalog files shipped by the plugin — `i18n/<locale>.json`, `i18n/<locale>.xliff|.xlf` and legacy `locales/<locale>.json` — into `locale_strings` (best effort: broken files are logged as warnings and never block activation). Wired into both the admin activate route (`plugins.ts`) and `okcms plugin:activate` via `importPluginCatalog()`.
- `okcms dev` runs `i18n:extract` after the seed (best effort, non-blocking) so new `t()` keys reach the database automatically; new `--skip-i18n` flag documented in `CLI.md`.
- `i18n:*` scripts (`extract`, `validate`, `types`, `import`, `export`, `cleanup`, `review-conflicts`) in the root and `packages/cms/package.json`, mirroring the scaffold's `package.json.hbs`.
- `scripts/verify-release.sh` runs `i18n:validate --namespace cms` against the gate database, so missing admin keys or invalid ICU strings fail the release gate.
- **Date/Time Settings decoupled from locale:** new `packages/cms/src/lib/datetime.ts` zero-dependency engine (Intl with explicit `timeZone`, closed token set `YYYY MM DD HH hh mm a`) renders and parses dates in the configured IANA timezone, fully isolated from UI locale/translation. Admin mirror at `packages/cms/admin/src/lib/datetime.ts` with `configureDateTime()`/`getDateTimeSettings()` runtime configuration.
- `packages/cms/drizzle/0003_settings_datetime_visibility.sql` flips `timezone`, `date_format`, `time_format` options from `visibility = 'admin'` to `'public'`, so `GET /api/v1/settings/groups/public` serves them to the global `SettingsProvider`. Registered in `drizzle/meta/_journal.json` with `0003_snapshot.json`; seed rows now default to `visibility: 'public'`.
- `packages/cms/src/server/utils/datetime-settings.ts`: `getDateTimeSettings()` reads the trio from the options table with per-field default fallback (never throws); `parseDateTimeInput()` converts naive `YYYY-MM-DDTHH:mm` / `YYYY-MM-DD` strings to UTC instants interpreted in the configured timezone, passes `Z`/offset values through, and rejects garbage (→ 400).
- Admin `formatDate`/`formatDateTime`/`formatRelativeTime` in `admin/src/lib/utils.ts` now delegate to the configured datetime engine (timezone + pattern from settings), replacing the static-locale `Intl` calls that rendered in the viewer's device timezone.
- `PublishScheduler.tsx`: default schedule date and `min` attribute are now wall times in the configured timezone; on submit, wall times convert to UTC ISO via `zonedWallTimeToUtc()` before being sent to the server.
- `APIKeysPage.tsx`: expiry `datetime-local` input converts to UTC ISO before submit.
- Server `scheduling.ts` and `api-keys.ts`: `scheduledAt`, `recurrence.endDate` and `expiresAt` accept `Z`, offset and naive strings (relaxed zod schema mirrored in `openapi-generated.ts`); naive values interpreted via `parseDateTimeInput()` in the configured timezone.
- `TimezoneCombobox.tsx` (searchable timezone picker over `Intl.supportedValuesOf('timeZone')`, UTC first) and `command.tsx` (shadcn Command primitive) in the admin Settings page, plus a live preview line under the date/time trio showing the unsaved form values.
- `t()` now accepts a literal default string (`t('key', 'Default text')`) — type and runtime fallback — completing i18n item 2 (extractor half already existed).

### Changed

- Admin initial locale is now `en` instead of `pt-BR`: `TranslationProvider` default, `LocaleProvider` state and `okcms_locale` fallback, and the `index.html` `lang` attribute. The PT/EN toggle still switches between the two, and returning users keep their stored `okcms_locale` choice.
- `formatDate`, `formatDateTime` and `formatRelativeTime` in `admin/src/lib/utils.ts` now default to the `en` locale instead of `pt-BR`, so dates render in the same language as the rest of the admin UI.
- `SettingsPage.tsx` save success now calls `refreshSettings()` so the global `SettingsProvider` re-fetches and pushes the new timezone/date/time into the configured engine immediately — no page reload required.
- The key extraction scan no longer includes `themes/*/src`: the `locale_strings` catalog serves the admin UI only (core `cms` namespace plus plugin management pages on demand).
- Bumped all package versions to 2.6.3 (root `package.json`, `packages/create-okcms/package.json`, `packages/cms/package.json`, `packages/cms/admin/package.json`).

## [2.6.2] - 2026-12-19

### Fixed

- Removed dead locale-check scripts `compare-locales.mjs` and `check-locale-keys.mjs` (they read `packages/cms/src/server/i18n/locales/en.json` which does not exist; i18n now lives entirely in the database).
- Removed duplicate `packages/cms/plugins/customer-auth/plugin.json` (canonical manifest lives in `packages/plugins/customer-auth/`, which is an internal, non-npm package without `package.json`).
- Removed legacy JSON locale files (`locales/en.json`) from themes blog, default, ecommerce and the theme template; themes now use the database-backed i18n system exclusively.
- Centralized shared helpers (`cn`, `formatDate`, `formatDateTime`, `formatRelativeTime`, `truncate`, `slugify`, `getInitials`, `debounce`, `generateId`, `formatNumber`, `formatCurrency`, `readingTime`) into `packages/cms/src/lib/utils.ts`; `theme-sdk` re-exports from there and `packages/cms/src/index.ts` exports from the core lib. Admin keeps its own local copy unchanged.

### Added

- Created `packages/cms/src/lib/plugin-theme-types.ts` — shared types between `plugin-sdk` and `theme-sdk` (CustomerUser, User, UserData, TranslationMap, FieldRendererProps, FieldRendererComponent, SiteSettings, ThemePageData, ContentPage, MenuData, MenuItemData, SeoData), eliminating direct coupling between SDKs.
- Created `packages/cms/src/lib/db-types.ts` — abstract `DbClient` interface for `PluginAPI` injection, so `plugin-sdk` no longer imports from `server/db`.
- Created `packages/cms/src/theme-sdk/types.ts` — theme types re-exported from `lib/plugin-theme-types.ts` for subpath compatibility.
- Created `packages/cms/src/theme-sdk/cn.ts` — `cn` with `filter(Boolean).join(' ')` (no twMerge), keeping compatibility with `theme-sdk.test.ts`.
- Rewrote `packages/cms/src/theme-sdk/index.ts` — re-exports function-by-function from core lib (no `export *`), removed stubs that threw errors, removed duplicated type definitions.
- Rewrote `packages/cms/src/plugin-sdk/index.ts` — removed `import { db } from '../server/db'`, removed `import { Hono } from 'hono'`, removed `db: typeof db` from `PluginAPI`, removed duplicated type definitions, imports from `lib/plugin-theme-types.ts`.
- Rewrote `packages/cms/src/index.ts` — added stability comments separating public API, utilities, and internal; `SiteSettings` exported from `lib/plugin-theme-types.ts`.
- Added `./lib/utils` subpath to `packages/cms/package.json` exports for direct consumption of core utilities.
- Added `themes/blog` and `themes/ecommerce` to `packages/cms/package.json` files array.
- Added `okcms theme:eject <name>` CLI command in `packages/cms/src/cli/index.ts` — copies a canonical theme into the consumer project.
- Fixed `packages/cms/src/server/modules/public-routes.ts` — `customerAuthMiddleware` now reads `access_token` cookie, verifies it, and loads the customer from `customer_users` table instead of being a no-op.
- Fixed `packages/cms/src/server/modules/ssr.ts` — applies `customerAuthMiddleware` to SSR routes so `pageData.customer` is populated for authenticated customers.
- Fixed `packages/cms/src/server/customer-auth-routes.ts` — generates session IDs with `crypto.randomUUID()` instead of relying on `pgcrypto` default.
- Added `packages/cms/admin/src/env.d.ts` — type declarations for `.svg` and `.css` assets.
- Updated `scripts/sync-version.mjs` — fills `{{okcmsVersion}}` placeholder in `.hbs` templates.
- Rewrote `packages/cms/tests/e2e/customer-auth.spec.ts` and `packages/cms/tests/e2e/theme.spec.ts` — use API-based auth + cookie injection helper for reliable e2e testing of plugin-registered customer auth routes.
- Added `packages/cms/tests/e2e/helpers/auth-helper.ts` — login/register helper that injects session cookies into the browser context.

## [2.6.1] - 2026-12-19

### Fixed

- Customer authentication triplicated across `customer-auth-routes.ts` and both `customer-auth` plugin route files: unified JWT sign/verify, password hashing (argon2 with bcrypt fallback via `utils/password.ts`) and cookie handling (`utils/cookies.ts` / `AUTH_COOKIES`) into shared utils; all three call sites now import from them.
- Duplicate `escapeXml()`/`unescapeXml()` in `modules/seo.ts` and `modules/i18n-service.ts`: extracted into shared `utils/xml.ts`.
- Duplicate `getCsrfToken()` in admin `useCollaboration.ts` and `lib/api.ts`: extracted into shared `admin/src/lib/csrf.ts`.
- Duplicate `findDrizzleConfig()`/`getDatabaseUrl()` across `migrate.ts` and `migrate-or-push.ts`: extracted into shared `scripts/db-util.ts`. Restored inline `findDrizzleConfig()` in both migrate scripts so the published tarball resolves `drizzle.config.ts` correctly (fixes `verify-release` migration failure).
- Duplicate `stopContainer()` in `deploy.ts`: removed in favor of `docker-utils.ts`.
- Duplicate `deactivatePlugin()` wrapper in `cli/index.ts`: removed; the command imports directly from `scripts/deactivate-plugin.ts`.
- Duplicate `loginRateLimit`/`apiRateLimit` instances in `utils/rate-limit.ts`: removed unused ones; `auth.ts` keeps using the shared `loginRateLimit`.
- Duplicate `CustomerUser` type between `plugin-sdk` and `theme-sdk`: `plugin-sdk` now imports from `theme-sdk`.
- Typecheck/lint/test: `verify-release.sh` passes end-to-end (server starts, migrations run, seed data present, i18n catalogs and theme assets respond, browser e2e passes).

### Changed

- Renamed `scripts/migrate-or-push.ts` → `scripts/migrate-run.ts` (it only runs `drizzle-kit migrate`, never `push`). Updated references in `cli/index.ts`, `dev-enhanced.ts` and `db-util.ts`.


### Added

- Database-backed UI i18n catalog: new tables `locale_strings`, `locale_fallback` and `locale_conflicts` (migration `0001_i18n_catalog`), with the core English catalog seeded into `locale_strings` namespace `cms`. `en.json` is no longer read at runtime.
- i18n service with ICU validation/formatting (`@formatjs/icu-messageformat-parser`, `intl-messageformat`), configurable fallback chains, namespace filters (`cms`, `theme.<slug>`, `plugin.<slug>`), memory L1 cache, Redis L2 cache with pub/sub invalidation (`OKCMS_I18N_CACHE_TTL_SECONDS`, `OKCMS_I18N_DISABLE_CACHE`), pagination and XLIFF 1.2 import/export.
- New/extended i18n API: `GET /i18n/translations/:locale` (namespaces, fallback, pagination, 60 req/min rate limit), `GET/POST/PUT /i18n/strings`, `POST /i18n/import`, `GET /i18n/export`, `GET/PUT /i18n/fallbacks`, `POST /i18n/cleanup`, `GET /i18n/conflicts`, `POST /i18n/conflicts/:id/resolve`, `POST /i18n/webhooks/weblate` (token auth, conflict detection), namespace listing. Import/export/edits require `i18n:write` and reject invalid ICU with 400.
- Admin client: ICU MessageFormat rendering, `sessionStorage` catalog cache with `updatedAt`, namespace registration (`registerNamespace`/`getRegisteredNamespaces`) exposed in `OkCMSAdminSDK`, automatic registration of enabled plugins and plugin pages, and generated `LocaleKey` types (`packages/cms/admin/src/i18n/keys.generated.ts`).
- Themes and plugins: `i18nNamespace` in theme/plugin manifests, seed import on theme activation, plugin activation, install and `db:seed`; deactivation/uninstall mark namespace strings obsolete; plugin manifest schema now preserves `i18nNamespace`, `locales`, `permissions` and `entrypoints`. Theme SDK adds `createTranslator`/`formatIcuMessage`; theme `LocaleProvider`s use it.
- i18n CLI: `okcms i18n:extract`, `i18n:validate`, `i18n:types`, `i18n:import`, `i18n:export`, `i18n:migrate-json`, `i18n:cleanup`, `i18n:review-conflicts`, plus `migrate-i18n-json-to-db` script.
- Docs: `docs/i18n-for-theme-plugin-devs.md`; updated `THEME.md`, `PLUGIN.md`, `API.md`, `CLI.md`, `README.md`; `docker-compose.weblate.yml`; scaffold templates `package.json.hbs`, `README.md.hbs`, `.env.example.hbs`; cleaned Polish/Portuguese keys from theme/plugin locale templates and aligned namespace prefixes with placeholders.
- Tests for i18n service helpers, XLIFF round-trip, ICU validation, fallback chains, extraction, migration filtering and theme SDK translator.

### Changed

- `loadTranslationCatalog()` now resolves core, active theme and enabled plugin strings from the database; the duplicate JSON route `modules/i18n-translations.ts` was removed and its `/catalogs` behavior is covered by `/namespaces`.
- Plugin uninstall and theme/plugin deactivation mark translation rows as obsolete instead of leaving them active.
- Admin: new Translations page (`/translations`, permission `i18n:read`) to list/edit strings, add keys, import/export JSON and XLIFF, resolve conflicts, edit fallback chains and clean up namespaces.
- Theme `LocaleProvider`s now set their manifest namespace as `defaultNamespace`, and bundled theme headers use translated labels.

### Fixed

- `0001_i18n_catalog` migration now uses `DROP ... IF EXISTS` for removed content translation tables, so fresh databases migrate cleanly. Added 117 catalog keys (93 previously unresolved admin keys plus 24 keys for the new Translations page).
- Weblate webhook is exempt from CSRF (still token-authenticated); accepts the native Weblate payload (`language`, `component`) to derive locale/namespace and invalidate caches, validates timestamps, and no longer returns UUID 500 errors for malformed string/conflict ids.
- Translation service: fallback chains include `localeFallback` entries and active `locales`; string upserts preserve existing description/context/pluralRule; cleanup purge honors the grace period; export includes untranslated source keys; public namespaces honor the theme manifest `i18nNamespace`; Redis cache retries after a failed initialization.
- Theme activation imports catalogs before activating and returns an error when the import fails, and updates the `active_theme` option; `getSiteSettings` resolves the active theme from the `themes` table. Plugin activation/install and `db:seed` fail loudly on catalog import errors; plugin install copies the plugin files to `plugins/<slug>`.
- Plugin manifest schema preserves extra admin fields (`admin.*`, permissions) and `PluginPageRouter` reads the manifest response correctly and enforces page permissions. Removed invalid `useTranslation()` calls from non-hook component registry helpers.
- Theme/plugin catalogs cleaned of invalid ICU (`{{var}}` converted to `{var}`, invalid audio/plural strings fixed), and template menus remove the non-English `pt-BR` locale entry.
- CLI `i18n:migrate-json` exits non-zero when no JSON catalog is found; removed unused `OKCMS_I18N_NAMESPACES_PRELOAD` and `OKCMS_WEBLATE_AUTO_SYNC` variables from env/docs; added `OTEL_SERVICE_VERSION` to the base scaffold `.env.example.hbs`.
- Updated OpenAPI contract (removed `/i18n/catalogs`, added all i18n admin routes) and API docs (removed stale `/i18n/content/*` endpoints); release verification now checks seeded i18n catalogs, the public merged catalog and the CSRF-exempt webhook route.

### Added

- Distributed tracing with OpenTelemetry, opt-in through `OKCMS_TRACING_ENABLED=true`. OTLP/HTTP export (`http/protobuf` default, `http/json` supported) with configurable service resource, headers, timeout, bounded span queue and sampling (`OTEL_TRACES_SAMPLER` / `OTEL_TRACES_SAMPLER_ARG`); failed and slow traces are always exported. OpenTelemetry dependencies are declared in `@oktis-works/okcms` so npm consumers receive them.
- Trace propagation and spans across HTTP requests and middleware (auth, CSRF, rate limit, audit), SSR/theme rendering and dev proxies, static/theme/sitemap serving, PostgreSQL queries (application pool, raw clients and pg-boss pool), pg-boss producer/consumer jobs (on-demand, delayed and cron), webhooks, mail, SEO pings, storage drivers, Redis collaboration calls, collaboration WebSocket upgrades/open/close/auto-persist, plugin hooks/load/install/build and customer/public plugin routes.
- Structured logs now include top-level `trace_id`, `span_id` and `trace_flags` fields, promote `requestId`/`userId`/`ip`/`userAgent`, and redact tokens, API keys, cookies, passwords, e-mail addresses and payloads from `contextData` and error messages.
- Prometheus metrics for jobs, outbound requests, database queries and WebSocket events; HTTP route labels now use normalized route templates.
- `otel-collector-config.yaml` and an optional `otel-collector` service (`--profile tracing`) in `docker-compose.yml`; tracing variables documented in `.env.example` and `README.md`. The same collector service, environment variables and documentation are included in the `create-okcms` base scaffold (`otel-collector-config.yaml`, `docker-compose.yml.hbs`, `.env.example.hbs`, `README.md.hbs`).
- Unit tests for traceparent validation, route normalization, redaction, parent/child spans, error sampling, log correlation and outbound context propagation.

### Changed

- Updated `FUTURE_DISTRIBUTED_TRACING_PLAN.md` with the full coverage assessment and the 2.6.0 implementation status.

## [2.5.4] - 2026-12-18

### Added

- Field Group config can now hide default ContentPage fields (`excerpt`, `body`, `featuredImage`, `terms`, `author`, `dates`, `seo`) per group via checkboxes in the Admin Field Group Editor. The list of hidable fields is extensible by plugins through the `GET /api/v1/field-groups/hidden-default-fields` endpoint (plugins register entries via `configSchema.hidableDefaultFields` on field type extensions).
- `field_type_groups.hidden_default_fields` column (text array) stored per field group and returned by the field group get/resolve APIs.
- Server-side async resolution of field types that need lookups: `image`, `gallery`, `relationship`, `post_object`, `taxonomy`, `taxonomy_term` and `link`. Resolved values are delivered in `page.fields[groupKey][fieldName]` (image/gallery as `{id, url, altText}` or URL string per `returnFormat`; relationship/post_object as content cards `{id, title, slug, excerpt, contentType, featuredImage, publishedAt, author, terms, fields}`; taxonomy as `{id, name, slug, taxonomy, description, postCount}`; link as `{url, title, target}` or URL string). Relationship resolution is depth-limited (max 5) to avoid cycles.
- `page.listing` (title, description, items, pagination) and `page.search` (query, results, totalResults, currentPage, totalPages) replace synthetic `body` view models on archive and search pages. `/search?q=...` now renders server-side with the same content cards used by relationships.
- Shared TipTap renderer (`renderTipTap`) in each theme (`src/lib/renderTipTap.tsx`) converts the TipTap `body` document to safe HTML for SSR.

### Changed

- Unified data contract: `title`, `slug`, `excerpt`, `body` (TipTap only), `featuredImage`, `terms`, `author`, dates and SEO remain fixed on `ContentPage`. All theme presentation/business data (price, SKU, stock, gallery, description, hero, featured products/posts, categories, series, reading time, …) now lives in `page.fields[groupKey][fieldName]`.
- `ecommerce/Product` reads `page.title`, `page.featuredImage`, `page.terms` and `page.fields.theme_ecommerce_product` (price, SKU, stock, description, gallery); the invented `page.name`, `page.price`, `page.sku`, `page.image`, `page.gallery`, `page.category`, `page.stock` are gone.
- `ecommerce`/`default`/`blog` Archive and Search read `page.listing` / `page.search` instead of `body.products` / `body.posts`.
- `default`/`blog`/`ecommerce` Post and Page render `page.body` as TipTap (previously empty or missing).
- Admin `DynamicFields` now renders `image`, `gallery`, `relationship`, `post_object`, `taxonomy`, `taxonomy_term`, `link` and `icon_picker` with their dedicated editors instead of attempting to load a plugin bundle.
- Seeds write theme data to `content_meta` keyed by field group key (`theme_default_home`, `theme_blog_home`, `theme_blog_post`, `theme_ecommerce_home`, `theme_ecommerce_product`); `body` stores only the TipTap document. Existing non-TipTap `body` view models are preserved on re-seed; missing `Best Practices` series term and series term descriptions are created.

### Fixed

- Unified taxonomy: field builder `taxonomy` fields now read/write through `contentTerms` (single source of truth) instead of storing raw text in `content.meta`. Respects `saveTerms`, `loadTerms`, `addTerm`, `fieldType` and `multiple` flags. Added server-side validation that term IDs exist and belong to the configured taxonomy.
- `default/Archive` accessed `post.terms.length` on archive items that had no `terms` (items now come from resolved content cards with `terms`).
- `ecommerce/Product` rendered invalid price (`formatPrice(undefined)`) and empty name/SKU/stock because it read non-existent `page.*` properties.
- All 35 field types now have 100% end-to-end coverage: `rich_text` and `checkbox_group` registered in `FIELD_REGISTRY`; `file`, `taxonomy`, `taxonomy_term` and `icon_picker` added to the `FieldRenderer` dispatcher with dedicated editor components (`FileField`, `TaxonomyField`, `IconPickerField`); `date_picker`, `date_time_picker`, `time_picker` and `color_picker` now receive server-side validation and default-value resolution in the field-type merger.
- Cleaned `packages/cms/src/server/i18n/locales/en.json`: removed 1167 unused locale keys (Portuguese keys, empty nested `""` objects, URL/email fragments like `admin@okcms`, `https://meusite`, `seu@email`, and the `Entrando`/`Enviando`/`Obrig`/`Redefinindo` blocks) that were not referenced by any `t()` call in the admin or server. Only the 871 keys actually called by the admin remain, all in English camelCase.
- Removed content translation system entirely: CMS now handles UI translation only (`t('key')` for buttons, labels, admin and theme messages). Content editorial translation (posts, pages, products, etc.) is the responsibility of the CMS consumer. Deleted routes `/content/:id/translations`, `/content/:id/translate`, `/i18n/content/*`; removed `translation_of` column and related indexes/constraints from `content` table; deleted `useTranslations` hook, `TranslationsPage`, `TranslationsTab` component, and all related references from `page-data.ts`, `theme-sdk`, `admin-sdk`, and `App.tsx`. Updated `openapi-generated.ts` accordingly.


## [2.5.3] - 2026-12-18

### Added

- Every React theme (`default`, `blog`, `ecommerce`) now uses `react-router-dom` (`BrowserRouter` on the client, `StaticRouter` on the server) and `react-helmet-async` for SEO tags, with both dependencies added to the theme packages and scaffold root.
- Themes now follow a standard React + Vite layout: `index.html`, `src/main.tsx`, `src/entry-server.tsx`, `src/entry-client.tsx` (alias), and a body-only `src/App.tsx`.
- `okcms theme:create` now scaffolds a complete React + Vite theme with Router and Helmet.

### Changed

- In development the main server proxies `/themes/*` and page requests to the theme Vite dev server, so Tailwind CSS, modules and HMR work without a manual build.
- Production theme assets are resolved from `dist/themes/<theme>/`; raw source CSS is no longer served.
- `okcms build` builds project themes into `dist/themes/<theme>/`.
- `blog` and `ecommerce` themes now use the current `theme.json` format and Tailwind 4 PostCSS config.
- Distinct visual identity for the bundled themes: `default` uses an institutional blue/navy layout, `blog` uses a serif editorial paper/terracotta design, and `ecommerce` uses an emerald/amber storefront with product cards and trust badges.
- `THEME.md` now includes a dedicated section with dependency and usage rules for `react-router-dom` and `react-helmet-async`.
- Scaffold documentation is now single-source: `THEME.md`, `PLUGIN.md` and `API.md` are mirrored only into `create-okcms/src/templates/base/`, and `sync-docs` removes copies from other template folders. Removed the unused legacy `packages/create-okcms/template/` folder. `create-okcms` now skips optional template override directories when they do not exist.

### Fixed

- `App.tsx` in `blog` and `ecommerce` no longer renders `<html>`, `<head>` or `<body>` inside JSX.
- `Link` components in `blog` and `ecommerce` use `to` instead of `href`.
- Missing imports in the default theme (`MetaFieldsTable`, `ChevronLeft`, `ChevronRight`) and theme type errors.
- `db:seed` now detects the project template from `themes/` (or `--template`), creates a real home page and template content (posts/products/taxonomies), and connects it through `home_page_id`; `/` renders the home template instead of the generic page template.
- Route resolution now supports nested content URLs (`/blog/<slug>`, `/shop/<slug>`, `/post/<slug>`, `/product/<slug>`), archive aliases (`/blog` → `post`, `/shop` → `product`), taxonomy term archives (`/category/<term>`, `/post/category/<term>`) and query-based pagination; archive pages include item terms and pagination.
- Theme entries now register canonical routes in `src/routes.tsx` (React Router) for SSR and client hydration; internal pagination and breadcrumb links use `Link`.
- `okcms theme:create` copies the complete template tree (including `renderMetaFields.tsx`, `vite-env.d.ts`, `routes.tsx` and all 14 locales) and uses current tsconfig/Vite/manifest config.
- Theme builds are now fatal on SSR/client/stylesheet errors, production loads only built theme entries, and `create-okcms` no longer ships theme `dist/` or `node_modules/`.
- `minimal` is now a current headless marker theme (`apiVersion: 2`, `headless: true`); minimal scaffolds copy it, and dev/build/server handle headless projects and missing `themes/` directories (API + Admin work, public pages return 404).
- `THEME.md` dependency versions updated to the current theme packages (`react-router-dom ^7.18.8`, `react-helmet-async ^3.2.0`) with route and headless notes.

### Removed

- Duplicate legacy theme copies under `packages/cms/src/scripts/templates/theme-*` and `packages/create-okcms/src/templates/themes/`.

## [2.5.2] - 2026-12-17

### Changed

- Substituído `drizzle-kit push` por `drizzle-kit migrate` no fluxo de banco (`okcms migrate`, `dev` e `dev:all`). O `drizzle-kit migrate` funciona em banco vazio e existente sem avisos destrutivos (`DROP TABLE` / `DROP COLUMN`).
- Adicionado `migrate-or-push.ts` que encadeia o build do schema (`dist/`) antes de aplicar as migrations, conforme exigido pelo `drizzle.config.ts`.
- Criação da baseline inicial `0000_baseline_initial.sql` e redefinição do `_journal.xml` registrando apenas a baseline como aplicada. As migrations antigas `0000`–`0010` foram removidas do diretório (mantidas como histórico).

## [2.5.1] - 2026-12-17

### Fixed

- `customerAuthMiddleware` no longer forces admin tables (`users`, `sessions`) on every public request. It is now a safe no-op when no customer auth is configured; plugins register it explicitly via `registerPublicRoute({ middlewares: [customerAuthMiddleware] })`.
- Added `customer_users`, `customer_sessions`, `customer_password_reset_tokens` tables + migration `0010_customer_auth.sql` for plugin-driven customer auth (e-commerce, membership sites).
- Added `@okcms/plugin-customer-auth` reference plugin demonstrating `/customer/login`, `/customer/register`, `/customer/refresh`, `/customer/logout`, `/customer/forgot-password`, `/customer/reset-password` routes registered via `registerPublicRoute`.
- Themes now follow single source of truth: `packages/cms/themes/<theme>/` is canonical; `create-okcms` copies from there during scaffold. Removed duplicate copies in `create-okcms/themes/` and `cms/src/scripts/templates/theme/src/`.
- Collaboration (Yjs) now persists documents to Redis (`ioredis`) for cross-instance sync, with TTL cleanup and local in-memory cache fallback.
- Admin SDK reorganized with complete hook exports (`useAuth`, `useSettings`, `useContentTypes`, `useTranslation`, `useDraftMode`, `useCollaboration`, `usePreview`, `useScheduling`, `useToast`, `useModal`, `useConfirm`, `useApiClient`) and component registry exports.
- Added 14 admin field type editor components: `TextField`, `TextareaField`, `RichTextField`, `ImageField`, `GalleryField`, `RelationshipField`, `RepeaterField`, `FlexibleContentField`, `GroupField`, `SelectField`, `DatePickerField`, `ColorPickerField`, `CodeField`, `LinkField`, plus `FieldRenderer` dispatcher and `ConditionalLogic`.
- Added Playwright E2E test suite (`packages/cms/tests/e2e/`) covering customer auth, theme SSR rendering, and public content.

### Removed

- Duplicate theme copies: `packages/create-okcms/themes/default/` and `packages/cms/src/scripts/templates/theme/src/` (code drift risk).

## [2.5.0] - 2026-12-17

### Added

- Plugin field types now support `valueSchema` (JSON Schema Draft 2020-12) for value validation, `version`, `supportsChildren`, `maxNestingDepth`, and stable `adminComponentId` alongside `configSchema`.
- `GET /api/v1/field-groups/types/list` lists all field types (core + plugins) for the Field Group Builder.
- Field Group Builder in the Admin displays plugin-provided field types with category, label, icon, and plugin state.
- `field_type_extensions` table gains `value_schema`, `version`, `supports_children`, `max_nesting_depth`, and `admin_component_id` columns.
- Plugin registry validates field type contract (`configSchema`, `valueSchema` as plain JSON objects) at registration time.
- **Template-specific themes**: `theme-default` (institutional), `theme-blog` (editorial), `theme-ecommerce` (product catalog + SSR cart UI), `theme-minimal` (headless, no public theme).
- **Template-specific seeds**: English content for default (institutional pages), blog (editorial posts, categories, series), ecommerce (products, categories, promotions), minimal (minimal data only).
- `seed.ts` accepts `--template` flag to run template-specific seeders.
- `create-okcms` maps template → theme and applies the correct theme + seed on project creation.
- Smart `migrate-or-push` wrapper: uses `drizzle-kit push` on empty databases and `drizzle-kit migrate` on existing ones, with destructive-safety layer (pg_dump backup prompt before DROP TABLE/COLUMN).

### Removed

- **Blocks system removed entirely** (breaking change, no compatibility layer):
  - `blocks` table dropped via destructive migration `0008_drop_blocks.sql`; old Block data is discarded without portability.
  - `packages/cms/src/server/modules/blocks.ts` (CRUD + reorder) and `/api/v1/blocks` routes removed.
  - `BlockQuery`, `BlockRequest`, `BlockUpdateRequest`, `BlockReorderRequest` schemas and `/blocks` paths removed from OpenAPI.
  - Admin: `BlocksEditor.tsx`, `blocks/registry.ts`, `blocks/core-blocks.ts`, `useBlockRegistry.ts`, `registerBlock` from Admin SDK, `BlocksEditor` section from `ContentEditPage.tsx`.
  - `packages/cms/src/blocks/registry.ts` (`BlockRegistry`, `registerPluginBlock`, `registerThemeBlock`, `getBlockRenderer`, `createBlockFromFieldType`).
  - `Block`, `registerBlocks`, `BlockData` removed from `theme-sdk`; `registerBlocks` reexport removed from `src/index.ts`.
  - Theme default: `BlocksArea.tsx`, `BlockRenderer.tsx`, `blocks/registry.ts`, `blocks/core-blocks.tsx`; `blocks` prop removed from all templates; `entry-client.tsx`/`entry-server.tsx` no longer import core blocks.
  - Scaffold `create-theme.ts` and theme templates no longer copy `BlockRenderer.tsx`/`BlocksArea.tsx`.
- `block` location-rule parameter removed from Field Groups location rules.

### Changed

- `CollaborativeEditor` moved from `components/blocks/` to `components/collaboration/` (preserves collaboration/rich text, not Blocks data).
- `field_type_extensions` now stores `value_schema` and `admin_component_id`; `registerFieldType` in plugin SDK requires `valueSchema` and `adminComponentId`.
- `DynamicFields` resolves plugin field components via `pluginSlug:fieldType` key; bundles load on field-type registration (not only on slots).
- Field Group Builder merges core types (35) with plugin types from the backend.
- `page.fields` remains the sole public contract for themes; `blocks` removed from `PageData`/`ThemePageData`.

### Fixed

- OpenAPI no longer exposes `/api/v1/blocks` paths or Block schemas.
- Theme SDK tests no longer reference removed `registerBlocks`.


### Added

- Database-backed content edit locks with automatic expiry and conflict protection.
- Administrator toggle for real-time collaboration.
- Prometheus-compatible HTTP metrics endpoint.
- Dead-letter persistence and manual retry for exhausted webhook deliveries.
- Bulk content, media, and user actions with advanced list filters.
- OpenAPI contract endpoint, database readiness health check, request tracing headers, and configurable API cache headers.
- OpenAPI now generates the complete v1 route contract from Zod 4 schemas, including all mounted operations, parameters, request bodies, reusable errors, and security schemes.
- DataLoader utility for request-scoped relation batching and global admin navigation shortcuts.
- Plugin and theme development tutorials plus bundle-size and accessibility CI checks.
- Future distributed tracing implementation plan with OpenTelemetry architecture and rollout criteria.
- Future plan for removing the parallel Blocks system and providing generic automatic rendering and value-schema validation for plugin fields.
- Baseline production browser security headers with configurable CSP.
- ADRs and a migration guide for plugin pages, SSR preview, collaboration and content locks.

### Changed

- README now clearly states that the project is still in testing and should be used at the user's own risk.
- TipTap collaborative editing now binds to the shared Yjs document.
- Plugin manifests are fully validated during installation.
- Plugin builds fail when declared admin pages are missing from the generated bundle.
- Media thumbnail jobs generate stored WebP variants with Sharp.
- Webhook test jobs accept both legacy and canonical payload keys and preserve delivery payloads for retries.
- API and scaffold documentation now describe bulk endpoints, dead-letter operations, and versioning.

## [2.4.2] - 2026-12-16

### Fixed
- **Field Groups portability gap**: Added `GET /api/v1/field-groups/:id/fields` endpoint to retrieve the full field tree (subfields, layouts, choices) from normalized tables for a field group.
- Exported `buildFieldTree()` from `field-groups.ts` for reuse across routes and tests.
- Added `field-groups.test.ts` covering `buildFieldTree()` with top-level fields, choices, subfields (group/repeater), and flexible_content layouts.

## [2.4.1] - 2026-12-16

### Fixed
- **Transacional seed**: `db:seed` now runs inside a single database transaction with per-record upserts (`onConflictDoNothing`). A failure or interruption rolls back everything, so the database no longer keeps a partial seed (for example an admin user without `post`/`page`).
- **Marker-based `--if-empty`**: the seed writes the `seed.version` option at the end of the transaction and only skips when the marker matches the package version. Older databases without the marker run the idempotent seed and restore missing content types.
- **`dev`/`dev:all` always ensure the seed**: the idempotent seed runs on every start (without `--if-empty`) and stops the boot when it fails. Both commands call this package's own CLI entry with `bun` instead of a remote `bunx okcms` lookup.
- **Explicit `.env` and port checks in `dev:all`**: variables from the project `.env` are passed to child processes. Ports already in use (for example `5432`/`6379` owned by another container) fail with a clear message before `docker compose up`, and healthy containers of the same compose project are reused.
- **Release gate checks seeded data**: `scripts/verify-release.sh` now verifies `post`, `page`, the admin user and the `seed.version` marker after `dev:all`.
- **Media upload**: registered the built-in `local` storage driver at boot and when applying `media.storage` settings, so uploads no longer fail with `Storage driver not found: local`. Fixed `getClientIp` losing its `this` when called with a Hono request. Added migration `0005_media_drop_file_path` to drop the legacy `media.file_path` column and widen `media.filename` to 500 characters, matching the schema.
- **Admin toasts**: removed the `useTranslation` hook call from the toast reducer, which caused React error #321 whenever a toast was shown.
- **Admin auth requests**: the session refresh is now shared across concurrent 401 responses, retried once, and skipped on login/register pages; `useAuth` no longer calls `/auth/me` on those pages and the header notifications query waits for the signed-in user.
- **Field Groups page opens the new builder**: `/admin/field-groups` now sends "Add New" to `/admin/field-groups/new` and "Edit" to `/admin/field-groups/:uuid` instead of opening the legacy modal. The `FieldGroupEditor` now supports creating a group (POST `/api/v1/field-groups`, starting on the Settings tab, then redirecting to the new group URL) and its back/cancel navigation uses the `/field-groups` route under the `/admin` basename.

## [2.4.0] - 2026-12-15

### Added
- **Field Group Builder completo (inspirado no ACF Free + PRO)**: nova página individual de edição em `/admin/field-groups/[uuid]` com abas Fields, Settings e Location Rules.
- **35 tipos de campo** organizados em 6 categorias (Basic, Choice, Content, jQuery, Relational, Layout), cada um com configurações específicas e schema de validação (Zod), acessíveis via Field Registry central.
- **Configurações comuns** de todos os campos: General, Validation, Presentation e Conditional Logic (operadores eq/neq/contains/does not contain/gt/lt/empty/not empty, combinações AND/OR).
- **Subfields e campos aninhados**: Group, Repeater e Flexible Content aceitam subfields com configuração independente; Flexible Content permite vários layouts com campos próprios.
- **Drag and drop completo e persistente**: reordenação de fields principais, subfields, layouts e choices por arrastar e soltar, com IDs estáveis (UUID), ordenação por escopo (`sort_order`), reindexação automática, movimentação entre contêineres compatíveis, validação de ciclo/hierarquia, persistência transacional com rollback e suporte a teclado/touch.
- **Location Rules expandidas**: regras de exibição do grupo (Post, Page, User, Taxonomy, Other) com combinações AND/OR, integradas ao endpoint de resolução existente.
- **Settings do grupo**: General (nome, slug, chave, posição, estilo, ativo, descrição) e Presentation.
- **CRUD de fields/subfields/layouts/choices**: criação, edição, duplicação, exclusão e reordenação, com validação de nomes duplicados no mesmo escopo e prevenção de ciclos na hierarquia.
- **Modelo de dados normalizado**: novas tabelas `field_group_fields`, `field_group_field_layouts` e `field_group_field_choices` com migração `0004` que preserva os fields existentes (backfill do JSONB plano) e remove completamente a coluna `fields` (corte limpo total, zero retrocompatibilidade).
- **Leitura normalizada em todo o fluxo**: SSR (`page-data.ts` → `resolveFieldTypeGroupsForContent`) e endpoint `GET /api/v1/field-groups/resolve/:contentId` agora lêem das tabelas normalizadas (`field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`) em vez do JSONB legado `fields`.
- **field-type-merger consumindo estruturas resolvidas**: `resolveFieldValue()` itera sobre `subfields`, `layouts` e `choices` resolvidos pelo SSR em vez de `config.subFields`, `config.layouts` e `config.options.choices` do JSONB.
- **DynamicFields.tsx com estrutura aninhada**: renderiza `choices[]` ordenadas, `subfields[]` de Group/Repeater e `layouts[]` do Flexible Content com recursão completa.
- **Biblioteca de drag and drop**: `@dnd-kit` (única dependência nova).
- **Testes**: unitários do Field Registry (35 tipos, categorias, subfields) e da lógica de reordenação.
- **i18n**: novas chaves de tradução em `en.json` e `pt-BR.json`.

### Fixed
- **Field Builder stability and persistence**: refactored `SortableList`/`DragHandle` to avoid hooks inside loops, use `SortableContext` with keyboard sorting, and expose drag listeners only through the handle; top-level field properties now persist to their columns and validation limits sync with `validation`; choices use UUIDs; conditional logic lists available fields and persists canonical operators compatible with the content editor.
- **Field tree runtime sync**: duplicate now clones nested subfields/layouts recursively in the same scope, `GET /field-groups/:id` only loads choices for fields in the group, saves validate nested field types against `field_type_extensions`, and `FieldSettings` strings are in English.
- **Plugin field types**: `registerFieldType` from plugin `onLoad` now persists the extension in `field_type_extensions`, and renderer/field config keys for min/max rows and layouts are aligned between admin and server.
- **Layout fields no SSR e no editor**: `resolveFieldGroupTree()` fetches layout children with the parent flexible field id and `buildFieldTree()` no longer duplicates layout fields as subfields.
- **Schema drift**: removed the dropped `fields` column from the Drizzle `fieldTypeGroups` table and added the missing cascade FK for layout parent fields in migration 0004.
- **Stable UUIDs on save**: saving a field group now preserves field, choice and layout ids; field deletion and duplication handle layouts and nested subfields recursively.
- **Admin Field Groups page**: edit, duplicate and preview now load the full normalized field tree, preventing saves that wiped fields.
- **Content editor meta contract**: `DynamicFields` now writes meta under the group key (`{ [group.key]: { [fieldName]: value } }`) matching SSR `page.fields[groupKey][fieldName]`, and renders choices, group, repeater and flexible content recursively.
- **Theme SDK field renderers**: added `registerFieldRenderer`/`getFieldRenderer` for client-side renderers of plugin field types.
- **CI typecheck**: added `@testing-library/jest-dom/vitest` types to the admin test setup.
- **Locale sync**: added the missing `fieldGroups` keys to 12 server locales, added `validation.titleRequired` and `validation.typeRequired` to `en`/`pt-BR`, removed duplicate `fieldGroups` keys from `en`/`pt-BR`, and fixed invalid JSON in the plugin and theme template `en` locale files.
- **Field builder sweep**: top-level reorder no longer triggers an immediate API call that could discard unsaved changes, new nested fields receive correct `sortOrder`, duplicated fields get unique names, full-tree saves validate duplicate field names per scope, individual field updates preserve choice IDs, and new fields preserve choice/layout IDs when supplied.
- **Docs, diagram and migration metadata**: updated the Field Groups API reference (including field CRUD, duplicate and reorder endpoints), the field API section in `FUNCIONALIDADES.md`, the database diagram for the normalized field tables, and added the missing `0004_snapshot.json` Drizzle snapshot so future `drizzle-kit generate` runs diff against the normalized schema.

### Changed
- Página `/admin/field-groups` mantida; rota `/admin/field-groups/:uuid` adicionada ao roteador do admin.
- Seed de tipos de campo atualizado para as 35 categorias do ACF (mantida retrocompatibilidade com tipos existentes).
- Remoção de legados (corte limpo): coluna JSONB `fields` de `field_type_groups` removida completamente; `config.subFields`, `config.layouts` e `config.options.choices` substituídos por relações nas tabelas normalizadas.

## [2.3.1] - 2026-12-15

### Fixed
- **PostgreSQL connection validation**: `okcms update` and `okcms migrate` now validate database connectivity before running migrations, preventing silent failures when PostgreSQL is not running
- **Migration error handling**: Fixed `drizzle-kit migrate` exit code 1 with empty stderr being treated as error instead of "no pending migrations" - now correctly detects and handles this case
- **Container port mismatch**: Automatic detection and fix when Docker container maps port 5432 to different host port than DATABASE_URL specifies

### Added
- **Pre-migration validation**: New validation step checks TCP connectivity, PostgreSQL authentication, and container status before attempting migrations
- **Interactive recovery flow**: When connection fails, `okcms update` offers contextual options:
  - Start/stop existing PostgreSQL containers
  - Create new PostgreSQL container with sensible defaults
  - Auto-fix DATABASE_URL port mismatch
  - Switch to external managed database (RDS, Supabase, Neon, etc.)
- **New CLI flags**:
  - `--skip-validation` / `--no-db-check` - Skip connection validation (legacy behavior)
  - `--non-interactive` - Fail fast without prompts (CI/CD)
  - `--db-url <url>` - Override DATABASE_URL for single command
- **New command**: `okcms db:check` - Validate PostgreSQL connection without running migrations
- **Docker utilities**: Full container lifecycle management (find, start, stop, create, logs, port inspection)
- **Smart defaults**: Auto-creates `okcms-postgres` container with healthchecks, restart policy, and named volume

### Changed
- `okcms migrate` now validates connection by default (use `--skip-validation` to disable)
- `okcms update` validates database connection before running migrations
- Improved error messages with actionable suggestions instead of generic "connection refused"
- Migration script handles empty stderr exit code 1 as "already up to date"

## [2.3.0] - 2026-12-15

### Added
- Plugin admin pages: full-page routes at `/plugins/{slug}/{pageSlug}` with sidebar integration
- `PluginPageRouter` component for dynamic plugin page rendering with lazy bundle loading
- `adminPages` export in plugin admin bundles for declaring page components
- `admin.sidebar.pages[]` in plugin manifest for declarative page definition
- Permission guards per plugin page (granular, defined in manifest)
- Error fallbacks for bundle load failures and missing pages
- Plugin sidebar pages injected into admin navigation after "Plugins" menu

### Changed
- Admin sidebar now injects plugin pages from `manifest.admin.sidebar.pages`
- `loadPluginAdminBundle` and `getPluginAdminPages` exported from component-registry
- Plugin admin template includes `adminPages` export example

### Fixed
- Build warns if plugin defines sidebar pages but omits adminPages export
- Plugin detail endpoint `/api/v1/plugins/:id` now accepts both UUID id and unique slug for lookup (fixes PluginPageRouter manifest fetch)

## [2.2.2] - 2026-12-15

### Added
- Root entry point `src/index.ts` for `@oktis-works/okcms` bare import (`import * as okcms from '@oktis-works/okcms'`), exporting server API (`app`, `start`, `authMiddleware`), plugin SDK, and theme SDK.
- Admin SDK type contract `packages/cms/admin/src/admin-sdk-types.ts` documenting the `OkCMSAdminSDK` global interface for plugin developers.

### Fixed
- Broken imports in theme scaffold templates: `Post.tsx`, `Home.tsx`, `Page.tsx` now correctly import `BlocksArea` from `./BlocksArea` instead of `./components/BlocksArea`.
- Portuguese text remnants in `install-plugin.ts` and `dev-enhanced.ts` translated to English.
- GitHub Actions publish workflow: updated `softprops/action-gh-release` from v1 to v2 (Node 20 deprecation fix).
- TypeScript config: restored proper exclusions so root typecheck and admin-sdk typecheck both pass independently.
- Theme SDK re-exports: removed non-existent `Theme` type from root index exports.

### Changed
- Root `tsconfig.json` and `tsconfig.admin-sdk.json` properly separate concerns — root config excludes `src/admin-sdk` and `admin/`, while admin-sdk config handles its own declaration emit.
- `build.ts` explicitly documents that `tsc` emits the root entry point (`dist/index.js` + `dist/index.d.ts`).

## [2.2.1] - 2026-12-15

### Added
- CLI: new `okcms update` command. Updates all project packages (dependencies and devDependencies) to the latest version compatible with the `package.json` ranges, then applies pending database migrations. Use `--check` to only report outdated packages, `--skip-migrate` to skip migrations, `--dry-run` to preview without executing. Exposed in generated projects as `bun run update` (`"update": "okcms update"` in the scaffolded `package.json`).
- CLI: `okcms dev` and `okcms dev:all` now accept `--skip-jobs` and `--skip-sitemaps` to skip job scheduler startup and initial sitemap generation, speeding up server readiness.
- Server: `startJobs` (pg-boss) and `ensureSitemaps` now initialize in the background after `Bun.serve`, so `/health` responds immediately. Boot timing is logged per stage (`server.timing`).

## [2.2.0] - 2026-12-14

### Added
- Admin: new `/admin/profile` page. The signed-in user can change name, avatar URL, language and timezone, and change their own password. New endpoints `PATCH /api/v1/auth/me` and `POST /api/v1/auth/me/password` back it
- Admin: the content editor now registers the five core block types (hero, content, two-column, gallery, cta), so the block picker is no longer empty. `registerBlock` is exported in `OkCMSAdminSDK` for plugins
- API: `PUT` and `DELETE /api/v1/i18n/content/:id/translations/:locale` update and remove one translation
- API: `POST /api/v1/scheduling/:id/cancel` cancels a pending or processing scheduled action
- API: `GET /api/v1/blocks/:id` and `GET /api/v1/revisions/content/revisions/:id/diff`
- API: `GET /api/v1/taxonomies?type=<slug>` filters taxonomies by slug, used by the sidebar Categories and Tags links
- Webhooks: `user.created`, `user.updated`, `user.deleted`, `user.login`, `media.uploaded`, `media.deleted`, `comment.created`, `comment.approved`, `comment.spam`, `comment.trashed`, `settings.updated`, `theme.activated`, `plugin.activated` and `plugin.deactivated` are now emitted. Before this change only `content.*` events were delivered
- Admin: sidebar items are filtered by the user's permissions, and Revisions plus every Settings tab have a menu entry
- Migration `0003_default_locale_en` sets the `users.locale` and `content.locale` defaults to `en`
- Admin: the sidebar now builds one menu per content type from the API. Each menu holds the type listing, "New <item>", the taxonomies attached to that type and the type settings. `/admin/content` redirects to the first type, and old `/admin/content/create/:typeId` links redirect to the matching type's new-item page
- API: `GET /api/v1/content/types/list` now returns the taxonomies attached to each type
- API: `GET /api/v1/content/types/:id/taxonomies` lists the taxonomies attached to a content type
- Admin: `/admin/content-types/new` and `/admin/content-types/:id` replace the single content-types page. The edit view attaches or detaches taxonomies through the existing attach/detach endpoints
- Admin: `/admin/content/type/:typeSlug/taxonomy/:taxonomySlug` edits the terms of one taxonomy from its content type menu
- Admin: brand assets `logo-horizontal.svg` and `logo-square.svg`, plus the square mark as the favicon. The sidebar and the header show the horizontal logo in place of the "OkCMS" text, and the sign-in, register, forgot-password and reset-password pages show the square mark
- Admin: the login heading uses `auth.signInTitle` in all 14 locales
- Admin: `admin-favicon.svg` is the admin-only favicon. `public/favicon.svg` keeps the theme icon, so activating a theme does not change the admin tab icon

### Changed
- i18n: all 14 locale files are now nested JSON with the same 1920 keys. The 903 flat dotted keys were merged into their sections, 13 duplicate keys were removed, and 5 junk entries whose key was a Portuguese sentence were deleted
- i18n: the theme catalog falls back to the theme's `en.json` when it has no file for the active locale, so a theme never shows raw keys
- Admin: `tr()` was removed. Notification titles and every other string now go through `t()`
- Admin: sidebar links with a query string (`/taxonomies?type=tag`, `/settings?tab=seo`) now open the requested view and highlight only that item
- Docs: `API.md` matches the code again (31 endpoints had a wrong path or method). The four scaffold templates carry the same file
- Admin: the content listing and the editor are scoped to a type. `/admin/content/type/:typeSlug` lists only that type, the editor shows the type as a fixed badge instead of a selector, and the term pickers only offer the taxonomies attached to the type
- Admin: the sidebar item body navigates to its page and the chevron opens the children. "Settings" opens `/admin/settings?tab=general`
- Admin: `/admin/taxonomies` only registers taxonomy types (create, edit, delete). Terms moved to the per-type taxonomy page
- API: `GET /api/v1/content?contentType=` accepts the type id or slug
- Admin: new design tokens from the brand palette (gold `#D0A445`, deep gold `#8C681A`, sand `#E8CD92`, cream `#F8F4E8`, ink `#090909`). Light mode uses deep gold for primary and cream surfaces; dark mode uses warm near-black surfaces and bright gold for primary. Brand tokens `--brand-*` are available for future components
- Admin: auth pages use `bg-background` instead of hardcoded gray, the dashboard stat tiles follow the gold ramp (published, drafts and pending keep green, yellow and red), and the collaboration and scheduler surfaces use `muted` tokens
- Admin: the header shows the logo only below `lg`; on desktop the sidebar already carries it

### Fixed
- Admin: the content type filter sent a slug while the API expected a UUID, so filtering a listing by type returned no rows. The list now sends the type id
- Admin: the content type filter options were hardcoded to `post` and `page`. They come from the API
- Admin: the taxonomy dialogs showed hardcoded English and Portuguese strings (`Saving...`, a delete sentence). They use `t()` keys now
- Admin: `/admin/collaboration` called `/collaboration/sessions` without the `/api/v1` prefix and read `response.data` instead of `response.data.sessions`, so the page always failed
- Admin: revoking a preview token called `DELETE /api/v1/preview-tokens/:id`; the route is `DELETE /api/v1/content/preview-tokens/:id`
- Admin: 8 sidebar labels rendered as raw keys (`nav.content.list`, `nav.content.types`, `nav.content.create`, `nav.content.categories`, `nav.content.tags`, `nav.users.list`, `nav.users.roles`, `nav.scheduling.list`) because the keys did not exist in any locale
- Admin: 24 `t()` keys had no entry in any locale (`common.action`, `common.entityId`, `common.user`, `common.remove`, `common.of`, `common.updated`, `scheduling.intervalLabel`, `notifications.plugin*`, `plugins.install*`, `plugins.system`, `plugins.dependencies`, `plugins.slots` and others)
- Admin: the Profile menu item pointed to `/admin/profile`, which had no route
- Admin: the whole app rendered a blank page with `useTranslation must be used within a TranslationProvider`, because `ThemeProvider` called the hook outside the provider
- Admin: `DashboardPage` and `ContentEditPage` called the plugin render functions inside their own render, which changed the hook order and crashed both pages. The widgets and meta boxes now render from `DashboardWidgets` and `MetaBoxSlots`
- Admin: the plugin slot provider retriggered its own effect on every render while no plugins were loaded, which looped on the login page
- Admin: the dashboard heading read "Ações Ações Rápidas"
- i18n: the pt-BR and pt-PT login and register labels, the sign-in button and the dashboard quick actions were in English
- Admin: the Header used `window.location.href` for Settings, which reloaded the whole SPA
- Admin: Taxonomies toasts used English sentences and Portuguese words as keys (`t('Taxonomy criada')`, `t('Failed to create termo')`)
- Admin: hardcoded strings in Menus, Content edit, Email templates, Revisions and Collaboration pages now use `t()`; the Collaboration page no longer forces the `pt-BR` date locale
- Admin: `en.json` still had Portuguese values in `common.retry`, `auth.requestNewLink`, `emailTemplates.title` and `settings.loginNotifications`
- Backend: removed the no-op `deploy.preview` job and the `mail.retry-failed` cron that only wrote a log line
- Backend: removed the empty `/api/v1/plugin-system` router
- Code: Portuguese comments, log messages and CLI output in `content.ts`, `blocks.ts`, `public-routes.ts`, `email-templates.ts`, `deploy.ts`, `dev-enhanced.ts`, `seed.ts` and the scaffold templates are now in English
- Lint: 4 `no-useless-escape` errors in `deploy.ts` and 2 `unicorn/no-thenable` errors in the test mocks are resolved
- i18n: `en.json` had 215 values in Portuguese — 15 of them nested in `auth`, `menus`, `plugins`, `roles`, `translations`, `users` and `scheduler` — such as `users.passwordMinLength`, `webhooks.noDeliveries`, `settings.adminUrl`, `preview.tokenRevoked` and `auditLogs.mostActiveUsers`; all of them are now in English. The key names were kept unchanged, so existing `t()` lookups still work
- i18n: the 59 new keys in `pt-PT.json` were translated to European Portuguese
- i18n: all 14 locale files now share the same 1853 key paths — 13 files were missing 59 keys (17 missing in `en.json`), filled with the English text from `en.json` as a placeholder until each locale is translated
- Admin: `/admin/roles` crashed on open with `u?.reduce is not a function` — `GET /api/v1/users/permissions/list` answers `{ data: [...] }` and the page read the wrapper as an array; the page now unwraps it, and the roles query unwraps `{ data, pagination }` and tolerates missing `permissions`
- API: `GET /api/v1/users/roles/list` returns each role's `permissions` (the page read `role.permissions.length` on an undefined array) and honours the `search` parameter
- Admin: `/admin/audit-logs` crashed on open with `Cannot read properties of undefined (reading 'toLocaleString')` — the stats query read `{ data: {...} }` as the stats object; it now unwraps `data`, and the page reads the list `isError` flag it used without destructuring
- API: `GET /api/v1/audit-logs/export` and `GET /api/v1/audit-logs/stats/summary` are registered before `/:id`, so `/export` is no longer answered as a log id (404)
- API: audit log list and export accept `search` and date-only `startDate`/`endDate` (`YYYY-MM-DD`), which the admin date inputs send
- Admin: fixed four type errors that broke `admin` build — missing `useTranslation` in `PluginSlotFallback`, untyped plugin manifest sidebar icon, and missing security settings keys in the `Settings` interface
- Admin: `/admin/comments` page fully internationalized with `t()` — all hardcoded strings replaced, missing translation keys added to all 14 locales, broken Portuguese keys fixed, author avatar now uses the real `Avatar` component instead of a text initial
- Admin: media page review — translations, icons, accessibility, schema cleanup
- Admin: content page review — replaced emoji, fixed translations, removed hardcoded strings
- Admin: content-types page — i18n, sidebar, form fields, translations
- Admin: content/create — reset media picker on modal open/close, comprehensive fixes
- Admin: layout sidebar — added missing nav items, fixed `tr()` → `t()`
- Admin/taxonomies — fixed `_count` mismatch, added content count, completed translation system
- Dashboard: complete page overhaul, added stats-card translation keys to all 14 locales
- i18n: synced all 14 locales to matching key set (match en/pt-BR)
- Admin: `/admin/webhooks` page review — replaced `Wifi` icon with `Webhook`, added active/inactive status icons, fetch available events from `GET /api/v1/webhooks/events/list` instead of a hardcoded list, all user-facing strings now go through `t()` with keys added to all 14 locales, fixed webhook-logs query invalidation on test, added `webhooks.active` DB index, and added backend route tests
- Admin: `/admin/api-keys` page review — all user-facing strings now go through `t()` with new keys `apiKeys.createdBy`, `apiKeys.expiresAtLabel`, `apiKeys.expiresLabel`, `apiKeys.lastUsedLabel`, `apiKeys.revokeConfirmWithName`, `apiKeys.revokeTitle`, `apiKeys.singleUseLabel`, `apiKeys.statusActive`, `apiKeys.statusExpired`, `apiKeys.statusRevoked`, `apiKeys.creating`, `apiKeys.uses`, `apiKeys.keyCopiedWarning`, `apiKeys.copyKey`, `apiKeys.keyNotShownAgain` added to all 14 locales; fixed invalid `t('preview.revoke')` → `t('apiKeys.revoke')`; corrected `en.json` keys that were in Portuguese; removed emojis from `diagramas/api-keys.mmd`; all icons already use `lucide-react` components; API key value now shown in a shadcn/ui `Dialog` (only once) instead of a toast, toast reserved for success/error messages only
- Fixed TypeScript 7.x context hook scope limitation for `useTranslation`
- Removed outdated e2e tests

### Added
- Docs: `scripts/sync-docs.mjs` syncs root `PLUGIN.md`/`THEME.md`/`API.md` into all 5 scaffold templates (`bun run sync-docs` writes, `bun run sync-docs:check` fails CI on drift); templates synced
- Admin-sdk: `dist/admin-sdk/` is emitted by `bun run build` (`bun build` JS + `tsc -p tsconfig.admin-sdk.json` declarations) so `@oktis-works/okcms/admin-sdk` resolves; `src/admin-sdk/` excluded from root tsconfig
- Lint: `lint` and `sync-docs:check` gates added to `.github/workflows/ci.yml`
- Tests: unit tests for `update.ts`, theme-sdk, plugin-sdk, admin smoke (`LoginPage`, `ProfilePage`) and create-okcms CLI scaffold

### Changed
- Code: translated Portuguese comments/log messages/CLI output to English across `cli/index.ts`, `ssr.ts`, `dev-enhanced.ts`, `deploy.ts`, `create-theme.ts`, `create-plugin.ts`, `dev-all.ts`, the scaffold templates and both `scripts/graphify_*.py` (lookup keys matched against Portuguese files intentionally left untouched)
- Cleanup: removed empty `packages/cms/src/admin/` skeleton; replaced `__dirname` with `import.meta.dirname` in `packages/cms/vitest.config.ts`

### Fixed
- Dead code: removed orphan `packages/cms/src/server/utils/conditional-logic.ts` (zero references; the admin has its own `evaluateCondition`) and unused `packages/cms/admin/src/components/collaboration/CollaborationToolbar.tsx`
- Lint: resolved the 2 `update.ts` errors and all 66 warnings across 36 files

### Tests
- 123 tests passing (107 cms + 6 admin + 10 create-okcms) across 3 workspaces, typecheck clean, lint clean

## [2.1.30] - 2026-12-13

### Fixed
- Theme: `theme:build` emitted the stylesheet as `app.css` (the name depends on the Vite version), so `/themes/<theme>/theme.css` was missing and the request fell through to the SSR catch-all as a 500. The build now emits and normalises `theme.css`
- Theme: the hydration bundle kept bare `react` imports from the theme `vite.config.ts` externals, so the browser threw `Failed to resolve module specifier "react"`. The client build now bundles its dependencies and defines `process.env.NODE_ENV`
- Theme: `NotFound` read an undeclared `blocks` value, so every 404 page threw `ReferenceError: blocks is not defined` and answered 500
- Theme: the document shell nested the `#root` element that `App` also rendered, so hydration logged React error #418 on every page
- Server: a missing `/themes/*`, `/plugins/*` or `/storage/media/*` asset rendered the SSR page (500 or HTML) instead of 404
- Server: any path with a file extension that reaches the SSR catch-all now answers 404
- Admin: `LocaleProvider` called `useTranslation` without a `TranslationProvider`, so the SPA crashed with "useTranslation must be used within a TranslationProvider"
- Admin: `AuthProvider` existed twice (`components/providers` and `hooks`), so `useAuth` threw "must be used within an AuthProvider"
- Admin: the axios instance used `baseURL: '/api/v1'` while every caller already passed `/api/v1/...`, so requests hit `/api/v1/api/v1/...` and failed
- Admin: the translation catalog read `{ data, locale }` as if it were a flat map, so the UI showed raw keys such as `nav.dashboard`
- Admin: the slot registry queried plugins before sign-in and produced a 401 on the login page
- API: `GET /api/v1/i18n/translations/:locale` queried the wrong table and returned 500
- API: add the public `GET /api/v1/settings/groups/public` endpoint used by the admin SPA, and allow the public i18n catalog without a session
- API: plugins list accepts `limit=100`, matching the admin request
- Admin: remove 104 compiled `.js`/`.d.ts`/`.map` files committed inside `admin/src`
- CLI: `theme:dev` no longer crashes `dev:all` when its port is taken, and its HMR socket uses a port next to the preview server
- Theme: default theme copy is now English only (footer, search, archive and 404 labels)

### Tests
- `scripts/verify-release.sh` now checks the theme stylesheet, the client bundle, the 404 page and the admin shell
- new `scripts/e2e-browser.mjs` runs Playwright against a scaffolded project: theme hydration, 404 page, admin sign-in and API paths
- the gate runs on dedicated ports (`GATE_PORT`, default 3311), so it can run next to a dev server on port 3000

## [2.1.29] - 2026-12-13

### Fixed
- Deploy: run Docker from the project directory, check `/health` and pass env values to Docker without quotes
- Deploy: start the Cloudflare tunnel with the token; the previous command failed with a `ReferenceError` before the container started
- Scaffold: the Dockerfile installs cloudflared in the runner stage and keeps devDependencies so `theme:build` works
- Scaffold: `.env.example` now includes `ADMIN_JWT_SECRET`, `CSRF_SECRET` and `MAIL_TRANSPORT`, so the server can boot with `NODE_ENV=production`
- Scaffold: add `.dockerignore` and ignore `.env.prod`

## [2.1.28] - 2026-12-13

### Fixed
- Scaffold: the bundled `create-okcms` CLI resolved the default theme from a path on the build machine, so the published 2.1.27 created projects without `themes/default`. Paths are now resolved at runtime
- Verify release: the gate fails when the `create-okcms` bundle contains an absolute build path

## [2.1.27] - 2026-12-13

### Fixed
- CLI: `dev` and `dev:all` now run migrations, seed, theme watcher and the server inside the user's project directory; the published package resolves the server entry from `dist/` instead of the missing `src/server/index.ts`
- CLI: `dev:all` starts only Postgres and Redis in Docker and writes a `.env` that points to `localhost`, so the host dev server can reach the containers
- Scaffold: `create-okcms` now ships the default theme, so `bunx create-okcms` creates a project with `themes/default`
- Jobs: create each pg-boss queue before registering its worker or schedule, so a fresh database starts the scheduler without an FK error
- Package: move runtime modules (`zod`, `handlebars`, `vite`, `postcss`, `autoprefixer`, `@tailwindcss/postcss`) to `dependencies`, so the published package starts without missing modules
- Scaffold: add `clsx`, `tailwind-merge` and `lucide-react` to the project dev dependencies, which the default theme imports
- Migration: `drizzle.config.ts` resolves `schema` and `out` from the package directory, not from the caller working directory
- Verify release: the gate packs both packages, installs them the way a user does, waits for `/health` and checks the migrated tables

## [2.1.26] - 2026-12-13

### Fixed
- Migration: Fix `migrate.ts` to use package's own `drizzle.config.ts` (not project root) so `bunx okcms migrate` works from `node_modules/@oktis-works/okcms`

## [2.1.25] - 2026-12-13

### Fixed
- Build: Fix duplicate `TEMPLATE_NAME_PATTERN` in email-templates/render.ts
- Build: Restore `PACKAGE_ROOT` import in i18n.ts

## [2.1.24] - 2026-12-13

### Fixed
- Migration: Fix drizzle.config.ts schema path to `./dist/server/db/schema.js` for published package

## [2.1.23] - 2026-12-13

### Fixed
- Package: Move `drizzle-kit` to `dependencies` so it's available in published package for migrations to run from `node_modules/@oktis-works/okcms`

## [2.1.22] - 2026-12-13

### Fixed
- Package: Add `drizzle` folder and `drizzle.config.ts` to published files so migrations work from `node_modules/@oktis-works/okcms`

## [2.1.21] - 2026-12-13

### Fixed
- CLI: `dev:all` now uses `process.cwd()` instead of hardcoded CMS root path, so it works from the project directory
- Scripts: `dev-all.ts` uses working directory for docker-compose, .env, and health checks

## [2.1.20] - 2026-12-13

### Added
- Template: Project `package.json` version now syncs with product version via `{{projectVersion}}`
- CLI: `initCommand` passes `projectVersion` to template config

### Changed
- Template: Project version now matches product version (e.g., 2.1.20)
- Dependency `@oktis-works/okcms` keeps `^2.1.0` range for latest 2.1.x

## [2.1.19] - 2026-12-13

### Added
- Scaffold: `dev:all` and `deploy` scripts added to template `package.json`
- Scaffold: `docker-compose.yml` uses `dev:all` command
- Scaffold: `.github/workflows/deploy.yml` and `ci.yml` added to base template

### Changed
- Scaffold: `docker-compose.yml.hbs` now runs `dev:all` instead of `dev`
- Template: `README.md.hbs` updated with new commands documentation

## [2.1.18] - 2026-12-13

### Added
- CLI: `dev:all` auto-configures `.env` for Docker Compose (parses db name/user/pass from compose file)
- Flag `--no-auto-env` to skip automatic .env configuration

### Fixed
- `dev:all` creates `.env` with correct `DATABASE_URL` pointing to Docker Compose postgres service
- `dev:all` sets `REDIS_URL`, `NODE_ENV`, `PORT` automatically

## [2.1.17] - 2026-12-13

### Added
- CLI: `okcms deploy` command for production deployment with Cloudflare tunnel
- CLI: `okcms dev:all` command for full dev environment (Docker + okcms dev)
- CLI: Enhanced `okcms dev` with auto-migrate, auto-seed (if empty), theme:watch
- Scripts: `deploy.ts`, `dev-enhanced.ts`, `dev-all.ts` in packages/cms/src/scripts
- Docker: cloudflared installed in runner stage for tunnel support
- Docker Compose: `docker-compose.prod.yml` for production deployments
- GitHub Actions: `.github/workflows/deploy.yml` for CI/CD pipeline
- Scaffold templates: Updated README.md.hbs with deploy/dev:all commands
- Scaffold templates: Dockerfile.hbs with cloudflared
- Scaffold templates: docker-compose.yml.hbs uses `dev:all`

### Changed
- CLI: Refactored commands into separate modules (dev.ts, deploy.ts)
- CLI: `db:seed` now supports `--if-empty` flag
- CLI: `dev` command now runs migrate + seedIfEmpty + theme:dev + server

### Fixed
- Deploy: Health check before exposing Cloudflare tunnel
- Deploy: Rollback on failure support
- Deploy: Graceful shutdown handling

## [2.1.1] - 2026-12-12

### Added
- CLI: `okcms create:theme <name>` command to scaffold a new theme skeleton
- CLI: `okcms create:plugin <name>` command to scaffold a new plugin skeleton (alias `okcms theme:create`, `okcms plugin:create`)
- Scaffold template: `plugin:build`, `plugin:install`, `plugin:activate`, `plugin:deactivate`, `theme:create`, `plugin:create` scripts
- Scaffold template: `theme:dev`, `typecheck` scripts
- Scaffold template README: complete script reference table
- API.md: complete API reference documentation for all backend routes
- Scaffold template: API.md added to all templates (default, blog, ecommerce, minimal)

### Changed
- Scaffold template package.json: added plugin and theme scaffolding commands


### Added
- CLI: `okcms create:theme <name>` command to scaffold a new theme skeleton
- CLI: `okcms create:plugin <name>` command to scaffold a new plugin skeleton (alias `okcms theme:create`, `okcms plugin:create`)
- Scaffold template: `plugin:build`, `plugin:install`, `plugin:activate`, `plugin:deactivate`, `theme:create`, `plugin:create` scripts
- Scaffold template: `theme:dev`, `typecheck` scripts
- Scaffold template README: complete script reference table

### Changed
- Scaffold template package.json: added plugin and theme scaffolding commands

## [2.0.0] - 2026-12-12

### Added
- Notifications: schedule success/failure and comment approval alerts
- Dynamic block types with persisted notifications
- Email template editor (Handlebars)
- Admin: mobile sidebar in Sheet, standardized Alert banners
- Admin: completed pending flows + shadcn/ui Dialog

### Changed
- Admin: complete shadcn/ui adoption
- Admin: all modals migrated to shadcn/ui Dialog
- Commits and comments enforced in English

### Fixed
- CI: Bun 1.4.5 for build to support parseEnv utility
- Admin: wired dead actions found in placeholder sweep

## [1.0.11] - 2026-12-11

### Added
- Release 1.0.11: sync all packages to version 1.0.11
- CI: GitHub release uses published version instead of fixed v1.0.0
- CI: dry run validates both packages before real publish
- CI: publish via trusted publishing without npm token
- CI: skip publish of already existing version
- Complete outdated dependencies report
- vlt.io integration in CI and Dependabot
- vlt security audit no longer blocks CI on transitive vulnerabilities
- vlt.config.json ignoring unfixable vulnerabilities
- Fix security vulnerabilities reported by vlt

### Changed
- sync-version.mjs: fix double packages path resolution
- sync-version.mjs: resolve root from script dir
- sync-version.mjs: TypeScript type annotation in .mjs file
- bun.lock and workflows synced for Bun 1.1.4

### Fixed
- CI: install admin workspace dependencies before build
- CI: vlt-security-audit no longer blocks CI on transitive vulnerabilities
- Publish: missing admin workspace install before build
- Remove bunfig.toml that breaks bun install on CI
- CI in English and registry fix

## [1.0.0] - 2026-12-10

### Added
- **Phase 0: Setup & Foundation**
  - Monorepo with Bun workspaces (cms + create-okcms)
  - TypeScript strict mode, oxlint + Prettier, Vitest configs
  - Complete Drizzle schema (30+ tables with full relations)
  - GitHub Actions CI/CD (lint, typecheck, test, build, publish)
  - Docker multi-stage build (dev/prod) with docker-compose
  - Seed script with admin user, default content types, 14 locales

- **Phase 1: Core CMS**
  - Auth: Argon2/bcrypt, JWT (15m access + 7d refresh), HttpOnly cookies, CSRF, rate limiting, cross-tab lock
  - Content: Full CRUD, custom content types, SEO fields, Field Type Groups + Location Rules
  - Media: Upload, list, replace, delete with metadata
  - Taxonomy: Categories, tags, hierarchical terms with content attachment
  - Menus: CRUD + items + locations with drag-and-drop
  - Users/Roles: CRUD + granular permissions matrix (28+ permissions)
  - Settings: Options table JSONB with groups, types, visibility
  - Webhooks: CRUD + test sending + retry logic (HMAC, Bearer, Basic, API Key)
  - API Keys: CRUD + usage tracking + one-time keys
  - Comments: Moderation workflow (pending/approved/spam/trashed)
  - Audit Logs: Complete activity tracking with stats
  - i18n: 14 locales (3 RTL) with locale detection
  - SEO: Auto sitemap/robots with hreflang, search engine ping

- **Phase 2: Admin SPA + Field Types + Admin SDK**
  - React 18 + Vite + React Router + Tailwind + Shadcn UI
  - Layout: Header (search, notifications, user menu), Sidebar (collapsible), Dashboard widgets
  - Auth: Login, logout, password reset pages
  - 16 Admin Pages: Dashboard, Content (List/Edit), Media, Settings, Users, Roles, Themes, Plugins, Webhooks, API Keys, Comments, Taxonomies, Menus, Field Groups, Audit Logs
  - Admin SDK: useApiClient, useCurrentUser, useSettings, useToast, useModal, useConfirm, useTranslation, useDraftMode, registerAdminComponents
  - 28+ Field Types: text, textarea, number, email, url, select, radio, checkbox, date, color, rich_text (TipTap), image, gallery, file, relationship, post_object, taxonomy_term, group, repeater, flexible_content
  - JSON Schema validation (Zod), Conditional Logic, Field Type Merger

- **Phase 3: SSR + Themes + i18n**
  - SSR Dual-Mode: Dev (Vite proxy) + Prod (vite build + Hono static)
  - Unified `renderTheme()` runtime for dev/prod
  - Default Theme: 6 templates (Home, Post, Page, Archive, Search, 404) with Tailwind + CSS variables + RTL
  - i18n: 14 locales (pt-BR, en, es-ES, fr-FR, de-DE, it-IT, pt-PT, ru-RU, zh-CN, ja-JP, ko-KR, ar-SA, he-IL, fa-IR)
  - 3 RTL: ar-SA, he-IL, fa-IR with CSS logical properties
  - Locale detection: URL param → Cookie → Accept-Language → Config → Fallback
  - Theme Provider + Locale Provider with CSS variables

- **CLI Scaffolding (create-okcms)**
  - 4 Templates: default, blog, ecommerce, minimal
  - Handlebars templates with auto git init and dependency install
  - GitHub Actions CI, Docker, README templates

- **Phase 4: Core Hooks Avançados**
  - Revisions: Auto-save (2s debounce), diff visual, restore, retention (100/content)
  - Scheduling: CRUD + retry logic, job handler for publish/unpublish, stats overview
  - Preview/Draft: Token-based (30min, single/multi-use), SSR validation, draft mode frontend
  - Multi-language: Locale + translation_of (self-ref FK), Admin translations API
  - Collaborative Editing: Yjs + y-websocket + y-prosemirror infrastructure

- **Phase 5: Plugins + Storage Drivers + SEO**
  - Plugin System: Manifest-based, admin bundle build, install/activate/deactivate, slots (sidebar, dashboard, meta boxes, columns, action links, field types, editors)
  - Storage Drivers: Local, S3, R2, MinIO, DO Spaces, Wasabi, B2, GCS, Azure with fallback chain
  - Upload Service: StorageDriver interface with fallback chain
  - Sitemap: Multi-locale, content-type, taxonomy with hreflang/x-default
  - Robots.txt: Dynamic via Admin
  - SEO Config: Admin UI for changefreq, priority, exclusions, ping
  - Jobs: sitemap-generation (daily 02:00), sitemap-regenerate, media.migrate

### Changed
- N/A

### Deprecated
- N/A

### Removed
- N/A

### Fixed
- Storage driver fallback chain implementation
- Preview token validation with expiry and multi-use support
- SSR preview mode with X-Preview-Mode headers
- Media upload using storage service with fallback

### Security
- Argon2id password hashing with bcrypt fallback
- JWT with HttpOnly cookies + CSRF protection
- Rate limiting on auth endpoints
- Cross-tab token refresh lock
- Audit logging on all mutations
- Webhook HMAC signature verification

## [0.0.0] - 2026-12-09

### Added
- Initial project initialization
- Monorepo structure with Bun workspaces
- Basic package.json configurations
- TypeScript, ESLint, Prettier, Vitest configs
- Docker and CI/CD setup
