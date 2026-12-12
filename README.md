# OkCMS - Headless CMS with Admin SPA, SSR Themes, Plugins & i18n

> **OkCMS** is a modern, production-ready Headless CMS built with TypeScript, featuring a React Admin SPA, Server-Side Rendered themes, plugin system, and full internationalization support.

[![Version](https://img.shields.io/badge/version-2.0.0-blue.svg)](https://github.com/oktis-works/cms/releases)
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
- **28 Admin Pages**: Dashboard, Content (List/Edit), Content Types, Media, Settings, Settings History, Email Templates, Users, Roles, Themes, Theme Config History, Plugins, Webhooks, API Keys, Comments, Taxonomies, Menus, Field Groups, Audit Logs, Scheduling, Scheduling List, Translations, Revisions, Collaboration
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
- **Extensible Catalogs**: Plugins and themes can register their own locales via `manifest.locales[]`; aggregated at `GET /api/v1/i18n/translations/:locale` (core + active theme + enabled plugins)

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

# --- Webhooks ---
WEBHOOK_SECRET="generate-secure-secret"
```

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

## 🧪 Testing

```bash
# Unit tests
bun run test

# Integration tests
bun run test:integration

# E2E tests
bun run test:e2e

# Coverage
bun run test --coverage
```

### Test Structure
```
tests/
├── e2e/
│   ├── auth.spec.ts          # Login, logout, protected routes
│   ├── content.spec.ts       # CRUD, publish, unpublish, delete
│   ├── media.spec.ts         # Upload, list, filter, actions
│   └── settings.spec.ts      # All settings tabs
├── unit/
│   ├── password.test.ts      # Argon2/bcrypt
│   ├── jwt.test.ts           # Token signing/verification
│   ├── field-type-merger.test.ts # Field type merging
│   └── storage.test.ts       # Storage service
```

## 🚀 Deployment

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

API endpoints follow REST conventions under `/api/v1`. Authentication uses JWT + HttpOnly cookies with CSRF protection.

### Quick Examples

#### Authentication
```bash
# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@okcms.local","password":"admin123"}' \
  -c cookies.txt

# Use cookie for subsequent requests
curl -X GET http://localhost:3000/api/v1/content \
  -b cookies.txt
```

#### Content CRUD
```bash
# Create content
curl -X POST http://localhost:3000/api/v1/content \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRF-Token: <from-cookie>" \
  -d '{
    "contentTypeId": "uuid-of-post-type",
    "title": "My New Post",
    "slug": "my-new-post",
    "excerpt": "Brief excerpt",
    "body": {},
    "status": "DRAFT"
  }'

# Publish
curl -X POST http://localhost:3000/api/v1/content/<id>/publish \
  -b cookies.txt \
  -H "X-CSRF-Token: <from-cookie>"
```

#### Media Upload
```bash
curl -X POST http://localhost:3000/api/v1/media/upload \
  -b cookies.txt \
  -H "X-CSRF-Token: <from-cookie>" \
  -F "file=@/path/to/image.png"
```

## 🔌 Plugin Development

```bash
# Create plugin structure
mkdir my-plugin && cd my-plugin

# plugin.json
{
  "name": "My Plugin",
  "slug": "my-plugin",
  "version": "1.0.0",
  "description": "My custom plugin",
  "author": "Me",
  "type": "plugin",
  "compatibility": { "cms": ">=1.0.0 <3.0.0" },
  "permissions": ["content:read", "content:write"],
  "entrypoints": {
    "server": "src/index.ts",
    "admin": "src/admin/index.ts"
  },
  "fieldTypes": [{
    "type": "my-plugin:custom-field",
    "label": "Custom Field",
    "category": "advanced",
    "icon": "puzzle",
    "adminComponentPath": "admin/components/CustomField.tsx",
    "adminRendererPath": "admin/components/CustomFieldRenderer.tsx",
    "configSchema": { "type": "object", "properties": {} }
  }],
  "admin": {
    "sidebar": {
      "label": "My Plugin",
      "icon": "puzzle",
      "position": 50,
      "pages": [
        { "slug": "dashboard", "label": "Dashboard", "component": "DashboardPage" }
      ]
    }
  }
}

# Create plugin skeleton
okcms create:plugin my-plugin

# Build and install
bun run plugin:build
okcms plugin:install ./my-plugin
okcms plugin:activate my-plugin
okcms plugin:deactivate my-plugin
```

Version compatibility is validated automatically on install via `semver.satisfies()` against `plugin.json` → `compatibility.cms`.

## 🌐 Theme Development

```bash
# Theme structure
themes/my-theme/
├── theme.json          # Manifest
├── vite.config.ts
├── tsconfig.json
├── src/
│   ├── entry-server.tsx
│   ├── entry-client.tsx
│   ├── App.tsx
│   ├── theme.css
│   ├── components/
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   ├── Post.tsx
│   │   ├── Page.tsx
│   │   ├── Archive.tsx
│   │   ├── Search.tsx
│   │   └── NotFound.tsx
│   ├── hooks/
│   ├── lib/
│   └── styles/
├── public/
└── locales/
    ├── pt-BR.json
    ├── en.json
    └── ...

# Create theme skeleton
okcms create:theme my-theme

# Build
bun run theme:build

# Dev with HMR
bun run theme:dev
```

### Theme API
```tsx
// src/App.tsx
import { ThemePageData } from '@oktis-works/okcms/theme-sdk';

export default function App({ locale, isRTL, site, page, menus, blocks, user, translations, seo }: ThemePageData) {
  const t = useTranslations(); // From LocaleProvider
  
  return (
    <html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <head>
        <title>{seo.title} | {site.title}</title>
        <meta name="description" content={seo.description} />
        <meta property="og:title" content={seo.ogTitle} />
        {seo.ogImage && <meta property="og:image" content={seo.ogImage} />}
      </head>
      <body className="min-h-screen flex flex-col">
        <Header menus={menus} user={user} />
        <main className="flex-1">
          {/* Render based on page.contentTypeSlug */}
        </main>
        <Footer site={site} />
      </body>
    </html>
  );
}
```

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