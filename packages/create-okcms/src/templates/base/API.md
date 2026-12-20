# API Reference — OkCMS

All API endpoints follow REST conventions under `/api/v1`.

Authentication uses **JWT + HttpOnly cookies** with **CSRF protection** on mutating endpoints (POST/PUT/PATCH/DELETE).

Base URL: `http://localhost:3000/api/v1`

The machine-readable OpenAPI document is available at `GET /api/openapi.json`. It contains every mounted v1 operation, path parameters, query parameters, request bodies, reusable error responses, authentication schemes, and the Zod-generated JSON Schema for every request contract. The document currently exposes 206 operations and 85 generated schemas; the `x-zod-generation` extension reports these counts at runtime. Read-only API responses are `no-store` by default; operators may set `OKCMS_API_CACHE_SECONDS` to enable private response caching.

---

## Authentication

### POST /api/v1/auth/login
Authenticate a user and set HttpOnly cookies (`access_token`, `refresh_token`, `csrf_token`, `session_expires_at`).

**Request body:**
```json
{
  "email": "admin@okcms.local",
  "password": "admin123"
}
```

**Response (200):**
```json
{
  "user": {
    "id": "uuid",
    "email": "admin@okcms.local",
    "name": "Admin",
    "avatarUrl": null,
    "locale": "pt-BR",
    "timezone": "UTC",
    "roles": ["admin"],
    "permissions": ["content:read", "content:write", ...]
  }
}
```

### POST /api/v1/auth/logout
Clear all authentication cookies.

**Response (200):** `{ "success": true }`

### POST /api/v1/auth/refresh
Renew the access token using the refresh token cookie.

**Response (200):** `{ "success": true }`

### GET /api/v1/auth/me
Return the currently authenticated user.

**Response (200):** `{ "user": { ... } }`

### POST /api/v1/auth/register
Create a new user. First user created becomes admin automatically.

**Request body:**
```json
{
  "email": "user@example.com",
  "password": "securepassword",
  "name": "User Name"
}
```

**Response (201):** `{ "user": { "id": "...", "email": "...", "name": "..." } }`

### POST /api/v1/auth/forgot-password
Request a password reset token sent via email.

**Request body:**
```json
{
  "email": "user@example.com"
}
```

### POST /api/v1/auth/reset-password
Reset password using a valid reset token.

**Request body:**
```json
{
  "token": "reset-token",
  "password": "newpassword"
}
```

---

## Content

### GET /api/v1/content
List content with pagination and filters.

**Query params:** `page`, `limit`, `search`, `status` (DRAFT/PUBLISHED/TRASHED/PENDING), `contentType` (id or slug), `author`, `dateFrom`, `dateTo` (ISO timestamps), `sortBy`, `sortOrder`

