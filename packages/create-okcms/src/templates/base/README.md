# {{projectName}}

{{description}}

Projeto OkCMS criado a partir do template.

## 🚀 Features

### Core CMS
- **Authentication & Authorization**: JWT + HttpOnly cookies, Argon2/bcrypt, CSRF protection, rate limiting, granular RBAC
- **Content Management**: Full CRUD, custom content types, SEO fields, draft/published/trashed states, revisions
- **Media Library**: Upload, organize, replace, delete with multiple storage drivers (Local, S3, R2, GCS, Azure, MinIO, Wasabi, B2, DO Spaces)
- **Taxonomies**: Categories, tags, custom hierarchical taxonomies
- **Menus**: Hierarchical menus with drag-and-drop reordering
- **Users & Roles**: Granular permissions matrix, system roles (Admin, Editor, Author)
- **Webhooks**: Event-driven integrations with retry logic
- **API Keys**: Secure external access with usage tracking
- **Comments**: Moderation workflow (pending/approved/spam/trashed)
- **Audit Logs**: Complete activity tracking with filtering

### Admin Interface
- **React 18 + Vite + Tailwind + Shadcn UI**: Modern, accessible, responsive
- **16 Admin Pages**: Dashboard, Content, Media, Settings, Users, Roles, Themes, Plugins, Webhooks, API Keys, Comments, Taxonomies, Menus, Field Groups, Audit Logs
- **Dark Mode + RTL Support**: Full theming with CSS logical properties
- **28+ Field Types**: Text, rich text (TipTap), media, relationships, repeaters, flexible content, groups, conditional logic (show/hide fields based on other field values)
- **Dashboard Widgets**: At a Glance, Quick Draft, Recent Activity

### Theming & SSR
- **SSR Dual-Mode**: Vite HMR in dev, static build + dynamic import in production
- **Default Theme**: 6 templates (Home, Post, Page, Archive, Search, 404) with Tailwind + CSS variables
- **Theme Settings**: Configurable via Admin with live preview
- **Preview Mode**: Token-based preview with draft mode support
- **Blocks**: Rendered in all 6 templates via `BlockRenderer` (hero, cta, gallery, text, image + fallback)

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
│   │   │   ├── server/               # Hono API server
│   │   │   ├── admin/                # React Admin SPA
│   │   │   ├── theme-sdk/            # Theme development SDK
│   │   │   ├── admin-sdk/            # Admin SDK (hooks, components)
│   │   │   ├── plugin-sdk/           # Plugin development SDK
│   │   │   ├── cli/                  # CLI commands
│   │   │   └── themes/default/       # Default SSR theme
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
MAIL_TRANSPORT="log"
RESEND_API_KEY=""
MAIL_FROM="OkCMS <no-reply@okcms.local>"

# --- Storage ---
MEDIA_DRIVER="local"
MEDIA_UPLOAD_DIR="./storage/media"
SITEMAP_STORAGE_DIR="./storage/sitemaps"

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

# --- Webhooks ---
WEBHOOK_SECRET="generate-secure-secret"
```

## 🧪 Testing

```bash
# Unit tests
bun run test

# Coverage
bun run test --coverage
```

## 🚀 Deployment

### Docker (Recommended)
```bash
docker build -t okcms:latest .
docker run -d \
  -p 3000:3000 \
  -e DATABASE_URL=postgresql://... \
  -e JWT_SECRET=... \
  okcms:latest
```

## 📚 API Documentation

API endpoints follow REST conventions under `/api/v1`. Authentication uses JWT + HttpOnly cookies with CSRF protection.

## 🔌 Plugin Development

```bash
# Build and install
bun run plugin:build
okcms plugin:install ./my-plugin
okcms plugin:activate my-plugin
okcms plugin:deactivate my-plugin
```

Version compatibility is validated automatically on install via `semver.satisfies()` against `plugin.json` → `compatibility.cms`.

## 🌐 Theme Development

```bash
# Build
bun run theme:build

# Dev with HMR
bun run theme:dev
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feat/amazing-feature`
3. Commit changes: `git commit -m 'feat: add amazing feature'`
4. Push branch: `git push origin feat/amazing-feature`
5. Open Pull Request

## 📄 License

MIT License.
