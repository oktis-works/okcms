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

Project structure: see [`CONTRIBUTING.md`](CONTRIBUTING.md#project-structure).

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

See [`CONFIGURATION.md`](CONFIGURATION.md) for environment variables, tracing, i18n, and storage driver details.

## 🛠️ CLI Commands

See [`CLI.md`](CLI.md) for the full command reference, including flags and examples.

## 🧪 Testing

See [`CONTRIBUTING.md`](CONTRIBUTING.md#monorepo-testing) for test commands and the test structure.

## 🚀 Deployment

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for quick deploy, Docker, Compose, and CI/CD details.

## 📚 Documentation

- [`API.md`](API.md) — REST API reference (`/api/v1`) and OpenAPI endpoint.
- [`PLUGIN.md`](PLUGIN.md) — Plugin architecture and development guide.
- [`THEME.md`](THEME.md) — Theme architecture and development guide.
- [`CLI.md`](CLI.md) — CLI command reference.
- [`CONFIGURATION.md`](CONFIGURATION.md) — Environment variables, tracing, storage driver configuration.
- [`DEPLOYMENT.md`](DEPLOYMENT.md) — Quick deploy, Docker, Docker Compose, CI/CD.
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
