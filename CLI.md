# CLI.md — create-okcms (Scaffolding Package)

> **Separate package:** `create-okcms` (published on npm as `create-okcms`, **not** scoped `@oktis-works/`)
> **Responsibility:** Scaffolding, initialization, templates, project setup

---

## 1. Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    create-okcms (CLI)                       │
│  • Published on npm as: create-okcms                        │
│  • Installation: npx create-okcms my-project                │
│  • Generates: folder structure, configs, docker, base theme │
│  • Does not run the CMS — only prepares the project        │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    @oktis-works/okcms (Core)                  │
│  • Published on npm as: @oktis-works/okcms                  │
│  • Runs the CMS: API + Admin + SSR + Jobs                   │
│  • Installed as a dependency of the generated project       │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Installation and Usage

```bash
# Create new project
npx create-okcms my-project

# Options
npx create-okcms my-project --template=blog
npx create-okcms my-project --template=ecommerce
npx create-okcms my-project --no-git
npx create-okcms my-project --package-manager=bun
npx create-okcms my-project --skip-install

# Update create-okcms to latest version
npx create-okcms@latest my-project
```

---

## 3. What is Generated

```
my-project/
├── package.json              # Workspace root + scripts
├── bun.lockb                 # Lockfile (bun)
├── .gitignore
├── .env.example              # Variables template (cp .env.example .env)
├── docker-compose.yml        # Postgres + Redis + CMS
├── docker-compose.override.yml # Local override (not committed)
├── Dockerfile                # Multi-stage build
├── .github/workflows/        # CI/CD
│   ├── ci.yml
│   └── deploy.yml
├── README.md                 # Project documentation
├── themes/
│   └── default/              # Base theme (copied from core)
│       ├── package.json
│       ├── theme.json
│       ├── vite.config.ts
│       ├── tsconfig.json
│       ├── src/
│       │   ├── entry-server.tsx
│       │   ├── entry-client.tsx
│       │   ├── App.tsx
│       │   ├── theme.css
│       │   ├── components/
│       │   └── public/
│       └── public/
├── plugins/
│   └── .gitkeep              # Folder for local plugins
├── src/                      # Project custom code (optional)
│   ├── plugins/
│   ├── themes/
│   └── lib/
└── scripts/
    └── dev.sh                # Wrapper for `bun run dev`
```

---

## 4. Generated package.json

```json
{
  "name": "my-project",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "okcms dev",
    "start": "okcms start",
    "build": "okcms build",
    "migrate": "okcms migrate",
    "plugin:install": "okcms plugin:install",
    "plugin:build": "okcms plugin:build",
    "theme:build": "okcms theme:build",
    "db:seed": "okcms db:seed",
    "lint": "oxlint .",
    "test": "vitest run"
  },
  "dependencies": {
    "@oktis-works/okcms": "^2.5.1",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "oxlint": "^0.1.0",
    "vitest": "^1.0.0",
    "typescript": "^5.3.0"
  },
  "engines": {
    "node": ">=22.0.0",
    "bun": ">=1.1.0"
  },
  "packageManager": "bun@1.1.0"
}
```

---

## 5. .env.example

```bash
# App
APP_NAME="My Project"
APP_URL="http://localhost:3000"
NODE_ENV="development"

# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/my_project"

# Redis (optional - cache, sessions, queues)
REDIS_URL="redis://localhost:6379"

# Auth
JWT_SECRET="generate-secure-with-openssl-rand-base64-32"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_IN="7d"

# Admin
ADMIN_URL="http://localhost:3000/admin"
ADMIN_JWT_SECRET="another-different-secret"

# Email (optional)
SMTP_HOST=""
SMTP_PORT=""
SMTP_USER=""
SMTP_PASS=""
EMAIL_FROM=""

# Storage (optional — active driver: local | s3 | r2 | minio | spaces | wasabi | b2 | gcs | azure)
MEDIA_DRIVER="local"
S3_ENDPOINT=""
S3_BUCKET=""
S3_ACCESS_KEY_ID=""
S3_SECRET_ACCESS_KEY=""
S3_REGION=""

# Webhooks
WEBHOOK_SECRET="generate-secure-secret"

# Feature Flags
ENABLE_SSR="true"
ENABLE_REDIS_CACHE="false"
ENABLE_WEBHOOKS="true"
```

