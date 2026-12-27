# API Reference — OkCMS

The OkCMS HTTP API is versioned under `/api/v1` and follows REST conventions. Programmatic clients authenticate with an **API key**. The browser admin SPA uses a cookie session created by `/api/v1/auth/login`.

Base URL: `http://localhost:3000/api/v1`

The machine-readable contract is available at `GET /api/openapi.json` (OpenAPI 3.1). It currently registers 203 operations and 76 request schemas (78 component schemas including `JsonResponse` and `ErrorResponse`). The implementation has 204 routes under `/api/v1`; `GET /api/v1/field-groups/hidden-default-fields` is implemented but not yet registered in the OpenAPI route list. Public customer-auth, health, metrics and static/SSR routes are outside `/api/v1` and are listed at the end of this document.

---

## Authentication

### API keys (recommended for API clients)

Send the key in either header:

```http
X-API-Key: okcms_<64 hex characters>
```

or:

```http
Authorization: Bearer okcms_<64 hex characters>
```

API key requests do **not** require `/auth/login`, an email/password, a session cookie or a CSRF token. The key is validated against an active user, inherits that user's roles and permissions, and every request is recorded in the API key usage log. Revoked or expired keys, and unknown keys, return `401 { "error": "Invalid API key" }`. A key owned by a deactivated user returns `403 { "error": "Account deactivated" }`.

```bash
curl -H "X-API-Key: okcms_..." http://localhost:3000/api/v1/content
```

API keys are created in the admin UI or with `POST /api/v1/api-keys` (requires an authenticated session/API key with `api-keys:write`). The full key is returned only once in the creation response; only a lookup prefix and bcrypt hash are stored. Non-admin users can list, inspect, revoke and read logs only for their own keys. `oneTime` is accepted and stored as key metadata; revocation is done with `DELETE /api/v1/api-keys/:id`. On a fresh installation, sign in through the admin UI or `POST /api/v1/auth/login` once to create the first API key.

### Browser sessions

The admin SPA signs in with email and password via `POST /api/v1/auth/login`. That endpoint sets `access_token`, `refresh_token`, `session_expires_at` (HttpOnly, `SameSite=Lax`, `Path=/`) and `csrf_token` (not HttpOnly) cookies. The access token lasts 15 minutes, or 7 days when `rememberMe: true`; the refresh token lasts 7 days.

Browser JWT access is **cookie-only**. The middleware does not accept a JWT in `Authorization: Bearer`; the `Bearer` scheme is accepted only for API keys starting with `okcms_`.

User passwords are hashed with Argon2id (64 MB memory, time cost 3, parallelism 1). If Argon2 hashing fails, the server falls back to bcrypt cost 12; existing bcrypt hashes are still verified.

For cookie-authenticated mutations (`POST`, `PUT`, `PATCH`, `DELETE`), send the `csrf_token` cookie value in the `X-CSRF-Token` header. Missing or invalid tokens return `403 { "error": "CSRF token required" }` or `{ "error": "Invalid CSRF token" }`. CSRF is skipped for API key requests, `multipart/form-data` requests, and these paths: `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/auth/refresh`, `/api/v1/auth/register`, `/api/v1/auth/forgot-password`, `/api/v1/auth/reset-password`, `/api/v1/media/upload` and `/api/v1/i18n/webhooks/weblate`.

### Public `/api/v1` endpoints

These endpoints do not require a session or API key:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `POST /api/v1/auth/register` — public only while the database has zero users; afterwards it requires an authenticated actor with `users:write`
- `GET /api/v1/i18n/translations/:locale`
- `POST /api/v1/i18n/webhooks/weblate` — authenticated by `X-Webhook-Token`, not by user auth
- `GET /api/v1/settings/groups/public`

All other `/api/v1` routes require either a valid API key or an authenticated session cookie.

### Authorization

Permissions use the `resource:action` format (for example `content:write`, `settings:read`, `field-types:write`). Users with the `admin` role bypass individual permission checks. A valid identity without the required permission receives `403 { "error": "Forbidden" }`. Unless a table row says otherwise, the listed permission is enforced.

---

## Common behavior

### Request and response format

