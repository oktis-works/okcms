# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial project structure and monorepo setup
- Core CMS with authentication, content, media, taxonomy, menus, users, settings
- Admin SPA with React 18, Vite, Tailwind, Shadcn UI
- SSR Dual-Mode themes with 6 templates
- i18n with 14 locales (3 RTL)
- Plugin system with admin bundles
- Storage drivers with fallback chain
- SEO sitemap/robots generation
- CLI scaffolding (create-okcms)

### Changed
- N/A

### Deprecated
- N/A

### Removed
- N/A

### Fixed
- N/A

### Security
- N/A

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