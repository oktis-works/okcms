# i18n for Theme and Plugin Developers

The OkCMS UI catalog is stored in the `locale_strings` database table. Every
theme and plugin owns a namespace and contributes its own strings to that
namespace. Runtime code never reads locale JSON files; JSON files are only seed
sources imported into the database.

## 1. How it works

- **Source of truth:** `locale_strings` (`namespace`, `key`, `locale`, `value`,
  `description`, `checksum`, `is_obsolete`, `updated_at`).
- **Namespaces:** `cms` (core), `theme.<slug>` (themes), `plugin.<slug>` (plugins).
- **Keys:** a key always contains its namespace prefix, for example
  `theme.default.theme.search` or `plugin.seo.settings.title`. The same key can
  exist in another namespace without colliding because the unique constraint is
  `(namespace, key, locale)`.
- **Format:** every value is an ICU MessageFormat string (`{name}`,
  `{count, plural, one {# item} other {# items}}`,
  `{gender, select, female {Her profile} other {Their profile}}`).
- **Fallback chain:** requests resolve the requested locale, then the chain from
  `locale_fallback` (for example `pt-BR -> pt -> en`), then the raw key. The
  default chains are seeded during `db:seed`; edit them in the admin API or with
  `PUT /api/v1/i18n/fallbacks/:locale`.
- **Cache:** server memory cache (L1) with TTL (`OKCMS_I18N_CACHE_TTL_SECONDS`,
  default 300 seconds), Redis cache plus pub/sub invalidation (L2) when
  `REDIS_URL` is set, and `sessionStorage` in the admin client.

## 2. Themes

### 2.1 Declare the namespace

Add `i18nNamespace` to `themes/<slug>/theme.json`:

```json
{
  "name": "My Theme",
  "slug": "my-theme",
  "i18nNamespace": "theme.my-theme"
}
```

If omitted, the namespace defaults to `theme.<slug>`.

### 2.2 Seed files

Put seed catalogs under `themes/<slug>/locales/<locale>.json`. Keys must include
the full namespace prefix:

```json
{
  "theme.my-theme.header": {
    "search": "Search",
    "results": "{count, plural, one {# result} other {# results}}"
  }
}
```

When the theme is activated (or during `okcms db:seed`), OkCMS imports every
`locales/*.json` file into `locale_strings` under the theme namespace. Imported
rows are marked active again, so a theme that was deactivated and later
activated recovers its strings automatically.

Use the CLI to import a single locale without activating the theme:

```bash
okcms i18n:import --format=json --namespace=theme.my-theme --locale=en --file=themes/my-theme/locales/en.json
```

### 2.3 Use translations in components

`LocaleProvider` receives the already-merged catalog from SSR (`PageData.translations`)
and exposes ICU formatting through the shared theme SDK translator:

```tsx
import { useTranslations } from '../lib/LocaleProvider';

export function Header() {
  const t = useTranslations();
  return (
    <header>
      <h1>{t('theme.my-theme.header.search')}</h1>
      <p>{t('theme.my-theme.header.results', { count: 3 })}</p>
    </header>
  );
}
```

You can also pass `defaultNamespace="theme.my-theme"` to `LocaleProvider` and call
short keys such as `t('header.search')`.

For a custom entry point or server-side helpers, use the SDK directly:

```ts
import { createTranslator, formatIcuMessage } from '@oktis-works/okcms/theme-sdk';

const t = createTranslator(pageData.translations, pageData.locale, 'theme.my-theme');
const title = t('header.search');
const label = formatIcuMessage('{count, plural, one {# item} other {# items}}', 'en', { count: 2 });
```

### 2.4 SSR and hydration

`GET /api/v1/i18n/translations/:locale` returns core, active theme and enabled
plugin strings. `buildPageData()` calls `loadTranslationCatalog()` and puts the
flat map in `pageData.translations`; the theme HTML embeds the same payload for
hydration, so the first render has no raw keys.

### 2.5 Escape literal braces

ICU treats `{` and `}` as argument syntax. To print literal braces, quote them:

```json
{
  "theme.my-theme.example": "'{' \"token\": \"value\" '}'"
}
```

## 3. Plugins

### 3.1 Manifest

Add the namespace and supported locales to `plugins/<slug>/plugin.json`:

```json
{
  "slug": "seo",
  "i18nNamespace": "plugin.seo",
  "locales": ["pt-BR", "en"]
}
```