- JSON request bodies use `Content-Type: application/json`.
- Media uploads and file replacement use `multipart/form-data` with the field name `file`.
- Timestamps are stored and exchanged as UTC ISO 8601 strings. Naive date/time inputs (for example `2026-06-15T09:30`) are interpreted in the configured `timezone` option (`settings.groups.public`, default `UTC`). Some endpoints (audit filters, for example) also accept plain `YYYY-MM-DD` dates.
- List responses normally return `{ "data": [...], "pagination": { "page", "limit", "total", "totalPages" } }`. Some modules use a different envelope documented in their section.
- Errors normally return `{ "error": "message" }`. Validation failures from Zod return `400`. The API does not use `422` for validation.
- Status codes used: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`, `503`.

### Rate limiting

Rate limits are applied per client IP to every `/api/v1/*` request:

| Scope | Limit |
|---|---|
| General `/api/v1/*` | 100 requests / minute |
| `/api/v1/auth/*` | 20 requests / 15 minutes |
| `POST /api/v1/auth/login` additionally | 5 attempts / 15 minutes per IP and per email |
| `GET /api/v1/i18n/translations/*` | 60 requests / minute |

Responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` (Unix seconds). When exceeded, the response is `429 { "error": "Too many requests", "retryAfter": <seconds> }` (login returns `429 { "error": "Too many login attempts" }`).

### Headers, caching and CORS

- Every response includes `X-Request-ID` and `X-Trace-ID`.
- `GET /api/v1/*` responses are `Cache-Control: no-store` by default. Set `OKCMS_API_CACHE_SECONDS` to a positive number to use `private, max-age=<seconds>, must-revalidate`.
- CORS allows the origins from `CORS_ORIGINS` (or `APP_URL`, default `http://localhost:3000`), plus localhost ports `3000`, `3001`, `3002` in development. Credentials are allowed. Allowed request headers include `Content-Type`, `Authorization`, `X-CSRF-Token`, `X-Preview-Token` and `X-API-Key`.
- Baseline headers include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and in production CSP (overridable with `OKCMS_CSP`) and HSTS.

---

## Auth and session management

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Authenticate with email/password, create a session and set auth cookies. |
| `POST` | `/auth/logout` | Authenticated | Delete the refresh session and clear auth cookies. |
| `POST` | `/auth/refresh` | Public (refresh cookie) | Rotate tokens using the `refresh_token` cookie. |
| `GET` | `/auth/me` | Authenticated | Return the current user. |
| `PATCH` | `/auth/me` | Authenticated | Update the current user's profile. |
| `POST` | `/auth/me/password` | Authenticated | Change the current user's password. |
| `POST` | `/auth/register` | Public for first user; otherwise `users:write` | Register a user; the first user receives the `admin` role. |
| `POST` | `/auth/forgot-password` | Public | Request a password reset token by email. |
| `POST` | `/auth/reset-password` | Public | Reset a password with a valid token and revoke all sessions. |

**Request bodies and behavior**

- `POST /auth/login`: `{ email, password, rememberMe? }`. Returns `{ user: { id, email, name, avatarUrl, locale, timezone, roles, permissions } }` and sets cookies. Invalid credentials return `401`; deactivated account returns `403`.
- `POST /auth/refresh`: reads the `refresh_token` cookie, rotates access/refresh tokens and CSRF cookie, returns `{ success: true }`. A missing/invalid/expired session returns `401`.
- `PATCH /auth/me`: any of `{ name?, avatarUrl? (URL or null), locale?, timezone? }`. Returns `{ user }`.
- `POST /auth/me/password`: `{ currentPassword, newPassword }` (`newPassword` min 8). Returns `{ success: true }`; wrong current password returns `400`.
- `POST /auth/register`: `{ email, password (min 8), name? }`. Returns `201 { user: { id, email, name } }`. Existing email returns `409`.
- `POST /auth/forgot-password`: `{ email }`. Always returns `{ success: true }` to prevent email enumeration; includes `resetToken` only when `EXPOSE_RESET_TOKEN=true`.
- `POST /auth/reset-password`: `{ token, password (min 8) }`. Invalid/used/expired token returns `400`; success returns `{ success: true }` and deletes all sessions for the user.
- `POST /auth/logout`: with a session, deletes the refresh token row and clears cookies; returns `{ success: true }`.

---

## Content

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/content` | `content:read` | List content with filters and pagination. |
| `GET` | `/content/:id` | `content:read` | Get one content item with its relations and flattened `fields`. |
| `POST` | `/content` | `content:write` | Create content. |
| `PUT` | `/content/:id` | `content:write` | Update content. |
| `PATCH` | `/content/bulk` | `content:write` | Apply `publish`, `draft` or `trash` to up to 100 IDs. |
| `GET` | `/content/:id/lock` | `content:read` | Inspect the active edit lock. |
| `POST` | `/content/:id/lock` | `content:write` | Acquire or renew an edit lock. |
| `DELETE` | `/content/:id/lock` | `content:write` | Release the current user's edit lock. |
| `POST` | `/content/:id/publish` | `content:publish` | Publish content. |
| `POST` | `/content/:id/unpublish` | `content:publish` | Unpublish content. |
| `DELETE` | `/content/:id` | `content:delete` | Soft-delete to trash, or permanently delete if already `TRASHED`. |
| `GET` | `/content/types/list` | `content:read` | List content types, each with attached taxonomies. |
| `GET` | `/content/types/:id` | `content:read` | Get a content type. |
| `GET` | `/content/types/:id/taxonomies` | `content:read` | List taxonomies attached to a content type. |
| `POST` | `/content/types` | `content:write` | Create a content type. |
| `PUT` | `/content/types/:id` | `content:write` | Update a content type. |
| `DELETE` | `/content/types/:id` | `content:delete` | Delete a content type. |
| `GET` | `/content/:id/preview-tokens` | `content:read` | List preview tokens for content. |
| `POST` | `/content/:id/preview-token` | `content:read` | Generate a preview token. |
| `DELETE` | `/content/preview-tokens/:id` | `content:read` | Revoke a preview token. |

**Query and body contracts**

- `GET /content` query: `page` (default 1), `limit` (1–100, default 20), `search`, `status` (`DRAFT`, `PUBLISHED`, `TRASHED`, `PENDING`), `contentType` (UUID or slug), `author` (user UUID), `dateFrom`, `dateTo` (ISO datetime, applied to `createdAt`), `sortBy` (`createdAt`, `updatedAt`, `title`, `publishedAt`; default `createdAt`), `sortOrder` (`asc`/`desc`; default `desc`).
- `POST /content` body: `{ contentTypeId (UUID), title (1–500), slug?, excerpt?, body? (object, default {}), status? (default DRAFT), seo? (object), featuredImageId? (UUID), parentId? (UUID), locale? (default en), meta? (object), termIds? (UUID[]) }`. If `slug` is omitted it is generated from `title`. Slug must be unique within the content type (`409`). Creating creates an initial revision, syncs `content_meta`, and syncs `termIds` plus taxonomy-type field values from `meta`.
- `PUT /content/:id` body: any field from create, all optional. A lock held by another user returns `409` with `lock: { user, expiresAt }`. A slug conflict returns `409`. Updating creates a revision; setting `status: "PUBLISHED"` from another status sets `publishedAt` and fires publish hooks/webhooks.
- `PATCH /content/bulk` body: `{ ids: UUID[] (1–100), action: "publish" | "draft" | "trash" }`. Returns `{ success: true, updated: <count> }`. `publish` sets `status`/`publishedAt`; `draft` clears `publishedAt`; `trash` sets `TRASHED`.
- Content locks: `POST /content/:id/lock` returns `{ data: lock }`; TTL is 15 minutes; another user's active lock returns `409`. `DELETE` removes only a lock owned by the caller. `GET` returns `{ data: lock | null }`.
- `POST /content/:id/publish` returns `400` if already published or if the content type has `supports.publish === false`. `POST /content/:id/unpublish` returns `400` if not published or if `supports.publish === false`. Both create revisions and emit webhooks.
- `DELETE /content/:id`: first call changes status to `TRASHED`; calling it again on `TRASHED` content deletes the row permanently. Both return `{ success: true }`.
- Content types: `POST /content/types` body `{ name, slug, pluralLabel?, singularLabel?, hasArchive? (default false), singleton? (default false), supports?, defaultFields?, meta? }`; `PUT /content/types/:id` accepts the same fields optional. Duplicate name/slug returns `409`; deleting a type with content returns `400`.
- Preview tokens: `POST /content/:id/preview-token` optional JSON body `{ ttlMinutes? (default 30), isMultiUse? (default false) }`. Returns `{ token, url, expiresAt, isMultiUse }`. The URL uses `FRONTEND_URL` when set and ends with `/preview/<token>`. Preview tokens are consumed by `/preview/:token` or the `?preview=` / `X-Preview-Token` SSR flow.
- There are no `/content/:id/translations` or `/content/:id/translate` endpoints in this version.

---

## Media and storage

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/media` | `media:read` | List media with filters and pagination. |
| `GET` | `/media/:id` | `media:read` | Get one media item. |
| `POST` | `/media/upload` | `media:write` | Upload one file as `multipart/form-data` (`file`). |
| `PUT` | `/media/:id` | `media:write` | Update media metadata. |
| `PUT` | `/media/:id/file` | `media:write` | Replace a stored file with a new upload. |
| `DELETE` | `/media/:id` | `media:delete` | Delete the media record and stored file. |
| `POST` | `/media/bulk-delete` | `media:delete` | Delete up to 100 media IDs and their files. |
| `POST` | `/media/migrate` | `media:write` | Queue a media migration job between storage drivers. |
| `GET` | `/media/migrate/:jobId` | `media:read` | Get media migration job status/output. |
| `DELETE` | `/media/migrate/:jobId` | `media:write` | Cancel a media migration job. |
| `GET` | `/media/storage/drivers` | `media:read` | List drivers with connection test results, default and fallback order. |
| `GET` | `/media/storage/config` | `settings:read` | Get persisted storage configuration. |
| `PUT` | `/media/storage/config` | `settings:write` | Update storage configuration. |
| `POST` | `/media/storage/test` | `settings:write` | Test a storage driver connection. |
| `GET` | `/media/storage/stats` | `media:read` | Get storage driver and usage statistics. |

**Details**

- `GET /media` query: `page`, `limit` (1–100, default 20), `search`, `mimeType`, `dateFrom`, `dateTo` (ISO datetime, on `createdAt`), `sortBy` (`createdAt`, `filename`, `sizeBytes`), `sortOrder` (`asc`/`desc`).
- `POST /media/upload` and `PUT /media/:id/file`: multipart field `file`. Maximum size is `MEDIA_MAX_FILE_SIZE` bytes (default `52428800`, 50 MB); larger files return `413`. Upload returns `201 { data: media }`. Replacement removes the old stored file first and returns `{ data: media }`. CSRF is not required for multipart requests.
- `PUT /media/:id` body: any of `{ title?, altText?, caption?, description?, meta? }`.
- `POST /media/bulk-delete` body `{ ids: UUID[] (1–100) }`; returns `{ success: true, deleted: <count> }`.
- `POST /media/migrate` body `{ from, to, batchSize? (1–1000, default 100), dryRun? (default false) }`; unknown drivers return `400`. Returns `{ success: true, jobId, message }`. Job status returns `{ data: { jobId, state, output, startedOn, completedOn } }`; cancellation returns `{ success: true }`.
- Storage configuration body: `{ driver? (default local), fallback? (string[], default ["local"]), drivers? (map of driver configs) }`. A non-`local` selected driver must have a config entry; missing config returns `400`. The config is stored in the `media.storage` option with `visibility: secret`. Response: `{ success: true, default: <driver> }`.
- Storage driver fields shown in Admin → Settings → Media (saved under `drivers.<driver>`):

| Driver | Configuration fields |
|--------|----------------------|
| Local | Directory (`path`), Public URL (`url`) |
| S3 | Bucket, Region, Access Key ID, Secret Access Key, Public URL |
| R2 (Cloudflare) | Endpoint (R2), Bucket, Access Key ID, Secret Access Key, Public URL |
| MinIO | Endpoint, Bucket, Access Key, Secret Key, Public URL |
| DigitalOcean Spaces | Endpoint, Region, Bucket, Access Key, Secret Key, Public URL (CDN) |
| Wasabi | Endpoint, Region, Bucket, Access Key, Secret Key, Public URL |
| Backblaze B2 | Endpoint (S3-compatible), Bucket, Key ID, Application Key, Public URL |
| Google Cloud Storage | Project ID, Bucket, Credentials JSON, Public URL |
| Azure Blob Storage | Account Name, Account Key, Container, Public URL |

  Only the Local driver falls back to `MEDIA_UPLOAD_DIR` and `MEDIA_PUBLIC_URL` when its settings are empty.
- `POST /media/storage/test` body `{ driver }`; returns the test result with status `200` on success or `400` on failure.
- `GET /media/storage/stats` returns `{ data: { driver, drivers, files, bytes } }`.

---

## Users, roles and permissions

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/users` | `users:read` | List users with roles. |
| `GET` | `/users/:id` | `users:read` | Get a user with roles and effective permissions. |
| `POST` | `/users` | `users:write` | Create a user. |
| `PUT` | `/users/:id` | `users:write` | Update a user and optionally replace roles. |
| `DELETE` | `/users/:id` | `users:delete` | Delete a user. |
| `PATCH` | `/users/bulk` | `users:write` | Activate, deactivate or delete up to 100 users. |
| `POST` | `/users/:id/password` | `users:write` | Change a user's password. |
| `GET` | `/users/roles/list` | `users:read` | List roles with permissions and pagination. |
| `GET` | `/users/permissions/list` | `users:read` | List all permissions. |
| `POST` | `/users/roles` | `users:write` | Create a role. |
| `PUT` | `/users/roles/:id` | `users:write` | Update a custom role. |
| `DELETE` | `/users/roles/:id` | `users:delete` | Delete a custom role. |

**Details**

- `GET /users` query: `page`, `limit` (1–100, default 20), `search`, `status` (`ACTIVE`/`INACTIVE`), `role` (slug), `createdFrom`, `createdTo` (ISO datetime), `sortBy` (`createdAt`, `email`, `name`, `lastLoginAt`), `sortOrder`.
- `POST /users` body: `{ email, password (min 8), name?, status? (ACTIVE/INACTIVE, default ACTIVE), locale? (default en), timezone? (default UTC), roleIds? (UUID[]) }`; duplicate email returns `409`; returns `201 { data: user }` without the password hash.
- `PUT /users/:id` body: any of `{ email?, name?, status?, locale?, timezone?, roleIds? }`; passing `roleIds` replaces all role assignments. `DELETE /users/:id` rejects deleting yourself (`400`).
- `PATCH /users/bulk` body `{ ids: UUID[] (1–100), action: "activate" | "deactivate" | "delete" }`. The authenticated user is always removed from `ids`; if no IDs remain it returns `400`. Returns `{ success: true, updated: <count> }`.
- `POST /users/:id/password` body `{ currentPassword, newPassword (min 8) }`. `currentPassword` is verified only when changing your own password; an incorrect current password returns `401`.
- `GET /users/roles/list` query: `page` (default 1), `limit` (default 20), `search`; returns `{ data: [{ ...role, permissions: [...] }], pagination }`.
- Role create/update body: `{ name, slug, description?, permissionIds? (UUID[]) }` (update accepts all fields optional). Roles marked as system roles return `403` on update or delete.

---

## Settings

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/settings` | `settings:read` | List options with pagination and grouping. |
| `GET` | `/settings/groups/public` | Public | Get options with `visibility: public`. |
| `GET` | `/settings/:key` | `settings:read` | Get one option by key. |
| `POST` | `/settings` | `settings:write` | Create an option. |
| `PUT` | `/settings/:key` | `settings:write` | Update an option and record history. |
| `PATCH` | `/settings/bulk` | `settings:write` | Upsert multiple options. |
| `DELETE` | `/settings/:key` | `settings:delete` | Delete an option. |
| `GET` | `/settings/history/:key` | `settings:read` | Get the last 50 history entries for an option. |
| `GET` | `/settings/groups/list` | `settings:read` | List distinct option group names. |

**Details**

- `GET /settings` query: `page` (default 1), `limit` (1–100, default 50), `group`, `search`, `visibility` (`public`, `admin`, `internal`, `secret`). Response: `{ data, grouped, pagination }`.
- `GET /settings/groups/public` returns `{ data: [{ optionKey, optionValue, group }] }`.
- `GET /settings/:key` returns `{ data: option }`; a `secret` option requested by a non-admin returns `403 { "error": "Forbidden" }`.
- `POST /settings` body (strict): `{ optionKey (1–100), optionValue (any), group? (default general), type? ("string" | "number" | "boolean" | "json" | "secret"; default string), visibility? ("public" | "admin" | "internal" | "secret"; default admin) }`. Duplicate key returns `409`.
- `PUT /settings/:key` body: `{ optionValue?, group?, type?, visibility? }`; records the previous and new values in option history.
- `PATCH /settings/bulk` body `{ options: [{ optionKey, optionValue }] }`; existing options are updated with history, missing options are created with defaults; returns `{ data: [...] }`.
- `GET /settings/history/:key` returns `{ data: history }` with the changing user; unknown option returns `404`. `GET /settings/groups/list` returns `{ data: string[] }`.
- Three public options control date/time presentation: `timezone` (IANA name, default `UTC`), `date_format` (default `DD/MM/YYYY`) and `time_format` (default `HH:mm`). They are independent of the UI locale.

---

## Themes

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/themes` | `themes:read` | List themes. |
| `POST` | `/themes/sync` | `themes:write` | Synchronize themes from the `themes/` directory. |
| `GET` | `/themes/:id` | `themes:read` | Get theme details. |
| `DELETE` | `/themes/:id` | `themes:write` | Delete a theme record. |
| `POST` | `/themes/:id/activate` | `themes:write` | Activate a theme and update `active_theme`. |
| `POST` | `/themes/:id/deactivate` | `themes:write` | Set a theme back to `INSTALLED`. |
| `PATCH` | `/themes/:id/config` | `themes:write` | Update theme config and record history. |
| `POST` | `/themes/:id/preview-token` | `themes:read` | Generate a theme preview token. |
| `GET` | `/themes/:id/config/export` | `themes:read` | Export theme config. |
| `POST` | `/themes/:id/config/import` | `themes:write` | Import theme config and record history. |
| `GET` | `/themes/:id/config/history` | `themes:read` | Get the last 50 theme config history entries. |

**Details**

- `GET /themes` query: `page` (default 1), `limit` (1–50, default 20).
- `POST /themes/sync` scans `themes/<slug>/theme.json`, creates or updates theme records, and returns `{ success: true, synced: <count> }`; a filesystem failure returns `500`.
- `PATCH /themes/:id/config` and `POST /themes/:id/config/import` body: `{ config: { colors?: { primary?, secondary?, accent?, background?, text? }, typography?: { fontFamily?, fontSize?, lineHeight? }, spacing?: { unit? }, layout?: { containerWidth?, sidebarWidth? }, custom?: object } }`. Both return `{ success: true }`. Export returns `{ config }`.
- `POST /themes/:id/preview-token` optional body `{ contentId? (UUID), expiresInMinutes? (default 30), isMultiUse? (default false) }`; returns `{ token, url: "/preview/<token>", expiresAt, isMultiUse }`.
- `GET /themes/:id/config/history` returns `{ data: history }` with the changing user, newest first, limited to 50 entries.
- `DELETE /themes/:id` returns `{ success: true }`.

---

## Plugins

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/plugins` | `plugins:read` | List plugins with dependencies and slots. |
| `POST` | `/plugins/install` | `plugins:write` | Install or update a plugin from a local path, GitHub or npm. |
| `GET` | `/plugins/:id` | `plugins:read` | Get a plugin by UUID or slug, with dependencies and slots. |
| `POST` | `/plugins/:id/activate` | `plugins:write` | Activate a plugin after checking dependencies. |
| `POST` | `/plugins/:id/deactivate` | `plugins:write` | Deactivate a plugin after checking active dependents. |
| `GET` | `/plugins/:id/config` | `plugins:read` | Get plugin config (stored in `meta`). |
| `PUT` | `/plugins/:id/config` | `plugins:write` | Update plugin config. |
| `DELETE` | `/plugins/:id` | `plugins:delete` | Uninstall an inactive plugin. |
| `POST` | `/plugins/:id/build` | `plugins:write` | Start a background build of the plugin admin bundle. |

**Details**

- `GET /plugins` query: `page` (default 1), `limit` (1–100, default 20).
- `POST /plugins/install` body `{ source, version? }`. `source` may be a local path (`./plugins/name` or `/absolute/path`), `github:owner/repo#branch` (branch defaults to `main`), or an npm package name (optionally with `version`). The route validates `plugin.json`, CMS compatibility (`compatibility.cms` semver range), and dependency version ranges; it copies files to `plugins/<slug>` and returns `{ success: true, pluginId }`. Invalid manifests return `400` with details.
- `POST /plugins/:id/activate` checks dependencies and imports plugin translation catalogs; returns `{ success: true }`. `POST /plugins/:id/deactivate` refuses with `400` and `dependents` when another active plugin depends on it; on success it marks the translation namespace obsolete and returns `{ success: true }`.
- `GET /plugins/:id/config` returns `{ config: plugin.meta }`. `PUT /plugins/:id/config` body `{ config: object }`; returns `{ success: true }`. Unlike `GET /plugins/:id`, config routes resolve by UUID only.
- `DELETE /plugins/:id` rejects active plugins with `400`; returns `{ success: true }`.
- `POST /plugins/:id/build` returns `{ success: true, message }` immediately while the build runs in the background, and updates `meta.lastBuiltAt`.

---

## Webhooks

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/webhooks` | `webhooks:read` | List webhooks. |
| `GET` | `/webhooks/dead-letter` | `webhooks:read` | List deliveries in `dead_letter` status. |
| `POST` | `/webhooks/dead-letter/:id/retry` | `webhooks:write` | Requeue one dead-letter delivery. |
| `GET` | `/webhooks/:id` | `webhooks:read` | Get a webhook. |
| `POST` | `/webhooks` | `webhooks:write` | Create a webhook. |
| `PUT` | `/webhooks/:id` | `webhooks:write` | Update a webhook. |
| `DELETE` | `/webhooks/:id` | `webhooks:delete` | Delete a webhook. |
| `POST` | `/webhooks/:id/test` | `webhooks:write` | Queue a test delivery. |
| `GET` | `/webhooks/:id/logs` | `webhooks:read` | List delivery logs for a webhook. |
| `GET` | `/webhooks/events/list` | `webhooks:read` | List supported webhook event names. |

**Details**

- List/dead-letter query: `page`, `limit` (1–100, default 20). Logs query: `page`, `limit` (1–100, default 50).
- Webhook body: `{ name (1–100), url (URL), events? (string[], default []), authType? ("none" | "bearer" | "basic" | "api_key" | "hmac_sha256"; default none), authConfig? (object) }`. Update accepts all fields optional.
- `POST /webhooks/:id/test` queues a `webhook.test` job and returns `{ success: true, message: "Test webhook queued" }`.
- `POST /webhooks/dead-letter/:id/retry` only accepts logs in `dead_letter`; queues a retry, sets status to `retrying`, and returns `{ success: true }`; otherwise `404`.
- Delivery: each delivery makes up to 3 attempts, with 1s and 2s delays after failures. A delivery that still fails is stored as `dead_letter`. Requests include `X-Webhook-Event` and `X-Webhook-Delivery` headers. Auth config by type: `bearer` uses `{ token }`, `basic` uses `{ username, password }`, `api_key` uses `{ key, header }`, and `hmac_sha256` uses `{ secret }` with the signature in `X-Webhook-Signature: sha256=<base64>`.
- Supported events returned by `events/list`: `content.created`, `content.updated`, `content.published`, `content.unpublished`, `content.deleted`, `content.trashed`, `content.translated`, `user.created`, `user.updated`, `user.deleted`, `user.login`, `media.uploaded`, `media.deleted`, `comment.created`, `comment.approved`, `comment.spam`, `comment.trashed`, `settings.updated`, `theme.activated`, `plugin.activated`, `plugin.deactivated`.

---

## API keys

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api-keys` | `api-keys:read` | List keys (admins see all; other users see their own). |
| `GET` | `/api-keys/:id` | `api-keys:read` | Get key metadata. |
| `POST` | `/api-keys` | `api-keys:write` | Create a key; returns the full key once. |
| `DELETE` | `/api-keys/:id` | `api-keys:delete` | Revoke a key (sets `revokedAt`). |
| `GET` | `/api-keys/:id/logs` | `api-keys:read` | List usage logs for a key. |

**Details**

- `GET /api-keys` query: `page`, `limit` (1–100, default 20). Response `{ data, pagination }` with `keyPrefix`, `oneTime`, `expiresAt`, `useCount`, `lastUsedAt`, `revokedAt`, owner info, and no full key/hash.
- `POST /api-keys` body `{ name (1–100), expiresAt?, oneTime? (default false) }`. `expiresAt` accepts UTC ISO 8601, explicit offset, or naive wall time interpreted in the configured `timezone`. Returns `201 { data: { ...key, key: "okcms_..." } }`; the `key` field is shown only in this response.
- `DELETE /api-keys/:id` returns `{ success: true }`; the key is revoked, not removed from the table.
- `GET /api-keys/:id/logs` query: `page`, `limit` (1–100, default 50). Non-admin users receive `403` for another user's key.

---

## Comments

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/comments` | `comments:read` | List comments with filters. |
| `POST` | `/comments` | Authenticated (no specific permission) | Create a comment as the current user; initial status is `PENDING`. |
| `GET` | `/comments/:id` | `comments:read` | Get a comment. |
| `PUT` | `/comments/:id` | `comments:write` | Update comment status and/or content. |
| `DELETE` | `/comments/:id` | `comments:delete` | Move to trash, or permanently delete if already `TRASHED`. |
| `POST` | `/comments/:id/approve` | `comments:write` | Set status to `APPROVED`. |
| `POST` | `/comments/:id/spam` | `comments:write` | Set status to `SPAM`. |

**Details**

- `GET /comments` query: `page`, `limit` (1–100, default 20), `status` (`PENDING`, `APPROVED`, `SPAM`, `TRASHED`), `contentId` (UUID), `search`. List items return the comment text as `commentContent` (not `content`).
- `POST /comments` body `{ contentId (UUID), content (1–10000), authorName?, authorEmail? }`; unknown content returns `404`. Moderators with `comments:write` are notified. Returns `201 { data: comment }`.
- `PUT /comments/:id` body `{ status?, content? }`. `approve`/`spam` return `{ data: comment }` and emit webhooks.
- `DELETE /comments/:id` returns `{ success: true }`.

---

## Taxonomies and terms

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/taxonomies` | `taxonomies:read` | List taxonomies with term counts. |
| `GET` | `/taxonomies/:id` | `taxonomies:read` | Get a taxonomy with attached content types. |
| `POST` | `/taxonomies` | `taxonomies:write` | Create a taxonomy. |
| `PUT` | `/taxonomies/:id` | `taxonomies:write` | Update a taxonomy. |
| `DELETE` | `/taxonomies/:id` | `taxonomies:delete` | Delete a taxonomy. |
| `POST` | `/taxonomies/:id/content-types` | `taxonomies:write` | Attach a content type. |
| `DELETE` | `/taxonomies/:id/content-types/:contentTypeId` | `taxonomies:write` | Detach a content type. |
| `GET` | `/taxonomies/:id/terms` | `taxonomies:read` | List terms of a taxonomy. |
| `GET` | `/taxonomies/:id/terms/:termId` | `taxonomies:read` | Get a term with taxonomy, parent and children. |
| `POST` | `/taxonomies/:id/terms` | `taxonomies:write` | Create a term. |
| `PUT` | `/taxonomies/:id/terms/:termId` | `taxonomies:write` | Update a term. |
| `DELETE` | `/taxonomies/:id/terms/:termId` | `taxonomies:delete` | Delete a term. |

**Details**

- `GET /taxonomies` query: `page`, `limit` (1–100, default 20), `search`, `type` (taxonomy slug). Response includes `_count.terms`.
- Taxonomy body: `{ name (1–100), slug (1–100), hierarchical? (default false), labels? (object), meta? (object) }`; update accepts all optional. Duplicate name/slug returns `409`.
- `POST /taxonomies/:id/content-types` body `{ contentTypeId: UUID }`; duplicate attachment returns `409`; unknown taxonomy/content type returns `404`.
- Terms list query: `page`, `limit` (1–100, default 50), `search`, `parentId` (UUID; when present, filters to children of that term). Response includes `_count.content`; omit `parentId` to list terms across all levels.
- Term create body: `{ taxonomyId (UUID, required by the schema), name (1–255), slug (1–255), description?, parentId?, sortOrder? (default 0), meta? }`. The route `:id` overrides `taxonomyId` when inserting. Duplicate slug inside the taxonomy returns `409`. Term update uses the same fields all optional.

---

## Menus

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/menus` | `menus:read` | List menus with item counts. |
| `GET` | `/menus/:id` | `menus:read` | Get a menu with a nested item tree. |
| `POST` | `/menus` | `menus:write` | Create a menu. |
| `PUT` | `/menus/:id` | `menus:write` | Update a menu. |
| `DELETE` | `/menus/:id` | `menus:delete` | Delete a menu. |
| `GET` | `/menus/location/:location` | Authenticated (no specific permission) | Get a menu by location with a nested item tree. |
| `POST` | `/menus/:id/items` | `menus:write` | Create a menu item. |
| `PUT` | `/menus/:id/items/:itemId` | `menus:write` | Update a menu item. |
| `DELETE` | `/menus/:id/items/:itemId` | `menus:delete` | Delete a menu item. |
| `POST` | `/menus/:id/reorder` | `menus:write` | Reorder/reparent menu items. |

**Details**

- List query: `page`, `limit` (1–50, default 20). `GET /menus/:id` returns `{ data: { ...menu, items: tree } }`; `GET /menus/location/:location` returns `{ data: menu | null }` (not `404` when missing) and requires authentication.
- Menu body: `{ name, slug, location?, settings? }`; update accepts all optional. Duplicate slug returns `409`.
- Menu item create body: `{ menuId (UUID, required by the schema), label (1–255), url?, itemType ("custom" | "home" | "page" | "post" | "content" | "archive" | "taxonomy"), contentId?, orderPosition? (default 0), parentId?, meta? }`. The route `:id` overrides `menuId` when inserting; a missing `contentId` target returns `404`. Update uses the same fields all optional.
- Reorder body: `{ items: [{ id (UUID), parentId? (UUID | null), orderPosition }] }`; returns `{ success: true }`.

---

## Audit logs

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/audit-logs` | `audit:read` | List audit logs with filters. |
| `GET` | `/audit-logs/stats/summary` | `audit:read` | Get audit statistics. |
| `GET` | `/audit-logs/export` | `audit:read` | Export filtered audit logs as CSV. |
| `GET` | `/audit-logs/:id` | `audit:read` | Get one audit log entry. |

**Details**

- Query for list and export: `page`, `limit` (1–100, default 50), `search`, `userId` (UUID), `entityType`, `entityId`, `action`, `startDate`, `endDate` (ISO datetime or `YYYY-MM-DD`; a date-only end date includes the whole day).
- `GET /audit-logs` returns `{ data: items, pagination }` with user info.
- `GET /audit-logs/stats/summary` returns `{ data: { total, last24h, lastWeek, lastMonth, byAction, byEntity, topUsers } }`.
- `GET /audit-logs/export` returns `Content-Type: text/csv; charset=utf-8` with `Content-Disposition: attachment; filename="audit-logs.csv"`. It is not JSON.

---

## i18n

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/i18n/locales` | Authenticated (no specific permission) | List locales (falls back to built-in defaults when empty; does not insert rows). |
| `GET` | `/i18n/locales/admin` | `i18n:read` | List admin locales; initializes default locales when the table is empty. |
| `POST` | `/i18n/locales/init` | `i18n:write` | Insert any missing default locales. |
| `GET` | `/i18n/locales/:code` | `i18n:read` | Get one locale. |
| `PUT` | `/i18n/locales/:code` | `i18n:write` | Update a locale and invalidate translation cache. |
| `GET` | `/i18n/translations/:locale` | Public | Public translation catalog. |
| `GET` | `/i18n/namespaces` | `i18n:read` | List namespaces with string counts and locale info. |
| `GET` | `/i18n/strings` | `i18n:read` | List/filter translation strings. |
| `POST` | `/i18n/strings` | `i18n:write` | Upsert one translation string. |
| `PUT` | `/i18n/strings/:id` | `i18n:write` | Update one translation string by UUID. |
| `POST` | `/i18n/import` | `i18n:write` | Import JSON or XLIFF strings. |
| `GET` | `/i18n/export` | `i18n:write` | Export JSON or XLIFF for one locale. |
| `GET` | `/i18n/fallbacks` | `i18n:read` | List fallback chains. |
| `PUT` | `/i18n/fallbacks/:locale` | `i18n:write` | Replace a locale fallback chain. |
| `POST` | `/i18n/cleanup` | `i18n:write` | Mark strings obsolete or purge a namespace. |
| `GET` | `/i18n/conflicts` | `i18n:read` | List CMS/Weblate conflicts. |
| `POST` | `/i18n/conflicts/:id/resolve` | `i18n:write` | Resolve a translation conflict. |
| `POST` | `/i18n/webhooks/weblate` | `X-Webhook-Token` (public route) | Receive Weblate webhook updates/cache invalidation. |

**Details**

- Namespaces are `cms` (admin UI) and `plugin.<slug>` (plugins). Themes have no i18n catalog or namespace; no `theme.<slug>` namespace is seeded or exposed.
- Strings live only in `locale_strings`; no JSON locale file is read at runtime. Plugin activation imports JSON/XLIFF files from the plugin's `i18n/` or legacy `locales/` directory on a best-effort basis, and deactivation marks its strings obsolete. `POST /i18n/cleanup` purges obsolete strings after the grace period.
- Cache: server memory L1 (TTL `OKCMS_I18N_CACHE_TTL_SECONDS`, default 300s), Redis L2 with pub/sub invalidation on channel `okcms:i18n:invalidated` when `REDIS_URL` is set, and `sessionStorage` in the admin. `OKCMS_I18N_DISABLE_CACHE=true` disables server caching. Incoming Weblate updates invalidate caches and store stale local edits as conflicts.
- Built-in default locales when the table is empty: `pt-BR`, `en`, `es-ES`, `fr-FR`, `de-DE`, `it-IT`, `pt-PT`, `ru-RU`, `zh-CN`, `ja-JP`, `ko-KR`, `ar-SA`, `he-IL`, `fa-IR`. `pt-BR` cannot be disabled (`400`).
- `PUT /i18n/locales/:code` accepts `{ name?, nativeName?, direction? ("ltr"|"rtl"), dateFormat?, timeFormat?, numberFormat?, currency? (3 chars), isActive?, isRtl?, pluralRules? }`.
- `GET /i18n/translations/:locale` query: `namespaces` (comma-separated; only public namespaces such as `cms` are returned, plugin namespaces are filtered out), `limit` (1–10000), `offset`. Response: `{ data, locale, fallbacks, updatedAt, pagination? }`; `pagination` is included when `limit` is provided. Rate limited to 60/min per IP.
- `GET /i18n/strings` query: `namespace`, `locale`, `search`, `includeObsolete=true`, `page`, `limit` (max 200, default 50). Response: `{ data, pagination }`.
- `POST /i18n/strings` body `{ namespace, locale, key, value, description?, context?, pluralRule? }`; validates ICU messages (invalid returns `400` with `details`) and returns `{ success: true, ...result }`.
- `PUT /i18n/strings/:id` body `{ value, description?, context?, pluralRule? }`; non-UUID returns `404`; returns `{ data: string }`.
- `POST /i18n/import` body `{ namespace?, locale?, format? ("json"|"xliff", default json), content?, strings? (object or array), allowInvalidIcu? }`. XLIFF requires `content` and a locale (body or parsed file); JSON requires namespace+locale and either `content` or `strings`. Returns `{ success: true, upserted, ... }`.
- `GET /i18n/export` requires `locale`; optional `namespace`, `format` (`json` default or `xliff`). JSON returns `{ locale, namespace, data }`; XLIFF returns `application/xliff+xml` as an attachment.
- `PUT /i18n/fallbacks/:locale` body `{ fallbacks: string[] }`; returns `{ data: { locale, chain } }`.
- `POST /i18n/cleanup` body `{ namespace, purge?, gracePeriodDays? }`; returns `{ success: true, ...result }`.
- `GET /i18n/conflicts` query: `locale`, `status` (default `pending`); returns `{ data: conflicts }`. `POST /i18n/conflicts/:id/resolve` body `{ resolution: "local" | "incoming" }`; non-UUID/unknown returns `404`; returns `{ success: true, value }`.
- `POST /i18n/webhooks/weblate` requires `X-Webhook-Token` matching `WEBLATE_WEBHOOK_TOKEN` (`503` when unset, `401` when invalid). Payload accepts `{ namespace?, locale?, timestamp?, changed_keys?, strings?, language? (string or { code }), component? (string or { slug }) }`; native fields derive `locale`/`namespace` and only invalidate cache when `strings` is absent. Invalid timestamps return `400`; invalid ICU returns `400`. If a CMS row was updated after `timestamp`, the incoming value is stored as a conflict instead of overwriting. Returns `{ success: true, upserted, conflicts }`.

---

## SEO

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/seo/config` | `settings:read` | Get SEO/sitemap configuration. |
| `PUT` | `/seo/config` | `settings:write` | Update SEO/sitemap configuration. |
| `POST` | `/seo/sitemap/generate` | `settings:write` | Generate sitemaps and `robots.txt`. |
| `GET` | `/seo/robots` | `settings:read` | Get robots.txt rules configuration. |
| `PUT` | `/seo/robots` | `settings:write` | Update robots.txt rules configuration. |

**Details**

- SEO config object: `{ enabled? (default true), includeLocaleInUrl? (default true), defaultChangefreq? (default weekly), defaultPriority? (0–1, default 0.5), excludedContentTypes? (string[]), excludedTaxonomies? (string[]), maxUrlsPerSitemap? (default 50000), pingSearchEngines? (default true) }`. `PUT` returns `{ success: true }`.
- Robots body: `{ rules: [{ userAgent, allow: string[], disallow: string[] }], sitemap? (URL) }`. Defaults when unset: one rule for `*` allowing `/` and disallowing `/admin/` and `/api/`, and empty sitemap.
- `POST /seo/sitemap/generate` returns `{ success: true, message: "Sitemaps generated successfully" }` or `500 { "error": "Sitemap generation failed" }`. Generated files are written to `SITEMAP_STORAGE_DIR` (default `./storage/sitemaps`) and are served publicly as `/robots.txt`, `/sitemap.xml` (serves `sitemap-index.xml`) and `/sitemap-*.xml`.

---

## Field groups and field types

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/field-groups` | `field-types:read` | List field groups with top-level field counts. |
| `GET` | `/field-groups/:id` | `field-types:read` | Get a group with its normalized field tree. |
| `GET` | `/field-groups/:id/fields` | `field-types:read` | Get only the field tree of a group. |
| `POST` | `/field-groups` | `field-types:write` | Create a field group with optional nested fields. |
| `PUT` | `/field-groups/:id` | `field-types:write` | Update a field group; replaces fields when `fields` is provided. |
| `DELETE` | `/field-groups/:id` | `field-types:delete` | Delete a field group (cascade). |
| `POST` | `/field-groups/:id/reorder` | `field-types:write` | Reorder fields within one scope atomically. |
| `POST` | `/field-groups/:id/fields` | `field-types:write` | Create a field, subfield or layout child. |
| `PUT` | `/field-groups/fields/:fieldId` | `field-types:write` | Update a field. |
| `DELETE` | `/field-groups/fields/:fieldId` | `field-types:delete` | Delete a field with subfields, layouts and choices. |
| `POST` | `/field-groups/fields/:fieldId/duplicate` | `field-types:write` | Duplicate a field with choices, layouts and subfields. |
| `POST` | `/field-groups/:id/choices/reorder` | `field-types:write` | Reorder choices of a field. |
| `POST` | `/field-groups/:id/layouts/reorder` | `field-types:write` | Reorder layouts of a Flexible Content field. |
| `GET` | `/field-groups/types/list` | `field-types:read` | List field types with grouping by category. |
| `GET` | `/field-groups/types/:type` | `field-types:read` | Get one field type. |
| `POST` | `/field-groups/types` | `field-types:write` | Register a field type (plugin). |
| `GET` | `/field-groups/resolve/:contentId` | `content:read` | Resolve active field groups for a content item using location rules. |
| `GET` | `/field-groups/hidden-default-fields` | `field-types:read` | List default fields that can be hidden (core + plugin extensions). |

**Details**

- List query: `page`, `limit` (1–100, default 20), `search` (name/slug/key), `active` (boolean). Response `{ data: groups, pagination }`, where each group includes `fieldsCount` for top-level fields.
- Group create body: `{ name (1–255), slug (1–100), key (1–100, /^[a-z_][a-z0-9_]*$/), position? ("normal"|"side"|"after_title"), style? ("standard"|"seamless"|"grouped"), active? (default true), locationRules? (array of rule groups), hiddenDefaultFields? (string[]), fields? (recursive field array), meta? (object) }`. Duplicate slug/key returns `409`; invalid field types return `400`; duplicate `fieldName` in a scope returns `409`. Update accepts all fields optional; if `fields` is present the tree is replaced.
- Field object: `{ id?, parentFieldId?, layoutId?, name (1–255), fieldName (1–255), type, category?, config? (object), validation? (object), conditionalLogic? (array), sortOrder? (default 0), isRequired? (default false), instructions?, placeholder?, wrapperWidth?, wrapperClass?, fieldVisibility? ("visible"|"hidden"|"admin_only"), choices? ([{ id?, label, value, isDefault?, sortOrder? }]), subfields?, layouts? ({ id?, name, label, display? (default default), min?, max?, sortOrder?, fields? }) }`. Block field types are rejected for group fields (`400`); `fieldName` is unique per sibling scope.
- Location rule group is an array of conditions OR-ed inside the group; groups are AND-ed. Condition: `{ param: "content_type"|"content_slug"|"taxonomy"|"term"|"user_role"|"template"|"post_status"|"block", operator: "eq"|"neq", value: string }`. The resolver currently evaluates `content_type`, `content_slug`, `post_status`, `taxonomy`, `term` and `user_role`; `template` and `block` conditions do not resolve to a value.
- Reorder group fields body: `{ scope: { fieldGroupId (UUID), parentFieldId? (UUID|null), layoutId? (UUID|null) }, orderedIds: UUID[] }`. `scope.fieldGroupId` must equal `:id`; the ordered list must contain every field in the scope exactly once.
- Choices reorder body: `{ fieldId: UUID, orderedIds: UUID[] }`. Layouts reorder body: `{ fieldGroupId: UUID, parentFieldId: UUID, orderedIds: UUID[] }`.
- `POST /field-groups/fields/:fieldId/duplicate` creates a copy named `<name> (copy)` with a unique `fieldName` (`_copy`, `_copy_2`, ...), inserted after the source and cloning choices, layouts and descendants; returns `201 { data: copy }`.
- Field type body: `{ type, label, category, icon?, adminComponentPath?, adminRendererPath?, configSchema? (object), supportsConditions? (default false), isPluginType? (default false), pluginName? }`. Duplicate type returns `409`.
- `GET /field-groups/resolve/:contentId` returns `{ data: resolvedGroups }`; each group includes its field tree.
- `GET /field-groups/hidden-default-fields` returns `{ data: [{ key, label, group, plugin? }] }`. Core keys: `excerpt`, `body`, `featuredImage`, `terms`, `author`, `dates`, `seo`. Plugins extend it through `configSchema.hidableDefaultFields`.
- Trees returned by group endpoints contain fields with `choices`, `subfields` and `layouts` (each layout has `fields`). This route is not registered in `openapi.json` (see the note at the top).

---

## Revisions

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/revisions/content/:id/revisions` | `content:read` | List revisions of a content item. |
| `GET` | `/revisions/content/revisions/:id` | `content:read` | Get a revision with a diff against current content. |
| `GET` | `/revisions/content/revisions/:id/diff` | `content:read` | Get only the diff of a revision against current content. |
| `POST` | `/revisions/content/:id/revisions/:revisionId/restore` | `content:write` | Restore content from a revision. |
| `DELETE` | `/revisions/content/:id/revisions/cleanup` | `content:delete` | Keep the latest 100 revisions and delete older ones. |

**Details**

- List query: `page`, `limit` (1–100, default 20). List items include author info; response `{ data, pagination }`.
- Revision detail/diff responses include `diff` with line diffs for `title`, `body`, `meta`, `seo` and a status object `{ old, new }` when changed. Diff response: `{ data: { revisionId, contentId, diff } }`.
- Restore requires JSON body `{ revisionId: UUID }`; the revision is resolved from the path `:revisionId`, and it must belong to `:id` (otherwise `400`). It creates a pre-restore backup revision, restores `title`, `body`, `meta`, `seo` and `status`, then creates a restore revision; returns `{ data: restored }`.
- Cleanup returns `{ success: true, kept: <count> }` (at most 100).

---

## Scheduling

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/scheduling` | `content:read` | List scheduled actions. |
| `GET` | `/scheduling/:id` | `content:read` | Get a scheduled action. |
| `POST` | `/scheduling` | `content:publish` | Create a scheduled publish/unpublish action. |
| `PUT` | `/scheduling/:id` | `content:publish` | Update a pending scheduled action. |
| `DELETE` | `/scheduling/:id` | `content:publish` | Cancel a pending scheduled action. |
| `POST` | `/scheduling/:id/retry` | `content:publish` | Retry a failed scheduled action. |
| `POST` | `/scheduling/:id/cancel` | `content:publish` | Cancel a pending or processing action. |
| `GET` | `/scheduling/stats/overview` | `content:read` | Get scheduling counts by status/action. |

**Details**

- List query: `page`, `limit` (1–100, default 20), `status` (`pending`, `processing`, `completed`, `failed`, `cancelled`), `action` (`publish`, `unpublish`), `contentId` (UUID).
- Create body: `{ contentId (UUID), action ("publish"|"unpublish"), scheduledAt, recurrence? }`. `scheduledAt` accepts ISO 8601 with `Z`/offset or naive wall time (`YYYY-MM-DDTHH:mm` / date-only); naive values are interpreted in the configured timezone. It must be in the future (`400`). Creating `publish` on an already-published item or `unpublish` on a non-published item returns `400`. `recurrence` is `{ frequency: "daily"|"weekly"|"monthly", interval? (1–365, default 1), endDate?, daysOfWeek? (0–6[]), dayOfMonth? (1–31) }`; it is stored and not expanded by the backend. Returns `201 { data: schedule }`.
- Update accepts any create field optional and only works while status is `pending`; an updated future `scheduledAt` re-queues the job. `DELETE` only cancels `pending` actions. `POST /:id/cancel` accepts `pending` or `processing`.
- Retry only works on `failed` actions with `attempts < 3`; it resets status/attempts, queues the job and returns `{ success: true }`.
- Overview response: `{ data: { total: { pending, processing, completed, failed, cancelled, overdue }, byAction } }`, where `byAction` maps each action present in the data to its count.

---

## Dashboard

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/dashboard/stats` | `content:read` | Get dashboard counters, recent content/media, and period changes. |
| `GET` | `/dashboard/activity` | `content:read` | Get the 20 most recent audit-log activities. |
| `GET` | `/dashboard/published` | `content:read` | Get the count of published content updated in the last 30 days. |

- `GET /dashboard/stats` returns `{ users, posts, published, drafts, media, comments, pendingComments, scheduled, recentContent, recentMedia, changes, changeTypes }`.
- `GET /dashboard/activity` returns `{ data: [{ id, action, entityType, entityId, createdAt, user }] }`.
- `GET /dashboard/published` returns `{ data: { published: <count> } }` (it is a statistic, not a content list).

---

## Collaboration

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/collaboration/config` | `content:read` | Get the collaboration enabled flag. |
| `PATCH` | `/collaboration/config` | `settings:write` | Set the collaboration enabled flag. |
| `GET` | `/collaboration/sessions` | `content:read` | List active collaboration sessions. |
| `POST` | `/collaboration/sessions/:contentId/terminate` | `content:write` | Persist and terminate a collaboration session. |
| `GET` | `/collaboration/stats` | `content:read` | Get collaboration runtime statistics. |

**Details**

- Config responses are `{ enabled: boolean }`; `PATCH` body `{ enabled: boolean }` and persists option `collaboration_enabled` (default enabled when unset).
- Sessions response: `{ sessions: [{ contentId, contentTitle, contentType, activeUsers, connectedUsers, createdAt, lastActivity }] }`; some fields are placeholders in the current implementation.
- Terminate returns `{ success: true }`; stats returns the collaboration stats object directly.
- WebSocket collaboration (not a regular HTTP route): `GET /api/v1/collaboration/:contentId` with `Upgrade: websocket`. Authentication is required via `?token=<JWT access token>` or the `access_token` cookie. The user must be active and be an admin or have a `content` write/update/create permission; otherwise the upgrade returns `401`/`403`.

---

## Email templates

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/email-templates` | `settings:read` | List available templates. |
| `GET` | `/email-templates/:name` | `settings:read` | Read a template's source. |
| `PUT` | `/email-templates/:name` | `settings:write` | Create or update a template. |
| `DELETE` | `/email-templates/:name` | `settings:write` | Delete a template file. |

- `GET /email-templates` returns `{ data: [{ name }] }`; `GET /:name` returns `{ data: { name, source } }`.
- `PUT /:name` body `{ source (non-empty string) }`; returns `{ success: true, name }`.
- Invalid template names return `400`; unknown templates return `404`; deletion returns `{ success: true, name }`.

---

## Notifications

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/notifications` | Authenticated (own notifications only) | List the current user's notifications. |
| `POST` | `/notifications/read-all` | Authenticated | Mark all of the current user's notifications as read. |
| `POST` | `/notifications/:id/read` | Authenticated | Mark one notification as read. |

- `GET /notifications` query: `page`, `limit` (1–100, default 20), `unreadOnly` (`true` or `false`). Response: `{ data, unreadCount, pagination }`.
- `POST /notifications/read-all` returns `{ success: true, updated: <count> }`.
- `POST /notifications/:id/read` returns `{ success: true }`; notifications owned by another user or missing return `404`.

---

## Search

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/search` | Authenticated (no specific permission) | Global search across content, taxonomies and media. |
| `GET` | `/search/content` | Authenticated (no specific permission) | Search content only. |

- `GET /search` query: `q` (required, 1–200), `type` (`all`, `content`, `taxonomies`, `media`; default `all`), `page`, `limit` (1–100, default 20), `contentType` (UUID), `status` (`DRAFT`, `PUBLISHED`, `TRASHED`, `PENDING`). Response: `{ data: { content?, taxonomies?, media?, total }, pagination }`. `total` sums only content results; taxonomy and media sections are returned without adding to `total`.
- `GET /search/content` query: `q` (required, 1–200), `contentType`, `status`, `page`, `limit` (1–100, default 20). Response: `{ data, pagination }` with contentType, author name, published/updated dates. Both search routes require authentication but no specific permission.

---

## Customer authentication (outside `/api/v1`)

These public routes are provided for themes and are not part of the `/api/v1` OpenAPI contract:

| Method | Path | Description |
|---|---|---|
| `POST` | `/customer/login` | Customer login; sets `access_token`/`refresh_token` cookies and returns `{ accessToken, refreshToken, customer }`. |
| `POST` | `/customer/register` | Customer registration; returns `201 { accessToken, refreshToken, customer }` and sets cookies. |
| `POST` | `/customer/refresh` | Rotate customer tokens from the `refresh_token` cookie; returns `{ accessToken, refreshToken }`. |
| `POST` | `/customer/logout` | Delete the customer session and clear cookies; returns `{ ok: true }`. |
| `POST` | `/customer/forgot-password` | Request a customer password reset; always returns `{ ok: true }`. |
| `POST` | `/customer/reset-password` | Reset a customer password with a token; returns `{ ok: true }` and clears cookies. |

Bodies: login/register use email/password (register also accepts `name`, `locale`, `timezone`); refresh/logout use the cookie; forgot uses `{ email }`; reset uses `{ token, password }`. Customer JWTs carry the `customer` role and `content:read` permission.

---

## System and public site routes (outside `/api/v1`)

### System

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Liveness check: `{ status: "ok", timestamp }`. |
| `GET` | `/health/ready` | Readiness check with database test; returns `503 { status: "not_ready", database: "unavailable", timestamp }` on failure. |
| `GET` | `/metrics` | Prometheus text metrics (`text/plain; version=0.0.4`). |
| `GET` | `/api/openapi.json` | OpenAPI 3.1 document built from `openApiRoutes` and `openApiSchemas`. |

### Static assets

| Method | Path | Description |
|---|---|---|
| `GET` | `/admin` | Redirects to `/admin/`. |
| `GET` | `/admin/*` | Admin SPA static assets, with extensionless fallback to `index.html`. |
| `GET` | `/themes/*` | Theme assets (in development may proxy to `OKCMS_THEME_DEV_URL`). |
| `GET` | `/plugins/*` | Plugin admin bundles from `dist/plugins/<slug>/...`. |
| `GET` | `/storage/media/*` | Media files from the local storage driver (`MEDIA_UPLOAD_DIR`, default `./storage/media`). |
| `GET` | `/favicon.ico`, `/favicon.svg` | Favicons when present. |
| `GET` | `/robots.txt` | Generated robots file from `SITEMAP_STORAGE_DIR`. |
| `GET` | `/sitemap.xml` | Serves `sitemap-index.xml` from `SITEMAP_STORAGE_DIR`. |
| `GET` | `/sitemap-*` | Serves a named generated sitemap; the path must end in `.xml` (`sitemap-<name>.xml`). |

### Theme SSR

| Method | Path | Description |
|---|---|---|
| `GET` | `/preview/:token` | Validate a preview token and render the active theme in preview mode. Invalid/expired tokens return an HTML `404` page. Single-use tokens are marked used. Response includes `X-Preview-Mode` and `X-Preview-Token`. |
| `GET` | `*` | Catch-all SSR page render for the active theme. Accepts `?preview=<token>` or `X-Preview-Token`; paths with a file extension return `404` JSON instead of HTML. When the active theme is headless, public page requests return `404 { "error": "Not found" }`. |

---

## OpenAPI and documentation corrections

- OpenAPI reports 203 operations and 78 component schemas (76 request schemas plus `JsonResponse` and `ErrorResponse`) because `GET /api/v1/field-groups/hidden-default-fields` is absent from its route registry; the actual API has 204 `/api/v1` routes.
- The OpenAPI `bearerAuth` scheme describes JWT, but the server only accepts `Authorization: Bearer okcms_...` for API keys. Session JWTs are cookie-only.
- The OpenAPI summary calls `GET /api/v1/i18n/locales` "List public locales", but the auth middleware does not list it as a public path: it requires an authenticated session or API key (with no specific permission). Only `GET /api/v1/i18n/translations/:locale` is public.
- The previous version of this document documented nonexistent `/content/:id/translations` and `/content/:id/translate` routes, wrong revisions paths, `/users/roles` instead of `/users/roles/list` and `/users/permissions/list`, wrong dashboard/published semantics, a `422` validation status, and omitted API key authentication and many implemented routes. Those were corrected against the source code.
