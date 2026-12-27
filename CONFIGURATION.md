# Configuration

### Environment Variables

```bash
# --- App ---
APP_NAME="OkCMS"
APP_URL="http://localhost:3000"
NODE_ENV="development"
PORT="3000"

# --- CORS (comma-separated; APP_URL is always allowed) ---
CORS_ORIGINS=""

# --- Cookies & proxy ---
# Empty follows APP_URL protocol (https -> Secure cookie).
COOKIE_SECURE=""
# Set false when directly exposed to the internet.
TRUST_PROXY="true"

# --- Database ---
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/okcms"

# --- Redis (optional) ---
# Used for i18n L2 cache and pub/sub invalidation.
REDIS_URL="redis://localhost:6379"
# Collaboration cross-instance sync uses host/port and falls back to memory.
REDIS_HOST="localhost"
REDIS_PORT="6379"

# --- Auth (JWT_SECRET, ADMIN_JWT_SECRET, CSRF_SECRET are required in production) ---
JWT_SECRET="generate-with-openssl-rand-base64-32"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_IN="7d"
ADMIN_JWT_SECRET="generate-different-secret"
CSRF_SECRET="generate-another-secret"
EXPOSE_RESET_TOKEN="false"

# --- Email ---
# "log" writes messages to the log; "http" uses Resend (RESEND_API_KEY).
# Production requires RESEND_API_KEY unless MAIL_TRANSPORT="log".
MAIL_TRANSPORT=""
RESEND_API_KEY=""
MAIL_FROM="OkCMS <no-reply@okcms.local>"

# --- Media & sitemaps ---
MEDIA_MAX_FILE_SIZE="52428800"
MEDIA_UPLOAD_DIR="./storage/media"
MEDIA_PUBLIC_URL="/storage/media"
SITEMAP_STORAGE_DIR="./storage/sitemaps"

# --- Logging ---
# Logs are always written to stdout; the file is an optional duplicate.
OKCMS_LOG_LEVEL="info"
OKCMS_DEBUG="false"
OKCMS_LOG_FILE="./logs/app.log"   # use "none" to disable the file

# --- Server behavior ---
OKCMS_API_CACHE_SECONDS="0"       # 0 = no-store; >0 allows private max-age
OKCMS_CSP=""                      # overrides the default production CSP
OKCMS_SKIP_JOBS="0"               # internal flag set by dev options
OKCMS_SKIP_SITEMAPS="0"           # internal flag set by dev options
OKCMS_THEME_DEV_URL=""            # set automatically when proxying theme dev

# --- Distributed tracing (OpenTelemetry, opt-in) ---
OKCMS_TRACING_ENABLED="false"
OTEL_SERVICE_NAME="okcms"
OTEL_SERVICE_VERSION=""
OTEL_EXPORTER_OTLP_ENDPOINT=""
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=""
OTEL_EXPORTER_OTLP_PROTOCOL="http/protobuf"
OTEL_EXPORTER_OTLP_HEADERS=""
OTEL_TRACES_SAMPLER="parentbased_traceidratio"
OTEL_TRACES_SAMPLER_ARG="0.1"
OTEL_RESOURCE_ATTRIBUTES=""
OTEL_EXPORTER_OTLP_TIMEOUT="10000"
OTEL_BSP_MAX_QUEUE_SIZE="2048"
OKCMS_TRACE_SLOW_MS="1000"

# --- i18n (database-backed UI catalog) ---
OKCMS_I18N_CACHE_TTL_SECONDS="300"
OKCMS_I18N_DISABLE_CACHE="false"
WEBLATE_WEBHOOK_TOKEN=""
```

Storage drivers other than Local are configured in Admin → Settings → Media, not through environment variables. Only the Local driver has environment fallbacks (`MEDIA_UPLOAD_DIR` and `MEDIA_PUBLIC_URL`). Redis is not used for sessions or queues: sessions are stored in PostgreSQL and pg-boss queues run on PostgreSQL.

### Distributed Tracing (OpenTelemetry)
Tracing is **opt-in** and off by default. Set `OKCMS_TRACING_ENABLED=true` and point the
OTLP/HTTP exporter at a collector (`OTEL_EXPORTER_OTLP_ENDPOINT` or
`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`). HTTP spans are created for the Hono API,
SSR, static routes, middleware checks and WebSocket collaboration upgrades.
Child spans cover PostgreSQL queries (application pool and pg-boss pool),
pg-boss jobs (including cron and delayed jobs), outbound calls (webhooks, mail,
SEO pings, dev theme proxy), storage operations, Redis collaboration calls and
plugin hooks/loads/builds.

- Logs include top-level `trace_id`, `span_id` and `trace_flags` fields and redact
  tokens, API keys and e-mail addresses in `contextData`.
- `X-Request-ID` and `X-Trace-ID` are returned on API and SSR responses.
- `OTEL_TRACES_SAMPLER` accepts `parentbased_traceidratio` (default, ratio from
  `OTEL_TRACES_SAMPLER_ARG`, default `0.1`), `traceidratio`, `always_on`,
  `always_off`, `parentbased_always_on` and `parentbased_always_off`. Failed and
  slow traces (over `OKCMS_TRACE_SLOW_MS`, default `1000` ms) are always exported.
- Only OTLP/HTTP is bundled (`http/protobuf` default, `http/json` supported).
  `grpc` falls back to `http/protobuf` with a warning.
- CLI and maintenance commands (`migrate`, `db:seed`, `deploy`, `update`, dev
  scripts) are separate processes and are not traced in this release.
- To run a local collector with Docker Compose: `docker compose --profile tracing up`
  (see `otel-collector-config.yaml`; the default exporter prints spans to the collector logs).

### Internationalization (i18n)
UI strings live in the `locale_strings` table with namespaces `cms` (admin UI)
and `plugin.<slug>` (plugins); themes have no i18n catalog or namespace. Values
use ICU MessageFormat and configurable per-locale fallback chains.

- API, cache, and Weblate webhook details: [`API.md`](API.md#i18n).
- CLI workflow (extract, validate, types, import/export, cleanup, conflict review):
  see the [`okcms i18n:*` commands](#other-commands) and
  [`docs/i18n-for-theme-plugin-devs.md`](docs/i18n-for-theme-plugin-devs.md).
  Example Weblate stack: `docker compose -f docker-compose.weblate.yml up -d`.

### Storage Drivers
Configure drivers in Admin → Settings → Media (or through `PUT /api/v1/media/storage/config`).
Local storage also falls back to `MEDIA_UPLOAD_DIR` and `MEDIA_PUBLIC_URL` when its settings are empty.
See [`API.md`](API.md#media-and-storage) for the driver list and configuration fields.

