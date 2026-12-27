# OkCMS - Headless CMS with Admin SPA, SSR Themes, Plugins & i18n

> **OkCMS** is a modern, production-ready Headless CMS built with TypeScript, featuring a React Admin SPA, Server-Side Rendered themes, a plugin system, and database-backed internationalization.

> [!WARNING]
> OkCMS is currently in a testing phase and may contain bugs or breaking changes. Use it at your own risk, and independently validate it before using it in production.

[![Version](https://img.shields.io/badge/version-2.6.11-blue.svg)](https://github.com/oktis-works/okcms/releases)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](#-license)
[![Node](https://img.shields.io/badge/node-%3E%3D22.0.0-brightgreen.svg)](https://nodejs.org)
[![Bun](https://img.shields.io/badge/bun-%3E%3D1.1.0-orange.svg)](https://bun.sh)

## 🚀 Features

### Core CMS
- **Authentication & Authorization**: Cookie-based admin sessions with CSRF protection and Argon2id password hashing, API key authentication for clients, granular RBAC, rate limiting, and audit logging. See [`API.md`](API.md#authentication).
- **Content Management**: Full CRUD, custom content types and field groups, draft/published/pending/trashed states, scheduling for publish/unpublish, revisions (list/view/diff/restore/cleanup), edit locks, preview tokens, bulk actions, and SEO fields.
- **Media Library**: Upload, replace, delete, and bulk delete files with metadata, a configurable upload size limit (50 MB by default), and storage migration jobs across Local, S3, R2, MinIO, DigitalOcean Spaces, Wasabi, Backblaze B2, Google Cloud Storage, and Azure Blob Storage.
- **Taxonomies**: Categories, tags, custom non-hierarchical/hierarchical taxonomies, term management, and per-content-type taxonomy attachments.
- **Menus**: Hierarchical menus with nested items, content links, custom URLs, and item reordering.
- **Users & Roles**: Granular permissions, seeded system roles (Administrator, Editor, Author), user management, and profile settings.
- **Webhooks**: Event-driven integrations for content, users, media, comments, settings, themes, and plugins, with five auth modes, delivery retries, and a dead-letter queue. See [`API.md`](API.md#webhooks).
- **API Keys**: Hashed `okcms_...` keys with prefix lookup, expiry, revocation, usage counts, last-used timestamps, and request logs. See [`API.md`](API.md#api-keys).
- **Comments**: Moderation workflow with `PENDING`, `APPROVED`, `SPAM`, and `TRASHED` statuses.
- **Audit Logs**: Activity tracking with filtering, statistics, and CSV export.
- **Search**: Global/content search endpoints (authenticated API) plus an SSR search page with pagination.
- **Background Jobs**: PostgreSQL-backed job queue (pg-boss) for scheduled content actions, sitemap generation, webhook delivery, mail, media jobs, and cleanup tasks.

### Admin Interface
- **React 19 + Vite 8 + Tailwind CSS 4 + Radix/Shadcn UI**: Modern, accessible, responsive SPA.
- **Complete Admin SPA**: Dashboard, content lists and editor per content type, content types, media, comments, users, roles, taxonomy types and terms, menus, field groups, settings, settings history, email templates, themes, theme config history, plugins, webhooks, API keys, audit logs, scheduling, revisions, translations, collaboration, profile, authentication flows, and plugin pages. The header also provides content search, notifications, locale selection, and light/dark/system theme controls.
- **Per-type navigation**: every content type has its own sidebar menu with the type listing, a new-item action, the taxonomies attached to that type, and the type settings. The label opens the listing and the chevron opens the menu. A separate "New Content Type" entry creates types, and "Taxonomy Types" only registers taxonomy definitions.
- **Theme & RTL Support**: Light, dark, and system themes. RTL text direction support for Arabic, Hebrew, and Persian; themes provide their own CSS and CSS variables.
- **38 Core Field Types**: 35 ACF-inspired field types plus multiselect, rich text, and code. Includes text, WYSIWYG (TipTap), media, relationships, repeaters, flexible content, groups, layout fields, and conditional logic on supported types. Plugins can register additional field types.
- **Dashboard**: Stat cards, Quick Actions, Recent Content, Recent Activity, Recent Media, and plugin dashboard widgets.

### Theming & SSR
- **SSR**: Development proxies SSR requests to the Vite theme dev server (HMR); production dynamically imports the prebuilt theme server bundle. A built-in minimal renderer is used if no theme entry can be loaded.
- **Default Theme**: Six layouts (Home, Post, Page, Archive, Search, 404) with Tailwind CSS and CSS variables.
- **Bundled Themes**: `default`, `blog`, `ecommerce`, and `minimal`.
- **Headless (`minimal`)**: A marker theme with `headless: true` disables public pages and exposes API + Admin only. Projects without a `themes/` directory also run in headless mode.
- **Theme Settings**: JSON configuration editor in Admin with import/export, configuration history, and preview-token generation.
- **Preview Mode**: Token-based preview with draft content support; preview responses set `noindex, nofollow`.

### Collaborative Editing (Yjs/CRDT)
- **WebSocket + Yjs**: Real-time collaborative editing with CRDT conflict resolution at `/api/v1/collaboration/:contentId`.
- **Awareness**: Cursors, selections, and presence indicators for multiple editors.
- **Auto-persist**: Documents persist to the database every 30 seconds; Redis stores document updates and broadcasts changes for cross-instance sync when available (falls back to in-memory for single-instance use).
- **Admin**: Collaboration page to inspect active sessions and terminate sessions.

### Internationalization (i18n)
- **14 Built-in Locales**: `pt-BR`, `en`, `es-ES`, `fr-FR`, `de-DE`, `it-IT`, `pt-PT`, `ru-RU`, `zh-CN`, `ja-JP`, `ko-KR`, `ar-SA`, `he-IL`, and `fa-IR`; `en` is the default locale.
- **3 RTL Locales**: Arabic (`ar-SA`), Hebrew (`he-IL`), and Persian (`fa-IR`) with RTL direction support.
- **Locale-aware Content & URLs**: Content records carry a `locale` field; SSR resolves the locale from URL prefixes (`/pt-BR/...`) and filters content/archives by locale. Sitemaps emit `hreflang` alternates for active locales.
- **Database-backed UI Catalog**: `locale_strings` stores admin (`cms`) and plugin (`plugin.<slug>`) strings with ICU MessageFormat, configurable fallback chains, and memory/Redis/session caching. Themes have no i18n catalog or namespace. See [`API.md`](API.md#i18n).
- **Extensible Catalogs**: Plugin activation imports JSON/XLIFF files from a plugin's `i18n/` (or legacy `locales/`) folder; deactivation marks its strings obsolete. The public translations endpoint exposes only `cms`.
- **Translation tooling**: `okcms i18n:*` CLI (`extract`, `validate`, `types`, `import`, `export`, `cleanup`, `review-conflicts`), JSON/XLIFF exchange, Weblate webhook, and self-hosted compose; see [`docs/i18n-for-theme-plugin-devs.md`](docs/i18n-for-theme-plugin-devs.md).

### Plugin System
- **Declarative Manifests**: `plugin.json` supports admin sidebar pages, dashboard widgets, meta boxes, field types, settings, permissions, dependencies, compatibility, and the i18n namespace.
- **Isolated Admin Bundles**: Vite-built plugin admin bundles loaded dynamically by the admin SPA.
- **Server Plugin Entrypoints**: Server entrypoints loaded from `plugins/<slug>/` can register hooks, public routes, and field types.
- **Server Hooks**: The core emits nine content lifecycle hooks: `content.beforeCreate`, `content.afterCreate`, `content.beforeUpdate`, `content.afterUpdate`, `content.beforePublish`, `content.afterPublish`, `content.afterUnpublish`, `content.beforeDelete`, and `content.afterDelete`. Hook handlers run sequentially and a failing handler is logged without breaking the request. Plugins can subscribe to these or register custom hook names.
- **Custom Field Types**: Register field types with JSON schema contracts and admin components; theme rendering can be extended through the theme SDK.

### SEO & Performance
- **Sitemaps**: Generated at server startup, by a daily job, and on demand through the API. Includes multi-locale, content-type, taxonomy, locale+type sitemaps, a sitemap index, shards, and `hreflang` alternates.
- **Robots.txt**: Rules and sitemap reference are configurable through the SEO admin endpoints and written with the generated sitemaps.
- **Search Engine Ping**: When `seo.config.pingSearchEngines` is enabled, Google and Bing are notified when sitemaps are generated.
- **Response Caching & Hardening**: API `Cache-Control` defaults, CORS, and security headers are documented in [`API.md`](API.md#headers-caching-and-cors).
- **Distributed Tracing**: Optional OpenTelemetry tracing for HTTP, SSR, database, jobs, outbound calls, storage, Redis, and plugin operations.

### CLI & DevOps
- **create-okcms**: Scaffolding for four templates (`default`, `blog`, `ecommerce`, `minimal`) with package-manager, git, install, description, and author options.
- **okcms dev**: Development server with auto-migrate, seed, i18n extraction, theme dev server, and optional job/sitemap skipping.
- **okcms dev:all**: Starts PostgreSQL + Redis through Docker Compose, creates `.env` from `.env.example` if missing, waits for healthchecks, and runs the enhanced dev flow.
- **okcms build**: In the monorepo, builds the server, admin SDK, admin SPA, and bundled themes. In a scaffolded project, builds the project's themes only.
- **okcms start**: Starts the production server (`-p, --port`).
- **okcms migrate**: Runs pending database migrations with `drizzle-kit migrate`.
- **okcms db:seed**: Seeds initial data and content (`--if-empty`, `--template`).
- **okcms db:check**: Validates PostgreSQL connectivity (`--non-interactive`, `--db-url`).
- **okcms plugin:build / install / activate / deactivate / create**: Plugin lifecycle commands.
- **okcms theme:build / dev / create / eject**: Theme lifecycle commands.
- **okcms deploy**: Builds the production image (or pulls it with `--skip-build`), runs migrations, starts a container with Cloudflare Tunnel, and verifies `/health`; it attempts a rollback on failure unless `--no-rollback` is set.
- **okcms sync-version**: Synchronizes package versions and the README version badge in the monorepo.
- **okcms update**: Updates project packages and applies pending migrations.
- **okcms i18n:***: Extract, validate, generate types, import/export JSON or XLIFF, clean up, and resolve translation conflicts.
- **Docker**: Multi-stage build with `base`, `deps`, `builder`, `development`, and `runner` stages; Compose stack for PostgreSQL 16, Redis 7, and an optional tracing profile.
- **CI/CD**: GitHub Actions for pull-request checks, security audit, publish dry-run, release verification, and npm OIDC publishing + GitHub Release.

## 📦 Quick Start

### Prerequisites
- **Node.js** ≥ 22.0.0 (CLI/scaffolding tooling)
- **Bun** ≥ 1.1.0 (CMS runtime and package scripts)
- **PostgreSQL** ≥ 16
- **Redis** ≥ 7 (optional; used for i18n cache/pub-sub and multi-instance collaboration, not sessions or job queues)

### Installation

```bash
# Create a new project
npx create-okcms my-project --template=default

# Or install globally
bun add -g create-okcms
create-okcms my-project

# Navigate into the project
cd my-project

# Start PostgreSQL + Redis and the full development environment.
# If .env is missing, dev:all creates it from the generated .env.example.
# It runs migrations, seed, i18n extraction, the theme dev server, and the server.
bun run dev:all
```

`create-okcms` installs dependencies with Bun by default. If you used `--skip-install`, run `bun install` before starting.

Without Docker, configure an existing PostgreSQL instance and run the enhanced dev server directly:

```bash
cp .env.example .env
# Set DATABASE_URL to your PostgreSQL instance (REDIS_URL is optional)
bun run dev
```

`bun run dev` runs migrations, seed, i18n extraction, the theme dev server, and the API + Admin server. The seed creates an initial admin account (`admin@okcms.local` / `admin123`); change its password after the first login.

### From the Monorepo

```bash
bun install
cp .env.example .env
# Configure DATABASE_URL and secrets for your environment
bun run migrate
bun run db:seed
bun run dev
```

### Access Points
- **Admin Panel**: http://localhost:3000/admin
- **Public Site**: http://localhost:3000 (when a public theme is active)
- **API**: http://localhost:3000/api/v1
- **OpenAPI Document**: http://localhost:3000/api/openapi.json
- **Health Check**: http://localhost:3000/health and http://localhost:3000/health/ready
- **Metrics**: http://localhost:3000/metrics

## 🏗️ Architecture

```
okcms/
├── packages/
│   ├── cms/                          # @oktis-works/okcms core package
│   │   ├── src/
│   │   │   ├── server/               # Hono API, SSR, jobs, middleware, modules
│   │   │   ├── theme-sdk/            # Theme development SDK
│   │   │   ├── admin-sdk/            # Admin SDK (hooks, components)
│   │   │   ├── plugin-sdk/           # Plugin development SDK
│   │   │   ├── cli/                  # CLI commands
│   │   │   └── scripts/              # Build, migrate, seed, deploy, i18n, update
│   │   ├── admin/                    # React Admin SPA (separate workspace)
│   │   ├── themes/                   # default, blog, ecommerce, minimal themes
│   │   └── tests/e2e/                # Playwright E2E tests
│   └── create-okcms/                 # CLI scaffolding tool
│       ├── src/templates/base/       # Shared scaffold project template
│       └── themes/                   # Bundled themes for scaffolded projects
├── docs/                             # ADRs and theme/plugin/i18n guides
├── scripts/                          # Release, docs sync, bundle analysis, E2E helper
├── docker-compose.yml                # Dev infrastructure + optional tracing profile
├── docker-compose.prod.yml           # Production Compose stack
├── Dockerfile                        # Multi-stage image build
└── .github/workflows/                # CI and npm publish workflows
```

### Tech Stack
| Layer | Technology |
|-------|------------|
| Runtime | Bun ≥ 1.1 (Node ≥ 22 for CLI/tooling) |
| Language | TypeScript 7.0.2 (strict) |
| API Framework | Hono 5 |
| Database | PostgreSQL 16 + Drizzle ORM 0.45 |
| Queue/Jobs | pg-boss 12 (PostgreSQL-backed) |
| Frontend | React 19 + Vite 8 + React Router 7 |
| Styling | Tailwind CSS 4 + Radix/Shadcn UI |
| State | TanStack Query 5 + React Hook Form 7 |
| Testing | Vitest + Playwright |
| Linting | oxlint + Prettier |

## 🔧 Configuration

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

## 🛠️ CLI Commands

### Development
```bash
# Enhanced dev: auto-migrate, seed, i18n extraction, theme dev server, server
bunx okcms dev
# Options:
#   -p, --port <port>        Port (default: 3000)
#   -t, --theme <theme>      Theme name (default: default)
#   --skip-migrate           Skip migrations
#   --skip-seed              Skip seed
#   --skip-i18n              Skip i18n key extraction
#   --skip-theme             Skip theme dev server
#   --skip-jobs              Skip job scheduler startup
#   --skip-sitemaps          Skip initial sitemap generation

# Full dev environment: Docker Compose (PostgreSQL + Redis) + okcms dev
bunx okcms dev:all
# Options:
#   -p, --port <port>        Port (default: 3000)
#   -t, --theme <theme>      Theme name (default: default)
#   --skip-docker            Skip Docker Compose (use external DB/Redis)
#   --compose-file <file>    Docker Compose file (default: docker-compose.yml)
#   --wait-timeout <ms>      Health check timeout (default: 60000)
#   --no-auto-env            Skip automatic .env configuration for Docker
#   --skip-jobs              Skip job scheduler startup
#   --skip-sitemaps          Skip initial sitemap generation
```

### Production Deploy
```bash
# Deploy with Cloudflare tunnel
bunx okcms deploy
# Options:
#   -v, --version <tag>      Docker image version (default: latest)
#   --env-file <file>        Env file (default: .env.prod)
#   --tunnel-token <token>   Cloudflare tunnel token (or CLOUDFLARE_TUNNEL_TOKEN env)
#   --tunnel-name <name>     Tunnel name (default: okcms / CLOUDFLARE_TUNNEL_NAME)
#   -p, --port <port>        Local port (default: 3000)
#   --skip-build             Skip local Docker build and pull the existing image
#   --skip-migrate           Skip migrations
#   --seed                   Run database seed
#   --health-timeout <ms>    Health check timeout (default: 60000)
#   --no-rollback            Disable rollback on failure
```

### Other Commands
```bash
# Build for production
# Monorepo: server + admin SDK + admin SPA + themes
# Scaffolded project: project themes only
bunx okcms build

# Start production server
bunx okcms start [-p, --port <port>]

# Database
bunx okcms migrate
bunx okcms db:seed [--if-empty] [--template <default|blog|ecommerce|minimal>]
bunx okcms db:check [--non-interactive] [--db-url <url>]

# Themes
bunx okcms theme:build [theme]
bunx okcms theme:dev [theme] [-p, --port <port>]   # default port 3002
bunx okcms theme:create <name>
bunx okcms theme:eject <name>                     # blog, default, ecommerce

# Plugins
bunx okcms plugin:build <plugin>
bunx okcms plugin:install <source> [-v, --version <version>]
bunx okcms plugin:activate <plugin>
bunx okcms plugin:deactivate <plugin>
bunx okcms plugin:create <name>

# i18n
bunx okcms i18n:extract [--dry-run] [--locale en] [--namespace <ns>]
bunx okcms i18n:validate [--namespace <ns>] [--locale en]
bunx okcms i18n:types [--output <path>] [--from-json <path>]
bunx okcms i18n:import --format <json|xliff> --file <path> [--namespace <ns>] [--locale <locale>] [--allow-invalid-icu]
bunx okcms i18n:export --locale <locale> [--namespace <ns>] [--format <json|xliff>] [--output <path>]
bunx okcms i18n:cleanup --namespace <ns> [--grace-period-days <days>] [--purge]
bunx okcms i18n:review-conflicts [--locale <locale>] [--status <status>] [--id <id> --resolve <local|incoming>]

# Version sync (monorepo)
bunx okcms sync-version [--write] [--bump <patch|minor|major>]

# Update packages + migrations
bunx okcms update [--check] [--dry-run] [--latest] [--skip-migrate] [--skip-validation] [--no-db-check] [--non-interactive] [--db-url <url>]
```

### Scaffolding CLI (`create-okcms`)
```bash
npx create-okcms <project-name> \
  [-t, --template <default|blog|ecommerce|minimal>] \
  [--package-manager <bun|npm|yarn|pnpm>] \
  [--no-git] [--skip-install] \
  [-d, --description <text>] [-a, --author <name>]
```

## 🧪 Testing

```bash
# All unit/component tests (cms + admin + create-okcms)
bun run test

# E2E tests (Playwright)
bun run --cwd packages/cms test:e2e

# Coverage gate
bun run test:coverage

# Browser smoke check against a running instance
bun scripts/e2e-browser.mjs http://localhost:3000 admin@okcms.local admin123
```

### Test Structure
```
packages/
├── cms/
│   ├── tests/e2e/
│   │   ├── content.spec.ts          # Public content rendering
│   │   ├── customer-auth.spec.ts    # Customer login, register, refresh, logout, password reset
│   │   └── theme.spec.ts            # Theme SSR rendering
│   ├── src/**/*.test.ts             # Unit tests (Vitest)
│   └── admin/src/**/*.test.ts*      # Admin component tests (Vitest)
└── create-okcms/
    └── src/**/*.test.ts             # CLI tests (Vitest)
```

Unit and component tests run with Vitest. The Playwright suite covers public content rendering, theme SSR, and customer authentication; there is no visual regression suite.

## 🚀 Deployment

### Quick Deploy (Cloudflare Tunnel)
```bash
# 1. Configure the production environment file.
cp .env.example .env.prod
# Edit .env.prod with production values:
#   APP_URL (public hostname configured in Cloudflare),
#   DATABASE_URL (reachable from the container),
#   JWT_SECRET, ADMIN_JWT_SECRET, CSRF_SECRET,
#   MAIL_TRANSPORT / RESEND_API_KEY.
# The scaffolded .env.example already contains generated JWT/CSRF secrets.

# 2. Provide the tunnel token and deploy.
# A local Dockerfile is used to build the runner image unless --skip-build is set.
# Deploy runs migrations, starts the container with cloudflared, and checks /health.
export CLOUDFLARE_TUNNEL_TOKEN="your-cloudflare-tunnel-token"
bunx okcms deploy

# Or pull an existing image instead of building locally:
bunx okcms deploy --skip-build --version latest
```

The tunnel is created in the Cloudflare Zero Trust dashboard; the public hostname is
also defined there. `okcms deploy` reads `APP_URL` from `.env.prod` and prints it as the
public URL. It does not create a `trycloudflare.com` hostname.

### Docker
```bash
# Build the production runner stage from this repository
docker build --target runner -t okcms:latest .

# Run with the production env file and persistent storage/logs
docker run -d --name okcms \
  -p 3000:3000 \
  --env-file .env.prod \
  -v "$PWD/storage:/app/storage" \
  -v "$PWD/logs:/app/logs" \
  --restart unless-stopped \
  okcms:latest
```

### Docker Compose (Production)
The repository includes [`docker-compose.prod.yml`](docker-compose.prod.yml) with the
`cms` service (built from the `runner` Docker stage), PostgreSQL 16, Redis 7,
healthchecks, and persistent volumes for database data, uploaded storage, and logs.

```bash
# .env.prod is loaded by the cms service.
# Set POSTGRES_PASSWORD in the shell or in a .env file next to the Compose file,
# and make DATABASE_URL in .env.prod use the same password and host `postgres`, e.g.:
#   DATABASE_URL=postgresql://cms:change-me@postgres:5432/okcms

POSTGRES_PASSWORD=change-me docker compose -f docker-compose.prod.yml up -d --build
```

### CI/CD Pipeline
- **Pull requests to `main`** (`.github/workflows/ci.yml`): runs typecheck, lint,
  sync-docs check, sync-version check, scaffold placeholder validation, tests,
  coverage gate, build, and admin bundle analysis. Separate jobs run a vlt security
  audit, an npm publish dry-run for both packages, and the mandatory release
  verification gate (`scripts/verify-release.sh`, which scaffolds a project and
  verifies migrations, seed, translation catalogs, and `/health` with `dev:all`).
- **Push to `main`** (`.github/workflows/publish.yml`): synchronizes versions, builds,
  runs dry-runs, publishes `@oktis-works/okcms` and `create-okcms` using npm OIDC
  trusted publishing with provenance, and creates a GitHub Release `v<version>`.
- There is no deployment workflow in the repository; production deployment is run
  explicitly with `okcms deploy` or Docker/Compose.

## 📚 Documentation

- [`API.md`](API.md) — REST API reference (`/api/v1`) and OpenAPI endpoint.
- [`PLUGIN.md`](PLUGIN.md) — Plugin architecture and development guide.
- [`THEME.md`](THEME.md) — Theme architecture and development guide.
- [`CLI.md`](CLI.md) — CLI command reference.
- [`MIGRATION.md`](MIGRATION.md) — Migration and upgrade guide.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — Contribution guidelines.
- [`docs/i18n-for-theme-plugin-devs.md`](docs/i18n-for-theme-plugin-devs.md) — i18n guide.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/amazing-feature`
3. Commit changes: `git commit -m 'feat: add amazing feature'`
4. Push the branch: `git push origin feat/amazing-feature`
5. Open a Pull Request

### Code Style
- TypeScript strict mode
- oxlint + Prettier
- Conventional Commits

## 📄 License

MIT License.

## 🙏 Acknowledgments

- [Hono](https://hono.dev) - Fast, lightweight web framework
- [Drizzle ORM](https://orm.drizzle.team) - Type-safe SQL
- [Tailwind CSS](https://tailwindcss.com) - Utility-first CSS
- [Shadcn UI](https://ui.shadcn.com) - Beautiful components
- [TipTap](https://tiptap.dev) - Headless editor
- [Yjs](https://yjs.dev) - CRDT for collaboration

---

**Built with ❤️ by the OkCMS Team**