---

## 6. docker-compose.yml

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: my_project
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  cms:
    build:
      context: .
      dockerfile: Dockerfile
      target: development
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@postgres:5432/my_project
      - REDIS_URL=redis://redis:6379
      - NODE_ENV=development
    volumes:
      - .:/app
      - /app/node_modules
      - /app/dist
    ports:
      - "3000:3000"
      - "3001:3001"  # Vite Admin
      - "3002:3002"  # Vite Theme SSR
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    command: bun run dev

volumes:
  postgres_data:
  redis_data:
```

---

## 7. Dockerfile (Multi-stage)

```dockerfile
# Dockerfile
# ===========================================
# Stage 1: Base
# ===========================================
FROM oven/bun:1.1-alpine AS base
WORKDIR /app
ENV NODE_ENV=production

# ===========================================
# Stage 2: Dependencies
# ===========================================
FROM base AS deps
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile

# ===========================================
# Stage 3: Builder
# ===========================================
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

# ===========================================
# Stage 4: Production
# ===========================================
FROM base AS runner
COPY --from=builder /app/dist ./dist
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./

EXPOSE 3000
CMD ["bun", "run", "start"]
```

---

## 8. `create-okcms` command — Implementation

### Structure of package `create-okcms`

```
packages/create-okcms/
├── package.json
├── src/
│   ├── index.ts              # CLI entry point
│   ├── commands/
│   │   ├── init.ts           # Main command
│   │   ├── template.ts       # Available templates
│   │   └── utils.ts          # Helpers
│   ├── templates/
│   │   ├── default/          # Default template
│   │   ├── blog/             # Blog template
│   │   ├── ecommerce/        # E-commerce template
│   │   └── minimal/          # Minimal template (API + Admin)
│   └── utils/
│       ├── fs.ts             # File system helpers
│       ├── prompts.ts        # Interactive prompts
│       └── git.ts            # Git helpers
├── template/                 # Template files (copied)
│   ├── package.json.hbs
│   ├── .env.example.hbs
│   ├── docker-compose.yml.hbs
│   ├── Dockerfile.hbs
│   ├── .gitignore.hbs
│   ├── README.md.hbs
│   └── themes/
│       └── default/          # Base theme (copied from core)
└── bin/
    └── create-okcms          # Entry point bin