`i18nNamespace` is optional; the default is `plugin.<slug>`.

### 3.2 Seed files

Put catalogs in `plugins/<slug>/locales/<locale>.json`:

```json
{
  "plugin.seo.settings": {
    "title": "SEO settings",
    "saved": "Settings saved"
  }
}
```

Strings are imported when the plugin is activated, when it is installed through
`okcms plugin:install`, and during `okcms db:seed`.

Lifecycle rules:

- **Activation:** imports the plugin catalog and reactivates obsolete strings.
- **Deactivation:** marks the namespace strings as `is_obsolete = true`; rows
  stay in the database.
- **Uninstall:** marks the namespace strings as obsolete. Purge later with
  `okcms i18n:cleanup --namespace=plugin.seo --grace-period-days=30`.

### 3.3 Admin UI components

Plugin admin bundles get the admin SDK through `window.OkCMSAdminSDK`. The
`useTranslation()` hook accepts full keys; the hook and the `registerNamespace`
helper are available in the bundle:

```tsx
const sdk = (window as any).OkCMSAdminSDK;

export function SeoSettingsPage() {
  const { t } = sdk.useTranslation();
  return <h1>{t('plugin.seo.settings.title')}</h1>;
}

// Optional: register explicitly if you render outside the standard plugin loader.
sdk.registerNamespace('plugin.seo');
```

