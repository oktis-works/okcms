# OkCMS - Headless CMS with Admin SPA, SSR Themes, Plugins & i18n

> **OkCMS** is a modern, production-ready Headless CMS built with TypeScript, featuring a React Admin SPA, Server-Side Rendered themes, plugin system, and full internationalization support.

> [!WARNING]
> OkCMS is currently in a testing phase and may contain bugs or breaking changes. Use it at your own risk, and independently validate it before using it in production.

[![Version](https://img.shields.io/badge/version-2.6.11-blue.svg)](https://github.com/oktis-works/cms/releases)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22.0.0-brightgreen.svg)](https://nodejs.org)
[![Bun](https://img.shields.io/badge/bun-%3E%3D1.1.0-orange.svg)](https://bun.sh)

## 🚀 Features

### Core CMS
- **Authentication & Authorization**: JWT + HttpOnly cookies, Argon2/bcrypt, CSRF protection, rate limiting, granular RBAC
- **Content Management**: Full CRUD, custom content types, SEO fields, draft/published/trashed states, revisions
- **Media Library**: Upload, organize, replace, delete with multiple storage drivers (Local, S3, R2, GCS, Azure, MinIO, Wasabi, B2, DO Spaces)
- **Taxonomies**: Categories, tags, custom hierarchical taxonomies
- **Menus**: Hierarchical menus with drag-and-drop reordering
- **Users & Roles**: Granular permissions matrix, system roles (Admin, Editor, Author)
- **Webhooks**: Event-driven integrations with auto-trigger on content events (created/updated/published/unpublished/deleted/trashed/translated), retry logic, HMAC auth
- **API Keys**: Secure external access with usage tracking
- **Comments**: Moderation workflow (pending/approved/spam/trashed)
- **Audit Logs**: Complete activity tracking with filtering

### Admin Interface
- **React 18 + Vite + Tailwind + Shadcn UI**: Modern, accessible, responsive
- **23 Admin Pages**: Dashboard, Content list per type, Content editor, Content Type settings, Media, Settings, Settings History, Email Templates, Users, Roles, Themes, Theme Config History, Plugins, Webhooks, API Keys, Comments, Taxonomy Types, Taxonomy Terms, Menus, Field Groups, Audit Logs, Scheduling, Translations, Revisions, Collaboration
- **Per-type navigation**: every content type has its own sidebar menu with the type listing, a new-item action, the taxonomies attached to that type and the type settings. The label opens the listing and the chevron opens the menu. A separate "New Content Type" entry creates types, and "Taxonomy Types" only registers taxonomy definitions
- **Dark Mode + RTL Support**: Full theming with CSS logical properties
- **28+ Field Types**: Text, rich text (TipTap), media, relationships, repeaters, flexible content, groups, conditional logic (show/hide fields based on other field values)
- **Dashboard Widgets**: At a Glance, Quick Draft, Recent Activity

### Theming & SSR
- **SSR Dual-Mode**: Vite HMR in dev, static build + dynamic import in production
- **Default Theme**: 6 templates (Home, Post, Page, Archive, Search, 404) with Tailwind + CSS variables
- **Headless (`minimal`)**: marker theme that disables public pages and exposes API + Admin only; projects without a `themes/` directory also run in headless mode
- **Theme Settings**: Configurable via Admin with live preview
- **Preview Mode**: Token-based preview with draft mode support

### Collaborative Editing (Yjs/CRDT)

- **WebSocket + Yjs**: Real-time collaborative editing with CRDT conflict resolution
- **Awareness**: Cursors, selections, and presence indicators for multiple editors
- **Auto-persist**: Documents persisted to database every 30 seconds
- **Admin**: Collaboration page to monitor active editing sessions

### Internationalization (i18n)
- **14 Locales**: pt-BR, en, es-ES, fr-FR, de-DE, it-IT, pt-PT, ru-RU, zh-CN, ja-JP, ko-KR, ar-SA, he-IL, fa-IR
- **3 RTL Languages**: Arabic, Hebrew, Persian with full CSS logical properties
- **Content Translations**: Per-content translation with hreflang support
- **Locale Detection**: URL → Cookie → Accept-Language → Config → Fallback
- **Database-backed UI catalog**: `locale_strings` table is the source of truth with namespaces (`cms`, `plugin.<slug>`), ICU MessageFormat, configurable fallback chains (`pt-BR → pt → en`), L1 memory + Redis L2 cache and `sessionStorage` client cache
- **Extensible Catalogs**: Plugins register isolated namespaces (`plugin.<slug>`)
  in the database (`locale_strings`) on activation; merged at
  `GET /api/v1/i18n/translations/:locale` (core only publicly; plugin
  namespaces are admin-only and loaded on demand per plugin page)
- **Translation tooling**: `okcms i18n:*` CLI (extract, validate, types,
  import, export, cleanup, review-conflicts), JSON/XLIFF exchange, Weblate
  webhook and self-hosted compose; see `docs/i18n-for-theme-plugin-devs.md`

### Plugin System
- **Declarative Manifests**: `plugin.json` with slots (sidebar, dashboard, meta boxes, columns, field types)
- **Isolated Admin Bundles**: Vite-built, dynamically loaded
- **Server Hooks**: 25+ lifecycle hooks (content.beforeCreate, content.afterPublish, etc.)
- **Custom Field Types**: Register via manifest with admin + renderer components

### SEO & Performance
- **Auto Sitemaps**: Multi-locale, content-type, taxonomy with hreflang
- **Robots.txt**: Dynamic configuration via Admin
- **Search Engine Ping**: Auto-notify Google/Bing on sitemap changes
- **Cache Headers**: Optimized for static assets and sitemaps

### CLI & DevOps
- **create-okcms**: Scaffolding with 4 templates (default, blog, ecommerce, minimal)
- **okcms dev**: Enhanced dev with auto-migrate, seed, theme:watch
- **okcms dev:all**: Full dev environment (Docker + okcms dev)
- **okcms build**: Build for production (server + admin + themes)
- **okcms start**: Start production server
- **okcms migrate**: Run database migrations
- **okcms db:seed**: Seed database with initial data
- **okcms db:check**: Validate PostgreSQL connection
- **okcms plugin:build**: Build plugin admin bundle
- **okcms plugin:install**: Install plugin from source
- **okcms plugin:activate**: Activate plugin
- **okcms plugin:deactivate**: Deactivate plugin
- **okcms plugin:create**: Scaffold new plugin
- **okcms theme:build**: Build theme for production
- **okcms theme:dev**: Start theme dev server
- **okcms theme:create**: Scaffold new theme
- **okcms deploy**: Deploy to production with Cloudflare tunnel
- **okcms sync-version**: Synchronize versions across workspaces
- **okcms update**: Update packages (ranges, exact versions, `--latest`) + apply migrations
- **okcms i18n:***: Extract, validate, type, import/export and clean up UI translation keys (JSON/XLIFF, Weblate)
- **Docker**: Multi-stage build (dev/prod), docker-compose with PostgreSQL + Redis
- **CI/CD**: GitHub Actions (lint, typecheck, test, build, deploy)
- **Vitest + Playwright**: Unit, integration, E2E, visual regression tests

## 📦 Quick Start

### Prerequisites
- **Node.js** ≥ 22.0.0
- **Bun** ≥ 1.1.0
- **PostgreSQL** ≥ 16
- **Redis** ≥ 7 (optional, for cache/sessions)

### Installation

```bash
# Create new project
npx create-okcms my-project --template=default

# Or install globally
bun add -g create-okcms
create-okcms my-project

# Navigate and install dependencies
cd my-project
bun install

# Start infrastructure
docker-compose up -d

# Run migrations
bun run migrate

# Seed database
bun run db:seed

# Start development
bun run dev
```

### Access Points
- **Admin Panel**: http://localhost:3000/admin
- **Public Site**: http://localhost:3000
- **API**: http://localhost:3000/api/v1
- **Health Check**: http://localhost:3000/health

## 🏗️ Architecture

```
okcms/
├── packages/
│   ├── cms/                          # Core CMS package
│   │   ├── src/
│   │   │   ├── server/               # Hono API server (16 modules)
│   │   │   ├── admin/                # React Admin SPA (16 pages)
│   │   │   ├── theme-sdk/            # Theme development SDK
│   │   │   ├── admin-sdk/            # Admin SDK (hooks, components)
│   │   │   ├── plugin-sdk/           # Plugin development SDK
│   │   │   ├── cli/                  # CLI commands
│   │   │   └── themes/default/       # Default SSR theme
│   │   ├── tests/                    # Vitest + Playwright tests
│   │   └── themes/default/           # Default theme
│   └── create-okcms/                 # CLI scaffolding tool
├── docker-compose.yml
├── Dockerfile
├── .github/workflows/                # CI/CD pipelines
└── docs/                             # OpenAPI documentation
```

### Tech Stack
| Layer | Technology |
|-------|------------|
| Runtime | Bun ≥ 1.1 |
| Language | TypeScript 5.3 (strict) |
| API Framework | Hono 4 |
| Database | PostgreSQL 16 + Drizzle ORM |
| Queue/Jobs | pg-boss (in-process) |
| Frontend | React 18 + Vite + React Router |
| Styling | Tailwind CSS + Shadcn UI |
| State | TanStack Query + React Hook Form |
| Testing | Vitest + Playwright |
| Linting | oxlint + Prettier |

## 🔧 Configuration

### Environment Variables

```bash
# .env
# --- App ---
APP_NAME="OkCMS"
APP_URL="http://localhost:3000"
NODE_ENV="development"

# --- CORS ---
CORS_ORIGINS=""

# --- Cookies ---
COOKIE_SECURE=""
TRUST_PROXY="true"

# --- Database ---
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/okcms"

# --- Redis (optional - cache, sessions, queues) ---
REDIS_URL="redis://localhost:6379"

# --- Auth (required in production) ---
JWT_SECRET="generate-with-openssl-rand-base64-32"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_IN="7d"
ADMIN_JWT_SECRET="generate-different-secret"
CSRF_SECRET="generate-another-secret"
EXPOSE_RESET_TOKEN="false"

# --- Email ---
MAIL_TRANSPORT="log"  # or "http" for Resend
RESEND_API_KEY=""
MAIL_FROM="OkCMS <no-reply@okcms.local>"

# --- Storage ---
MEDIA_DRIVER="local"
MEDIA_UPLOAD_DIR="./storage/media"
SITEMAP_STORAGE_DIR="./storage/sitemaps"

# S3 / R2 / MinIO / etc. (optional drivers)
S3_ENDPOINT=""
S3_BUCKET=""
S3_ACCESS_KEY_ID=""
S3_SECRET_ACCESS_KEY=""
S3_REGION=""
S3_URL=""

# R2 (Cloudflare)
R2_ENDPOINT=""
R2_BUCKET=""
R2_ACCESS_KEY_ID=""
R2_SECRET_ACCESS_KEY=""
R2_URL=""

# --- Features ---
ENABLE_SSR="true"
ENABLE_REDIS_CACHE="true"
ENABLE_WEBHOOKS="true"
JOBS_ENABLED="true"

# --- Logging ---
OKCMS_DEBUG="false"
OKCMS_LOG_LEVEL="info"
OKCMS_LOG_FILE="./logs/app.log"
OKCMS_LOG_MAX_SIZE=10485760
OKCMS_LOG_MAX_FILES=5
OKCMS_LOG_RETENTION_DAYS=30

# --- Distributed tracing (OpenTelemetry, opt-in) ---
OKCMS_TRACING_ENABLED="false"
OTEL_SERVICE_NAME="okcms"
OTEL_EXPORTER_OTLP_ENDPOINT="http://localhost:4318"
OTEL_EXPORTER_OTLP_PROTOCOL="http/protobuf"
OTEL_EXPORTER_OTLP_HEADERS=""
OTEL_TRACES_SAMPLER="parentbased_traceidratio"
OTEL_TRACES_SAMPLER_ARG="0.1"
OTEL_RESOURCE_ATTRIBUTES=""

# --- i18n (database-backed UI catalog) ---
OKCMS_I18N_CACHE_TTL_SECONDS="300"
OKCMS_I18N_DISABLE_CACHE="false"
WEBLATE_WEBHOOK_TOKEN=""

# --- Webhooks ---
WEBHOOK_SECRET="generate-secure-secret"
```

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
UI strings are stored in the `locale_strings` database table instead of bundled
JSON files. The core namespace is `cms`; plugins use `plugin.<slug>`. Values use
ICU MessageFormat (variables, plural, select).

- `GET /api/v1/i18n/translations/:locale` returns the merged catalog with the
  configured fallback chain (`locale_fallback`, default `pt-BR → pt → en`),
  optional `namespaces` CSV and `limit`/`offset` pagination. Public endpoint
  exposes only the `cms` namespace; plugin namespaces are loaded on demand in
  the admin UI only when the user opens a plugin management page.
- Cache: server memory (TTL `OKCMS_I18N_CACHE_TTL_SECONDS`, default 300s), Redis
  L2 plus pub/sub invalidation (`okcms:i18n:invalidated`) when `REDIS_URL` is set,
  and `sessionStorage` in the admin. `OKCMS_I18N_DISABLE_CACHE=true` disables it.
- Strings live only in the `locale_strings` table; there is no JSON locale file
  read at runtime. Deactivation marks strings as obsolete; use
  `okcms i18n:cleanup` to purge after a grace period.
- CLI: `okcms i18n:extract`, `i18n:validate`, `i18n:types`, `i18n:import`,
  `i18n:export` (JSON/XLIFF), `i18n:cleanup`,
  `i18n:review-conflicts`. `i18n:validate` exits non-zero on missing keys or
  invalid ICU strings.
- Weblate: `POST /api/v1/i18n/webhooks/weblate` with `X-Webhook-Token`
  (`WEBLATE_WEBHOOK_TOKEN`). Accepts the custom payload or the native Weblate
  payload (`language`, `component`) to invalidate caches; local edits newer than
  the payload timestamp create conflicts for `i18n:review-conflicts`. Example
  stack: `docker compose -f docker-compose.weblate.yml up -d`.
- Full guide for theme/plugin developers: `docs/i18n-for-theme-plugin-devs.md`.

### Storage Drivers
Configure in Admin → Settings → Media or via env:

| Driver | Config |
|--------|--------|
| Local | `path`, `url` |
| S3 | `endpoint`, `region`, `bucket`, `access_key_id`, `secret_access_key`, `url` |
| R2 | `endpoint`, `bucket`, `access_key_id`, `secret_access_key`, `url` |
| MinIO | `endpoint`, `bucket`, `access_key_id`, `secret_access_key`, `url` |
| DO Spaces | `endpoint`, `region`, `bucket`, `access_key_id`, `secret_access_key`, `url` |
| Wasabi | `endpoint`, `region`, `bucket`, `access_key_id`, `secret_access_key`, `url` |
| GCS | `project_id`, `bucket`, `credentials_json`, `url` |
| Azure | `account_name`, `account_key`, `container`, `url` |
| B2 | `endpoint`, `key_id`, `application_key`, `bucket`, `url` |

## 🛠️ CLI Commands

### Development
```bash
# Enhanced dev - auto migrate, seed, theme:watch, server
bunx okcms dev

# Full dev environment - Docker (postgres+redis) + okcms dev
bunx okcms dev:all

# Options:
#   -p, --port <port>        Port (default: 3000)
#   -t, --theme <theme>      Theme name (default: default)
#   --skip-migrate           Skip migrations
#   --skip-seed              Skip seed
#   --skip-theme             Skip theme build
#   --skip-docker            Skip Docker Compose (dev:all)
#   --compose-file <file>    Docker Compose file (dev:all)
```

### Production Deploy
```bash
# Deploy with Cloudflare tunnel
bunx okcms deploy

# Options:
#   -v, --version <tag>      Docker image version (default: latest)
#   --env-file <file>        Env file (default: .env.prod)
#   --tunnel-token <token>   Cloudflare tunnel token
#   --tunnel-name <name>     Tunnel name (default: okcms)
#   -p, --port <port>        Local port (default: 3000)
#   --skip-build             Skip Docker build
#   --skip-migrate           Skip migrations
#   --seed                   Run database seed
#   --health-timeout <ms>    Health check timeout (default: 60000)
#   --no-rollback            Disable rollback on failure
```

### Other Commands
```bash
# Build for production
bunx okcms build

# Start production server
bunx okcms start

# Deploy to production (Cloudflare tunnel)
bunx okcms deploy

# Database
bunx okcms migrate [--push]
bunx okcms db:seed [--if-empty] [--template <default|blog|ecommerce|minimal>]
bunx okcms db:check

# Themes
bunx okcms theme:build [theme]
bunx okcms theme:dev [theme] [-p <port>]
bunx okcms theme:create <name>

# Plugins
bunx okcms plugin:build <plugin>
bunx okcms plugin:install <source> [-v <version>]
bunx okcms plugin:activate <plugin>
bunx okcms plugin:deactivate <plugin>
bunx okcms plugin:create <name>

# i18n
bunx okcms i18n:extract [--dry-run] [--locale en] [--namespace <ns>]
bunx okcms i18n:validate [--namespace <ns>] [--locale en]
bunx okcms i18n:types [--output <path>] [--from-json <file>]
bunx okcms i18n:import --format <json|xliff> --file <path> [--namespace <ns>] [--locale <locale>]
bunx okcms i18n:export --locale <locale> [--namespace <ns>] [--format <json|xliff>] [--output <path>]
bunx okcms i18n:cleanup --namespace <ns> [--grace-period-days <n>] [--purge]
bunx okcms i18n:review-conflicts [--locale <locale>] [--id <id> --resolve <local|incoming>]

# Version sync
bunx okcms sync-version [--write] [--bump <patch|minor|major>]

# Update packages + migrations
bunx okcms update [--check] [--dry-run] [--latest] [--skip-migrate]
```

## 🧪 Testing

```bash
# All unit tests (cms + admin + create-okcms)
bun run test

# E2E tests (Playwright)
bun run --cwd packages/cms test:e2e

# Coverage
bun run test:coverage
```

### Test Structure
```
packages/cms/
├── tests/
│   ├── e2e/
│   │   ├── customer-auth.spec.ts   # Customer login, register, refresh, logout, password reset
│   │   ├── theme.spec.ts           # Theme SSR rendering
│   │   └── content.spec.ts         # Public content rendering
│   └── src/
│       └── ...vitest unit tests...
packages/cms/admin/
├── src/
│   └── ...vitest unit tests...
packages/create-okcms/
├── src/
│   └── ...vitest unit tests...
```

148 unit tests passing across all packages.

## 🚀 Deployment

### Quick Deploy (Cloudflare Tunnel)
```bash
# 1. Configure production env
cp .env.example .env.prod
# Edit .env.prod with your DATABASE_URL, JWT_SECRET, etc.
# Add CLOUDFLARE_TUNNEL_TOKEN from Cloudflare Zero Trust dashboard

# 2. Deploy (builds image, runs migrations, starts with tunnel)
bunx okcms deploy --tunnel-token $CLOUDFLARE_TUNNEL_TOKEN

# Your site is now live at https://your-tunnel.trycloudflare.com
```

### Docker (Recommended)
```bash
# Build
docker build -t okcms:latest .

# Run
docker run -d \
  -p 3000:3000 \
  -e DATABASE_URL=postgresql://... \
  -e JWT_SECRET=... \
  okcms:latest
```

### Docker Compose (Production)
```yaml
# docker-compose.prod.yml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: okcms
      POSTGRES_USER: okcms
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data

  cms:
    build: .
    environment:
      DATABASE_URL: postgresql://okcms:${DB_PASSWORD}@postgres:5432/okcms
      REDIS_URL: redis://redis:6379
      NODE_ENV: production
    ports:
      - "3000:3000"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
```

### CI/CD Pipeline
```bash
# GitHub Actions handles:
# 1. Lint + TypeCheck
# 2. Unit + Integration tests
# 3. Build
# 4. Docker build (dev/prod)
# 5. Deploy preview
# 6. On tag: npm publish + GitHub Release
```

## 📚 API Documentation

See the full API documentation in [`API.md`](API.md).

## 🔌 Plugin Development

See the full plugin documentation in [`PLUGIN.md`](PLUGIN.md).

## 🌐 Theme Development

See the full theme documentation in [`THEME.md`](THEME.md).

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feat/amazing-feature`
3. Commit changes: `git commit -m 'feat: add amazing feature'`
4. Push branch: `git push origin feat/amazing-feature`
5. Open Pull Request

### Code Style
- TypeScript strict mode
- oxlint + Prettier
- Conventional Commits
- 100% type coverage

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- [Hono](https://hono.dev) - Fast, lightweight web framework
- [Drizzle ORM](https://orm.drizzle.team) - Type-safe SQL
- [Tailwind CSS](https://tailwindcss.com) - Utility-first CSS
- [Shadcn UI](https://ui.shadcn.com) - Beautiful components
- [TipTap](https://tiptap.dev) - Headless editor
- [Yjs](https://yjs.dev) - CRDT for collaboration

---

**Built with ❤️ by the OkCMS Team**

[Website](https://okcms.dev) • [Documentation](https://docs.okcms.dev) • [Discord](https://discord.gg/okcms) • [Twitter](https://twitter.com/okcms)