**Response:**
```json
{
  "data": [{ "id": "...", "title": "...", "slug": "...", "status": "PUBLISHED", ... }],
  "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

### GET /api/v1/content/:id
Get a single content item by ID.

### POST /api/v1/content
Create new content.

**Request body:**
```json
{
  "contentTypeId": "uuid",
  "title": "My Post",
  "slug": "my-post",
  "excerpt": "...",
  "body": {},
  "status": "DRAFT",
  "seo": {},
  "featuredImageId": null,
  "parentId": null,
  "locale": "pt-BR",
  "meta": {},
  "termIds": []
}
```

### PUT /api/v1/content/:id
Update content.

### POST /api/v1/content/:id/publish
Publish content (status → PUBLISHED).

### POST /api/v1/content/:id/unpublish
Unpublish content (status → DRAFT).

### DELETE /api/v1/content/:id
Move content to trash (soft delete). If already TRASHED, permanent delete.

### PATCH /api/v1/content/bulk
Apply `publish`, `draft`, or `trash` to up to 100 content IDs.

### GET /api/v1/revisions/content/:id/revisions
List content revisions.

### GET /api/v1/revisions/content/revisions/:id
Get a specific revision.

### POST /api/v1/revisions/content/:id/revisions/:revisionId/restore
Restore a revision.

### GET /api/v1/revisions/content/revisions/:id/diff
Get diff between a revision and the current content.

### GET /api/v1/content/:id/translations
List translations of content.

### POST /api/v1/content/:id/translate
Create a translation.

### GET /api/v1/content/types/list
List content types. Each item includes the taxonomies attached to the type.

### GET /api/v1/content/types/:id
Get a content type.

### GET /api/v1/content/types/:id/taxonomies
List the taxonomies attached to a content type.

### POST /api/v1/content/types
Create a content type.

### PUT /api/v1/content/types/:id
Update a content type.

### DELETE /api/v1/content/types/:id
Delete a content type.

---

## Media

### GET /api/v1/media
List media with pagination and filters.

**Query params:** `page`, `limit`, `search`, `mimeType`, `dateFrom`, `dateTo` (ISO timestamps), `sortBy`, `sortOrder`

### GET /api/v1/media/:id
Get media details.

### POST /api/v1/media/upload
Upload a file (multipart/form-data).

### PUT /api/v1/media/:id
Update media metadata.

### PUT /api/v1/media/:id/file
Replace media file.

### DELETE /api/v1/media/:id
Delete media (file removed from storage).

### POST /api/v1/media/bulk-delete
Delete up to 100 media IDs and their stored files.

### POST /api/v1/media/migrate
Trigger media migration between storage drivers.

**Request body:**
```json
{
  "from": "local",
  "to": "s3",
  "batchSize": 100,
  "dryRun": false
}
```

### GET /api/v1/media/storage/config
Get storage driver configuration.

### PUT /api/v1/media/storage/config
Update storage configuration.

### GET /api/v1/media/storage/drivers
List configured storage drivers.

### POST /api/v1/media/storage/test
Test a storage driver connection.

---

## Users & Roles

### GET /api/v1/users
List users.

### GET /api/v1/users/:id
Get user details.

### POST /api/v1/users
Create user.

### PUT /api/v1/users/:id
Update user.

### DELETE /api/v1/users/:id
Delete user.

### PATCH /api/v1/users/bulk
Activate, deactivate, or delete up to 100 users. The authenticated user is never deleted by a bulk request.

### GET /api/v1/users/roles
List roles.

### POST /api/v1/users/roles
Create role.

### PUT /api/v1/users/roles/:id
Update role.

### DELETE /api/v1/users/roles/:id
Delete role.

### POST /api/v1/users/:id/password
Change a user's password. Requires `users:write`.

---

## Settings

### GET /api/v1/settings
List settings by group.

**Query param:** `group`

### GET /api/v1/settings/groups/public
List the options whose visibility is `public`. No session required; the admin SPA reads them before sign-in.

### PATCH /api/v1/settings/bulk
Batch update settings.

#### Date/Time Settings
Three public options control date/time presentation and interpretation across the admin:

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `timezone` | string | `UTC` | IANA timezone name (e.g. `America/Sao_Paulo`, `America/New_York`, `Europe/London`, `Asia/Kathmandu`). Invalid values fall back to `UTC`. |
| `date_format` | string | `DD/MM/YYYY` | Date pattern using the closed token set `YYYY`, `MM`, `DD` plus literal separators (`/ - :` space `,`). Unknown tokens fall back to the default. |
| `time_format` | string | `HH:mm` | Time pattern using the closed token set `HH`, `hh`, `mm`, `a` plus literal separators. Unknown tokens fall back to the default. |

These are served by `GET /api/v1/settings/groups/public` (`visibility = 'public'`). They are **completely isolated from UI locale/translation** — changing the admin language never changes the timezone or date formats, and vice versa.

All timestamps are stored in the database as UTC and exchanged over the API as UTC ISO 8601 strings (`...Z`). Naive `datetime-local` values (`YYYY-MM-DDTHH:mm`, no offset) sent by the admin are interpreted in the configured `timezone` before being stored as UTC.

---

## Settings History

### GET /api/v1/settings/history/:key
List the history of one option.

---

## Email Templates

### GET /api/v1/email-templates
List email templates.

### GET /api/v1/email-templates/:name
Get email template.

### PUT /api/v1/email-templates/:name
Create or update email template.

### DELETE /api/v1/email-templates/:name
Delete email template.

---

## Themes

### GET /api/v1/themes
List themes.

### POST /api/v1/themes/sync
Sync themes from disk.

### POST /api/v1/themes/:id/activate
Activate theme.

### POST /api/v1/themes/:id/deactivate
Deactivate theme.

### PATCH /api/v1/themes/:id/config
Update theme config.

### POST /api/v1/themes/:id/preview-token
Generate preview token.

### GET /api/v1/themes/:id/config/export
Export theme config.

### POST /api/v1/themes/:id/config/import
Import theme config.

---

## Plugins

### GET /api/v1/plugins
List plugins.

### POST /api/v1/plugins/install
Install plugin.

**Request body:**
```json
{
  "source": "./plugins/my-plugin",
  "version": null
}
```

### POST /api/v1/plugins/:id/activate
Activate plugin.

### POST /api/v1/plugins/:id/deactivate
Deactivate plugin.

### GET /api/v1/plugins/:id/config
Get plugin config.

### PUT /api/v1/plugins/:id/config
Update plugin config.

### DELETE /api/v1/plugins/:id
Uninstall plugin.

---

## Webhooks

### GET /api/v1/webhooks
List webhooks.

### POST /api/v1/webhooks
Create webhook.

**Request body:**
```json
{
  "name": "My Webhook",
  "url": "https://example.com/webhook",
  "events": ["content.created", "content.published"],
  "authType": "hmac_sha256",
  "authConfig": { "secret": "my-secret" }
}
```

### PUT /api/v1/webhooks/:id
Update webhook.

### DELETE /api/v1/webhooks/:id
Delete webhook.

### POST /api/v1/webhooks/:id/test
Send test webhook.

### GET /api/v1/webhooks/:id/logs
Get webhook execution logs.

### GET /api/v1/webhooks/dead-letter
List webhook deliveries that exhausted automatic retries.

### POST /api/v1/webhooks/dead-letter/:id/retry
Requeue one dead-letter delivery for manual retry.

### GET /api/v1/webhooks/events/list
List available webhook events.

---

## API Keys

### GET /api/v1/api-keys
List API keys.

### POST /api/v1/api-keys
Create API key.

**Request body:**
```json
{
  "name": "My Key",
  "expiresAt": "2026-12-31T23:59",
  "oneTime": false
}
```

**`expiresAt` format:** Accepts UTC ISO 8601 (`2026-12-31T23:59:00Z`), explicit offset (`2026-12-31T23:59:00+02:00`), or naive wall time (`2026-12-31T23:59`). Naive values are interpreted in the configured `timezone` setting (default `UTC`) and stored as UTC.

### GET /api/v1/api-keys/:id
Get API key details.

### DELETE /api/v1/api-keys/:id
Revoke/delete API key.

---

## Comments

### GET /api/v1/comments
List comments with filters.

### POST /api/v1/comments
Create comment.

### PUT /api/v1/comments/:id
Update comment (approve, reject, mark spam).

### DELETE /api/v1/comments/:id
Delete comment.

---

## Taxonomies

### GET /api/v1/taxonomies
List taxonomies.

### POST /api/v1/taxonomies
Create taxonomy.

### GET /api/v1/taxonomies/:id
Get taxonomy details.

### PUT /api/v1/taxonomies/:id
Update taxonomy.

### DELETE /api/v1/taxonomies/:id
Delete taxonomy.

### GET /api/v1/taxonomies/:id/terms
List the terms of a taxonomy.

**Query params:** `page`, `limit`, `search`, `parentId`

### POST /api/v1/taxonomies/:taxonomyId/content-types
Attach a content type to a taxonomy.

**Request body:** `{ "contentTypeId": "<uuid>" }`

### DELETE /api/v1/taxonomies/:id/content-types/:contentTypeId
Detach a content type from a taxonomy.

### POST /api/v1/taxonomies/:taxonomyId/terms
Create taxonomy term.

### PUT /api/v1/taxonomies/:taxonomyId/terms/:termId
Update taxonomy term.

### DELETE /api/v1/taxonomies/:taxonomyId/terms/:termId
Delete taxonomy term.

---

## Menus

### GET /api/v1/menus
List menus.

### POST /api/v1/menus
Create menu.

### GET /api/v1/menus/:id
Get menu details.

### PUT /api/v1/menus/:id
Update menu.

### DELETE /api/v1/menus/:id
Delete menu.

### POST /api/v1/menus/:menuId/items
Create menu item.

### PUT /api/v1/menus/:menuId/items/:itemId
Update menu item.

### DELETE /api/v1/menus/:menuId/items/:itemId
Delete menu item.

### POST /api/v1/menus/:menuId/reorder
Reorder menu items.

---

## Field Types (Field Groups)

### GET /api/v1/field-groups
List field groups.

### GET /api/v1/field-groups/:id
Get field group details with the normalized field tree (choices, subfields, layouts).

### POST /api/v1/field-groups
Create a field group.

### PUT /api/v1/field-groups/:id
Update a field group and replace its field tree when `fields` is provided.

### DELETE /api/v1/field-groups/:id
Delete a field group.

### POST /api/v1/field-groups/:id/reorder
Reorder fields within a scope (`scope.fieldGroupId`, optional `parentFieldId` and `layoutId`).

### POST /api/v1/field-groups/:id/fields
Create a field, subfield or layout field.

### PUT /api/v1/field-groups/fields/:fieldId
Update a field.

### DELETE /api/v1/field-groups/fields/:fieldId
Delete a field and its subfields, layouts and choices.

### POST /api/v1/field-groups/fields/:fieldId/duplicate
Duplicate a field with its choices, layouts and subfields.

### POST /api/v1/field-groups/:id/choices/reorder
Reorder the choices of a field.

### POST /api/v1/field-groups/:id/layouts/reorder
Reorder the layouts of a Flexible Content field.

### GET /api/v1/field-groups/resolve/:contentId
Resolve active field groups for a content item using Location Rules.

### GET /api/v1/field-groups/types/list
List available field types (core and plugin types), grouped by category.

### GET /api/v1/field-groups/hidden-default-fields
List default `ContentPage` fields that can be hidden when a field group is applied
(`excerpt`, `body`, `featuredImage`, `terms`, `author`, `dates`, `seo`). Extensible by
plugins via `configSchema.hidableDefaultFields` on field type extensions.

### GET /api/v1/field-groups/types/:type
Get a field type by type identifier.

### POST /api/v1/field-groups/types
Register a field type (plugin).

---

## Revisions

### GET /api/v1/revisions/content/:id/revisions
List content revisions.

### GET /api/v1/revisions/content/revisions/:id
Get revision details.

### POST /api/v1/revisions/content/:id/revisions/:revisionId/restore
Restore revision.

### GET /api/v1/revisions/content/revisions/:id/diff
Get revision diff.

---

## Scheduling

### GET /api/v1/scheduling
List scheduled actions.

### POST /api/v1/scheduling
Create scheduled action.

**Request body:**
```json
{
  "contentId": "uuid",
  "action": "publish",
  "scheduledAt": "2026-06-15T09:30",
  "recurrence": {
    "frequency": "daily",
    "interval": 1,
    "endDate": "2026-12-31",
    "daysOfWeek": [1, 3, 5],
    "dayOfMonth": 1
  }
}
```

**`scheduledAt` / `recurrence.endDate` format:** Accepts UTC ISO 8601 (`2026-06-15T09:30:00Z`), explicit offset (`2026-06-15T09:30:00+02:00`), or naive wall time (`2026-06-15T09:30` or `2026-12-31` for date-only). Naive values are interpreted in the configured `timezone` setting (default `UTC`) and stored as UTC. `recurrence.endDate` is normalized to midnight UTC at the configured timezone; no recurrence expansion is performed by the backend.

### GET /api/v1/scheduling/:id
Get scheduled action details.

### PUT /api/v1/scheduling/:id
Update scheduled action.

### DELETE /api/v1/scheduling/:id
Delete scheduled action.

---

## Webhooks (Public Events)

### GET /api/v1/webhooks/events/list
List available webhook events.

---

## SEO

### GET /api/v1/seo/config
Get SEO configuration.

### PUT /api/v1/seo/config
Update SEO configuration.

### GET /api/v1/seo/robots
Get robots.txt configuration.

### PUT /api/v1/seo/robots
Update robots.txt configuration.

### POST /api/v1/seo/sitemap/generate
Trigger sitemap generation.

---

## i18n

UI translations live in the `locale_strings` table (database is the source of
truth). See `docs/i18n-for-theme-plugin-devs.md` for the full workflow.

### GET /api/v1/i18n/locales
List locales.

### GET /api/v1/i18n/locales/admin
List locales (admin). Requires `i18n:read`.

### POST /api/v1/i18n/locales/init
Initialize default locales. Requires `i18n:write`.

### GET /api/v1/i18n/locales/:code
Get locale details. Requires `i18n:read`.

### PUT /api/v1/i18n/locales/:code
Update locale. Requires `i18n:write`; invalidates translation cache.

### GET /api/v1/i18n/translations/:locale
Public catalog (core `cms` namespace only). Plugin namespaces are never exposed
publicly and are loaded on demand in the admin UI per plugin page.
Query params: `namespaces` (CSV, e.g. `cms`), `limit`,
`offset`. Response: `{ data, locale, fallbacks, updatedAt, pagination? }`. Rate
limited to 60 requests/min per IP.

### GET /api/v1/i18n/namespaces
List namespaces with string counts, locales and latest update. Requires `i18n:read`.

### GET /api/v1/i18n/strings
List/filter translation strings. Requires `i18n:read`. Query params: `namespace`,
`locale`, `search`, `includeObsolete`, `page`, `limit`.

### POST /api/v1/i18n/strings
Upsert one string (`{ namespace, locale, key, value, description?, context?, pluralRule? }`).
Requires `i18n:write`. ICU syntax is validated; invalid strings return 400.

### PUT /api/v1/i18n/strings/:id
Update one string (`{ value, description?, context?, pluralRule? }`). Requires
`i18n:write`; validates ICU and invalidates cache.

### POST /api/v1/i18n/import
Import JSON or XLIFF (`{ namespace?, locale?, format: 'json'|'xliff', content?,
strings?, allowInvalidIcu? }`). Requires `i18n:write`; validates ICU per string.

### GET /api/v1/i18n/export
Export JSON or XLIFF. Requires `i18n:write`. Query params: `locale` (required),
`namespace`, `format` (`json` default, `xliff`).

### GET /api/v1/i18n/fallbacks
List fallback chains. Requires `i18n:read`.

### PUT /api/v1/i18n/fallbacks/:locale
Replace a fallback chain (`{ "fallbacks": ["pt", "en"] }`). Requires `i18n:write`.

### POST /api/v1/i18n/cleanup
Mark strings obsolete or purge a namespace (`{ namespace, purge?, gracePeriodDays? }`).
Requires `i18n:write`.

### GET /api/v1/i18n/conflicts
List CMS/Weblate conflicts. Requires `i18n:read`. Query params: `locale`, `status`.

### POST /api/v1/i18n/conflicts/:id/resolve
Resolve a conflict (`{ "resolution": "local" | "incoming" }`). Requires `i18n:write`.

### POST /api/v1/i18n/webhooks/weblate
Weblate webhook. Requires header `X-Webhook-Token` matching `WEBLATE_WEBHOOK_TOKEN`
(returns 503 when unset, 401 when invalid). Exempt from CSRF.
Payload: `{ namespace?, locale?, timestamp?, changed_keys?, strings? }`.
The native Weblate payload fields `language` (string or `{ code }`) and `component`
(string or `{ slug }`) are accepted as well; they derive `locale` / `namespace` and
invalidate the translation cache. Without `strings`, only cache invalidation runs.
Local edits newer than `timestamp` are stored as conflicts instead of overwritten.

---

## Audit Logs

### GET /api/v1/audit-logs
List audit logs with filters.

### GET /api/v1/audit-logs/stats
Get audit log statistics.

---

## Dashboard

### GET /api/v1/dashboard/stats
Get dashboard statistics.

### GET /api/v1/dashboard/activity
Get recent dashboard activity.

### GET /api/v1/dashboard/published
Get recently published content.

---

## Search

### GET /api/v1/search
Search content.

---

## Notifications

### GET /api/v1/notifications
List notifications.

---

## Authentication Details

### Authentication Header
Authenticated requests (except login) require the `access_token` cookie. The frontend should send cookies with `credentials: 'include'`.

### CSRF Protection
Mutating endpoints (POST/PUT/DELETE) require a valid CSRF token. The CSRF token is stored in the `csrf_token` cookie and must be sent as the `X-CSRF-Token` header.

### Rate Limiting
Login endpoint is rate-limited by IP and email to prevent brute force attacks.

### Response Format
All API responses follow this structure:

**Success:**
```json
{
  "data": { ... },
  "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

**Error:**
```json
{
  "error": "Error message"
}
```

HTTP status codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `429` - Rate Limit Exceeded
- `500` - Internal Server Error