```

### Main command — src/commands/init.ts

```typescript
// src/commands/init.ts
import { Command } from 'commander';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { select, input, confirm, multiselect } from '@clack/prompts';
import { copyTemplate, renderTemplate } from '../utils/fs';
import { getTemplates } from '../templates';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function initCommand(projectName: string, options: InitOptions) {
  const cwd = resolve(process.cwd(), projectName);
  
  // 1. Validations
  if (await fs.stat(cwd).catch(() => false)) {
    const overwrite = await confirm({ message: 'Folder already exists. Overwrite?' });
    if (!overwrite) return;
  }

  // 2. Template selection (if not passed)
  let template = options.template;
  if (!template) {
    template = await select({
      message: 'Choose template:',
      options: [
        { value: 'default', label: 'Default (blog + pages)' },
        { value: 'blog', label: 'Blog-focused' },
        { value: 'ecommerce', label: 'E-commerce' },
        { value: 'minimal', label: 'Minimal (API + Admin only)' },
      ],
    });
  }

  // 3. Project settings
  const config = await getProjectConfig(projectName, options);

  // 4. Copy base template
  const templatePath = resolve(__dirname, '../templates', template);
  await copyTemplate(
    resolve(__dirname, '../templates/base'),
    cwd,
    { projectName, ...config }
  );

  // 5. Copy base theme (from core)
  await copyCoreTheme(cwd);

  // 6. Install dependencies (unless --skip-install)
  if (!options.skipInstall) {
    await runInstall(cwd);
  }

  // 7. Initialize git
  if (!options.noGit) {
    await initGit(cwd);
  }

  console.log(chalk.green(`\n✅ Project "${projectName}" created successfully!`));
  console.log(chalk.cyan(`\n  cd ${projectName}`));
  console.log(chalk.cyan(`  bun run dev`));
}
```

### Available Templates

| Template | Description | Use |
|----------|-------------|-----|
| `default` | Blog + pages + full Admin | General projects |
| `blog` | Content-focused, SEO, categories | Blogs, news |
| `ecommerce` | Products, cart, checkout | Stores |
| `minimal` | API + Admin only (no public theme) | Headless, mobile apps |

---

## 9. Integration with Core (`@oktis-works/okcms`)

### How the base theme comes from Core

```typescript
// src/utils/fs.ts
async function copyCoreTheme(projectRoot: string) {
  // The base theme comes from the installed @oktis-works/okcms
  const coreThemePath = resolve(
    import.meta.dirname,
    '../../node_modules/@oktis-works/okcms/themes/default'
  );
  
  await copyDir(
    coreThemePath,
    resolve(projectRoot, 'themes/default'),
    { ignore: ['node_modules', 'dist', '.git'] }
  );
}
```

### Synchronized Versioning

```json
// package.json of the generated project
{
  "dependencies": {
    "@oktis-works/okcms": "^2.5.1"
  }
}
```

- `create-okcms@1.0.0` generates project with `@oktis-works/okcms@^1.0.0`
- Versions synchronized via `bun run sync-version` in the monorepo

---

## 10. Commands Available in `create-okcms`

| Command | Description |
|---------|-------------|
| `create-okcms <project-name>` | Create new project |
| `create-okcms --version` | CLI version |
| `create-okcms --help` | Help |
| `create-okcms template list` | List templates |
| `create-okcms template add <name>` | Add custom template |

## 11. Commands Available in Core (`@oktis-works/okcms`)

All commands below run inside a generated project (via `bun run <command>` or `bunx okcms <command>`).

| Command | Description |
|---------|-------------|
| `okcms dev` | Start development server with auto-migrate, seed, theme:watch |
| `okcms dev:all` | Full dev environment (Docker + okcms dev) |
| `okcms build` | Build for production (server + admin + themes) |
| `okcms start` | Start production server (already built) |
| `okcms migrate` | Run database migrations (drizzle-kit) |
| `okcms db:seed [--if-empty] [--template <name>]` | Seed database; creates home page, links `home_page_id` and seeds template content |
| `okcms db:check` | Validate PostgreSQL connection without running migrations |
| `okcms plugin:build <plugin>` | Build plugin admin bundle |
| `okcms plugin:install <source>` | Install plugin (npm, github, local path) |
| `okcms plugin:activate <plugin>` | Activate plugin + validate deps |
| `okcms plugin:deactivate <plugin>` | Deactivate plugin |
| `okcms plugin:create <name>` | Scaffold new plugin |
| `okcms theme:build [theme]` | Build theme for production |
| `okcms theme:dev [theme]` | Start theme dev server (SSR + HMR) |
| `okcms theme:create <name>` | Scaffold a complete React + Vite theme (Router, Helmet, routes.tsx, locales, meta fields) |
| `okcms deploy` | Deploy to production (Cloudflare tunnel, build, migrate, health check) |
| `okcms update` | Update packages + apply pending migrations |
| `okcms sync-version` | Synchronize versions across all workspaces |
| `okcms i18n:extract [--dry-run] [--locale <locale>] [--namespace <ns>]` | Scan admin, themes and plugins for `t()` keys and register missing keys |
| `okcms i18n:validate [--namespace <ns>] [--locale <locale>]` | Report keys missing from the database, unused keys and invalid ICU syntax (exit 1 on errors) |
| `okcms i18n:types [--output <path>] [--from-json <file>]` | Generate `LocaleKey` TypeScript types from the database |
| `okcms i18n:import --format <json\|xliff> --file <path> [--namespace <ns>] [--locale <locale>]` | Import translations into `locale_strings` with ICU validation |
| `okcms i18n:export --locale <locale> [--namespace <ns>] [--format <json\|xliff>] [--output <path>]` | Export translations as JSON or XLIFF |
| `okcms i18n:cleanup --namespace <ns> [--grace-period-days <n>] [--purge]` | Mark a namespace obsolete or purge obsolete rows after the grace period |
| `okcms i18n:review-conflicts [--locale <locale>] [--id <id> --resolve <local\|incoming>]` | List or resolve CMS/Weblate conflicts |

### `okcms update` — Core CLI

Available in generated projects (`bun run update` or `okcms update`). Updates every project package (dependencies and devDependencies), rewrites `package.json` deterministically, then applies pending database migrations with the newly installed CLI.

```bash
# Update packages and apply migrations
bun run update