The admin SPA registers `plugin.<slug>` (or the manifest's `i18nNamespace`)
automatically for every enabled plugin and for plugin pages opened through
`/admin/plugins/:slug/*`. Registering a namespace triggers a translation reload.

Keys without a namespace prefix (`t('settings.title')`) first try the core
namespace and then a unique suffix match across loaded namespaces. Always prefer
the full `plugin.<slug>.*` key to avoid ambiguity.

### 3.4 Server-side strings

Server routes can read the catalog or resolve a key with the same database
service:

```ts
import { loadCatalog, resolveKey } from '@oktis-works/okcms';

const catalog = await loadCatalog('pt-BR', ['plugin.seo']);
const title = await resolveKey('plugin.seo', 'plugin.seo.settings.title', 'pt-BR');
```

E-mail templates and notifications that render on the server should resolve the
recipient locale through `getFallbackChain(locale)` and `resolveKey`.

## 4. CLI workflow

```bash
# 1. Find keys used in admin, themes and plugins; create missing keys (English)
okcms i18n:extract --locale=en
okcms i18n:extract --locale=en --dry-run

# 2. Check missing keys, unused keys and invalid ICU syntax
okcms i18n:validate --namespace=theme.my-theme --locale=en

# 3. Generate TypeScript types from the database
okcms i18n:types --output=packages/cms/admin/src/i18n/keys.generated.ts

# 4. Export/import JSON or XLIFF (Weblate-ready)
okcms i18n:export --locale=pt-BR --namespace=plugin.seo --format=xliff --output=./i18n-export/seo-pt-BR.xliff
okcms i18n:import --format=xliff --locale=pt-BR --file=./i18n-import/seo-pt-BR.xliff

# 5. Migrate a legacy JSON catalog into the database
okcms i18n:migrate-json --file=./en.json --namespace=cms --locale=en

# 6. Clean obsolete strings
okcms i18n:cleanup --namespace=plugin.seo --grace-period-days=30

# 7. Review CMS/Weblate conflicts
okcms i18n:review-conflicts --locale=pt-BR
okcms i18n:review-conflicts --id=<conflict-id> --resolve=incoming --locale=pt-BR
```

`i18n:extract` scans `admin/src` (or `packages/cms/admin/src`), `themes/*/src`
and `plugins/*/src` for `t('...')`, `t("...")`, `` t(`...`) ``, `tp(...)` and
`translate('...')` calls with literal keys. Dynamic keys containing `${}` are
ignored. New keys are stored with a humanized placeholder value and description
`Extracted from code`; edit the real value in the database/admin or via import.

`i18n:validate` exits with code 1 when keys used in code are missing from the
database or when stored strings have invalid ICU syntax. Run it in CI before the
build.

## 5. Webhook and self-hosted Weblate

1. Start the example tracker stack: `docker compose -f docker-compose.weblate.yml up -d`.
2. Set `WEBLATE_WEBHOOK_TOKEN` in `.env` and configure the Weblate webhook URL
   `POST https://<your-cms>/api/v1/i18n/webhooks/weblate` with header
   `X-Webhook-Token: <token>`.
3. Export strings with `okcms i18n:export --format=xliff` and upload them to a
   Weblate component per namespace. Import translations back with
   `okcms i18n:import --format=xliff`.

Webhook payload (custom format):

```json
{
  "namespace": "plugin.seo",
  "locale": "pt-BR",
  "timestamp": "2026-12-19T12:00:00.000Z",
  "changed_keys": ["plugin.seo.settings.title"],
  "strings": { "plugin.seo.settings.title": "Configurações de SEO" }
}
```

The native Weblate webhook payload is accepted as well: `language` (string or
`{ "code": "pt-BR" }`) and `component` (string or `{ "slug": "plugin.seo" }`)
derive `locale` and `namespace`. Unknown extra fields are ignored.

- The endpoint requires `WEBLATE_WEBHOOK_TOKEN` (returns 503 when unset, 401 on
  a wrong `X-Webhook-Token`), is exempt from CSRF and is rate-limited by the
  public API bucket.
- When a CMS row was updated after the payload timestamp, the incoming value is
  not overwritten. A pending row is stored in `locale_conflicts` and resolved
  later with `i18n:review-conflicts` or the admin Translations page.
- When `strings` is omitted, the webhook only invalidates caches; use
  `i18n:import` to bring the translated files in. Sync is driven by the CLI
  commands.

## 6. API summary

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/v1/i18n/translations/:locale` | public | Merged catalog (`?namespaces=a,b`, `?limit=&offset=`) |
| GET | `/api/v1/i18n/namespaces` | `i18n:read` | Namespaces with counts and locales |
| GET | `/api/v1/i18n/strings` | `i18n:read` | Filter/paginate strings (`namespace`, `locale`, `search`, `includeObsolete`, `page`, `limit`) |
| POST | `/api/v1/i18n/strings` | `i18n:write` | Upsert one string |
| PUT | `/api/v1/i18n/strings/:id` | `i18n:write` | Update one string |
| POST | `/api/v1/i18n/import` | `i18n:write` | Import JSON or XLIFF |
| GET | `/api/v1/i18n/export` | `i18n:write` | Export JSON or XLIFF (`?locale=&namespace=&format=`) |
| GET | `/api/v1/i18n/fallbacks` | `i18n:read` | Fallback chains |
| PUT | `/api/v1/i18n/fallbacks/:locale` | `i18n:write` | Replace a locale fallback chain |
| POST | `/api/v1/i18n/cleanup` | `i18n:write` | Mark or purge a namespace |
| GET | `/api/v1/i18n/conflicts` | `i18n:read` | Pending CMS/Weblate conflicts |
| POST | `/api/v1/i18n/conflicts/:id/resolve` | `i18n:write` | Resolve with `{ "resolution": "local" \| "incoming" }` |
| POST | `/api/v1/i18n/webhooks/weblate` | `X-Webhook-Token` | Weblate webhook |
| GET/PUT | `/api/v1/i18n/locales...` | `i18n:read`/`i18n:write` | Locale metadata (existing endpoints) |

Every write validates ICU syntax and rejects invalid messages with HTTP 400 and
`{ error, details: [{ key, error }] }`. Use `allowInvalidIcu: true` (API) or
`--allow-invalid-icu` (CLI) only for legacy imports; those rows are stored as
obsolete.

## 7. Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `OKCMS_I18N_CACHE_TTL_SECONDS` | `300` | L1/L2 cache TTL. |
| `OKCMS_I18N_DISABLE_CACHE` | `false` | Disable memory and Redis cache. |
| `WEBLATE_WEBHOOK_TOKEN` | — | Shared token for the Weblate webhook. |

## 8. Troubleshooting

- **Raw key shown for a theme/plugin string:** check that the key includes the
  namespace prefix, that `locales/<locale>.json` exists, that the theme/plugin is
  active, and run `okcms i18n:validate --namespace=<namespace>`.
- **Changes do not appear immediately:** the server caches catalogs for
  `OKCMS_I18N_CACHE_TTL_SECONDS`. Writes through the API/CLI invalidate L1 and
  publish invalidation over Redis. Check `REDIS_URL` when multiple instances run.
- **ICU error 400:** validate the message with `okcms i18n:validate`; quote
  literal braces with `'{' ... '}'`.
- **Webhook 401/503:** set `WEBLATE_WEBHOOK_TOKEN` on the server and send the
  same value in `X-Webhook-Token`.