# Only report outdated packages (read-only, exit 1 when updates exist)
bun run update --check

# Allow major version jumps
bun run update --latest

# Update packages without touching the database
bun run update --skip-migrate

# Preview changes without writing or executing anything
bun run update --dry-run
```

Flags:

| Flag | Behavior |
|------|----------|
| `--check` | Reports outdated packages without writing files or running commands. Exits 1 when any package is outdated. |
| `--dry-run` | Prints the planned install commands, manifest changes, version change and migration command without applying them. |
| `--latest` | Allows major version jumps for exact-version packages and ranges. |
| `--skip-migrate` | Skips the migration step. |
| `--skip-validation` / `--no-db-check` | Forwarded to the migration CLI. |
| `--non-interactive` | Forwarded to the migration CLI (fail fast in CI/CD). |
| `--db-url <url>` | Forwarded to the migration CLI and set as `DATABASE_URL` for that child process. |

Version policy:
1. Detects the package manager from the lockfile (`bun.lockb`, `bun.lock`, `package-lock.json`, `yarn.lock` or `pnpm-lock.yaml`).
2. Reads the npm registry version list for each dependency. Non-semver specs (`file:`, `github:`, `workspace:`, dist-tags) are left unchanged.
3. Range specs (`^`, `~`, `>=`, etc.) move to the highest published version that satisfies the range; the original operator is preserved.
4. Exact specs move to the highest published version in the same major line (same minor line for `0.x`). Pass `--latest` to allow major jumps.
5. Installs the selected exact versions with the detected package manager, then rewrites `package.json` atomically, preserving key order, indentation and the original operator.
6. In consumer projects that declare `@oktis-works/okcms`, the top-level `version` follows the new okcms version only when its current value matches the previous okcms version. Monorepo and internal manifests keep their own version.
7. Runs `node_modules/.bin/okcms migrate` from the newly installed package, so migrations use the updated code instead of the previous in-memory module.
8. The final check compares range entries with `semver.satisfies(installed, declared)` and exact entries by equality; remaining mismatches exit with code 1.

Legacy projects scaffolded before 2.6.11 may pin `@oktis-works/okcms` to an exact version. Run one of these once to move to the current release:

```bash
bunx @oktis-works/okcms@latest update
# or
bun add @oktis-works/okcms@latest && bun run update
```

The script is exposed in the generated `package.json` as `"update": "okcms update"`.

### `okcms dev` e `okcms dev:all` — flags de inicialização

Os comandos `okcms dev` e `okcms dev:all` aceitam as seguintes flags para acelerar a subida do servidor:

| Flag | Descrição |
|------|-----------|
| `--skip-jobs` | Pula a inicialização do agendador de jobs (pg-boss). O servidor fica disponível imediatamente; os jobs não rodam até reiniciar sem a flag. |
| `--skip-sitemaps` | Pula a geração inicial de sitemaps (SEO). Os sitemaps podem ser gerados depois via `POST /api/v1/seo/sitemap/generate`. |
| `--skip-migrate` | Pula a execução de migrations do banco. |
| `--skip-seed` | Pula o seed do banco. Sem a flag, o seed idempotente roda sempre e aborta a subida se falhar. |
| `--skip-i18n` | Pula a extração de chaves i18n (`i18n:extract`) que roda após o seed. |
| `--skip-theme` | Pula o `theme:build` em modo watch. |

Exemplos:
```bash
# Servidor sobe o mais rápido possível (sem jobs, sem sitemaps)
okcms dev --skip-jobs --skip-sitemaps

# Dev:all com Docker, mas sem jobs nem sitemaps
okcms dev:all --skip-jobs --skip-sitemaps
```

O `db:seed` roda em uma única transação e é idempotente por registro. Ele detecta o template pelo tema presente em `themes/` (ou aceita `--template`), cria a página home, aponta `home_page_id` para ela e popula conteúdo de exemplo (posts, produtos, taxonomias). Grava a option `seed.version` no fim; `--if-empty` só pula quando esse marcador é igual à versão do pacote. O template `minimal` copia o marcador headless `themes/minimal`; nesse modo o CMS responde API + Admin e devolve 404 para páginas públicas.

Quando essas etapas são puladas, o `/health` responde imediatamente. Jobs e sitemaps inicializam em background quando as flags não são usadas, sem bloquear a disponibilidade HTTP. O tempo de boot de cada etapa é logado (`server.timing`) para diagnóstico.

---

## 11. Publishing to npm

```json
// packages/create-okcms/package.json
{
  "name": "create-okcms",
  "version": "2.5.1",
  "description": "Scaffolding CLI for OkCMS projects",
  "bin": {
    "create-okcms": "./bin/create-okcms"
  },
  "files": [
    "dist",
    "bin",
    "template"
  ],
  "publishConfig": {
    "access": "public",
    "registry": "https://registry.npmjs.org/"
  }
}
```

**Important:** `create-okcms` is **unscoped** (`create-okcms`), while the core is scoped (`@oktis-works/okcms`). This allows `npx create-okcms` to work natively.

---

## 12. Complete User Flow

```bash
# 1. Create project
npx create-okcms my-blog --template=blog

# 2. Enter project
cd my-blog

# 3. Configure .env
cp .env.example .env
# edit .env with credentials

# 4. Start infrastructure (Postgres + Redis)
docker-compose up -d

# 5. Run migrations
bun run migrate

# 6. Seed database
bun run db:seed

# 7. Start development
bun run dev
# Access: http://localhost:3000 (site)
#         http://localhost:3000/admin (admin)
```

---

## 13. `create-okcms` Checklist

- [ ] `bin/create-okcms` executable
- [ ] Templates base + blog + ecommerce + minimal
- [ ] Interactive prompts (clack)
- [ ] Handlebars templates (`.hbs`)
- [ ] Copies base theme from `@oktis-works/okcms`
- [ ] Generates `package.json` with correct dependencies
- [ ] Generates `.env.example` (user creates `.env` with `cp`)
- [ ] Generates `docker-compose.yml` + `Dockerfile`
- [ ] Generates `.github/workflows/ci.yml`
- [ ] Generates appropriate `.gitignore`
- [ ] `bun run dev` works out-of-the-box
- [ ] `bun run build` + `bun run start` work
- [ ] Published on npm as `create-okcms` (unscoped)
- [ ] Version synchronized with `@oktis-works/okcms`

---

## 14. References

- [clack prompts](https://github.com/clack-prompts/clack)
- [Handlebars templates](https://handlebarsjs.com/)
- [Vite SSR](https://vitejs.dev/guide/ssr.html)
- [Bun](https://bun.sh/docs)

---

## 15. Detailed Command Reference (Monorepo / Core)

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
