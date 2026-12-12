# CLI.md — create-okcms (Scaffolding Package)

> **Pacote separado:** `create-okcms` (publicado no npm como `create-okcms`, **não** scoped `@oktis-works/`)
> **Responsabilidade:** Scaffolding, inicialização, templates, setup de projeto

---

## 1. Visão Geral

```
┌─────────────────────────────────────────────────────────────┐
│                    create-okcms (CLI)                       │
│  • Publicado no npm como: create-okcms                      │
│  • Instalação: npx create-okcms meu-projeto                 │
│  • Gera: estrutura de pastas, configs, docker, tema base   │
│  • Não roda o CMS — apenas prepara o projeto               │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    @oktis-works/okcms (Core)                  │
│  • Publicado no npm como: @oktis-works/okcms                  │
│  • Roda o CMS: API + Admin + SSR + Jobs                     │
│  • Instalado como dependência do projeto gerado             │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Instalação e Uso

```bash
# Cria novo projeto
npx create-okcms meu-projeto

# Opções
npx create-okcms meu-projeto --template=blog
npx create-okcms meu-projeto --template=ecommerce
npx create-okcms meu-projeto --no-git
npx create-okcms meu-projeto --package-manager=bun
npx create-okcms meu-projeto --skip-install

# Atualiza create-okcms para versão mais recente
npx create-okcms@latest meu-projeto
```

---

## 3. O que é Gerado

```
meu-projeto/
├── package.json              # Workspace root + scripts
├── bun.lockb                 # Lockfile (bun)
├── .gitignore
├── .env.example              # Template de variáveis (cp .env.example .env)
├── docker-compose.yml        # Postgres + Redis + CMS
├── docker-compose.override.yml # Override local (não commitado)
├── Dockerfile                # Multi-stage build
├── .github/workflows/        # CI/CD
│   ├── ci.yml
│   └── deploy.yml
├── README.md                 # Documentação do projeto
├── themes/
│   └── default/              # Tema base (copiado do core)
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
│       │   └── locales/
│       └── public/
├── plugins/
│   └── .gitkeep              # Pasta para plugins locais
├── src/                      # Código customizado do projeto (opcional)
│   ├── plugins/
│   ├── themes/
│   └── lib/
└── scripts/
    └── dev.sh                # Wrapper para `bun run dev`
```

---

## 4. package.json Gerado

```json
{
  "name": "meu-projeto",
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
    "@oktis-works/okcms": "^1.0.0",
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
APP_NAME="Meu Projeto"
APP_URL="http://localhost:3000"
NODE_ENV="development"

# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/meu_projeto"

# Redis (opcional - cache, sessions, queues)
REDIS_URL="redis://localhost:6379"

# Auth
JWT_SECRET="gere-um-seguro-com-openssl-rand-base64-32"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_IN="7d"

# Admin
ADMIN_URL="http://localhost:3000/admin"
ADMIN_JWT_SECRET="outro-seguro-diferente"

# Email (opcional)
SMTP_HOST=""
SMTP_PORT=""
SMTP_USER=""
SMTP_PASS=""
EMAIL_FROM=""

# Storage (opcional — driver ativo: local | s3 | r2 | minio | spaces | wasabi | b2 | gcs | azure)
MEDIA_DRIVER="local"
S3_ENDPOINT=""
S3_BUCKET=""
S3_ACCESS_KEY_ID=""
S3_SECRET_ACCESS_KEY=""
S3_REGION=""

# Webhooks
WEBHOOK_SECRET="gere-um-seguro"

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
      POSTGRES_DB: meu_projeto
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
      - DATABASE_URL=postgresql://postgres:postgres@postgres:5432/meu_projeto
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

## 8. Comando `create-okcms` — Implementação

### Estrutura do Pacote `create-okcms`

```
packages/create-okcms/
├── package.json
├── src/
│   ├── index.ts              # Entry point CLI
│   ├── commands/
│   │   ├── init.ts           # Comando principal
│   │   ├── template.ts       # Templates disponíveis
│   │   └── utils.ts          # Helpers
│   ├── templates/
│   │   ├── default/          # Template padrão
│   │   ├── blog/             # Template blog
│   │   ├── ecommerce/        # Template e-commerce
│   │   └── minimal/          # Template mínimo (API + Admin)
│   └── utils/
│       ├── fs.ts             # File system helpers
│       ├── prompts.ts        # Prompts interativos
│       └── git.ts            # Git helpers
├── template/                 # Arquivos de template (copiados)
│   ├── package.json.hbs
│   ├── .env.example.hbs
│   ├── docker-compose.yml.hbs
│   ├── Dockerfile.hbs
│   ├── .gitignore.hbs
│   ├── README.md.hbs
│   └── themes/
│       └── default/          # Tema base (copiado do core)
└── bin/
    └── create-okcms          # Entry point bin
```

### Comando Principal — src/commands/init.ts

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
  
  // 1. Validações
  if (await fs.stat(cwd).catch(() => false)) {
    const overwrite = await confirm({ message: 'Pasta já existe. Sobrescrever?' });
    if (!overwrite) return;
  }

  // 2. Seleção de template (se não passado)
  let template = options.template;
  if (!template) {
    template = await select({
      message: 'Escolha o template:',
      options: [
        { value: 'default', label: 'Padrão (blog + páginas)' },
        { value: 'blog', label: 'Blog focado' },
        { value: 'ecommerce', label: 'E-commerce' },
        { value: 'minimal', label: 'Mínimo (apenas API + Admin)' },
      ],
    });
  }

  // 3. Configurações do projeto
  const config = await getProjectConfig(projectName, options);

  // 4. Copia template base
  const templatePath = resolve(__dirname, '../templates', template);
  await copyTemplate(
    resolve(__dirname, '../templates/base'),
    cwd,
    { projectName, ...config }
  );

  // 5. Copia tema base (do core)
  await copyCoreTheme(cwd);

  // 6. Instala dependências (se não --skip-install)
  if (!options.skipInstall) {
    await runInstall(cwd);
  }

  // 7. Inicializa git
  if (!options.noGit) {
    await initGit(cwd);
  }

  console.log(chalk.green(`\n✅ Projeto "${projectName}" criado com sucesso!`));
  console.log(chalk.cyan(`\n  cd ${projectName}`));
  console.log(chalk.cyan(`  bun run dev`));
}
```

### Templates Disponíveis

| Template | Descrição | Uso |
|----------|-----------|-----|
| `default` | Blog + páginas + Admin completo | Projetos gerais |
| `blog` | Focado em conteúdo, SEO, categorias | Blogs, news |
| `ecommerce` | Produtos, carrinho, checkout | Lojas |
| `minimal` | Apenas API + Admin (sem tema público) | Headless, apps móveis |

---

## 9. Integração com Core (`@oktis-works/okcms`)

### Como o tema base vem do Core

```typescript
// src/utils/fs.ts
async function copyCoreTheme(projectRoot: string) {
  // O tema base vem do @oktis-works/okcms instalado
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

### Versionamento Sincronizado

```json
// package.json do projeto gerado
{
  "dependencies": {
    "@oktis-works/okcms": "^1.0.0"
  }
}
```

- `create-okcms@1.0.0` gera projeto com `@oktis-works/okcms@^1.0.0`
- Versões sincronizadas via `bun run sync-version` no monorepo

---

## 10. Comandos Disponíveis no `create-okcms`

| Comando | Descrição |
|---------|-----------|
| `create-okcms <project-name>` | Cria novo projeto |
| `create-okcms --version` | Versão do CLI |
| `create-okcms --help` | Ajuda |
| `create-okcms template list` | Lista templates |
| `create-okcms template add <name>` | Adiciona template customizado |

---

## 11. Publicação no npm

```json
// packages/create-okcms/package.json
{
  "name": "create-okcms",
  "version": "1.0.0",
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

**Importante:** `create-okcms` é **não-scoped** (`create-okcms`), enquanto o core é scoped (`@oktis-works/okcms`). Isso permite `npx create-okcms` funcionar nativamente.

---

## 12. Fluxo Completo do Usuário

```bash
# 1. Cria projeto
npx create-okcms meu-blog --template=blog

# 2. Entra no projeto
cd meu-blog

# 3. Configura .env
cp .env.example .env
# edita .env com credenciais

# 4. Sobe infra (Postgres + Redis)
docker-compose up -d

# 5. Roda migrações
bun run migrate

# 6. Inicia desenvolvimento
bun run dev
# Acessa: http://localhost:3000 (site)
#        http://localhost:3000/admin (admin)
```

---

## 13. Checklist do `create-okcms`

- [ ] `bin/create-okcms` executável
- [ ] Templates base + blog + ecommerce + minimal
- [ ] Prompts interativos (clack)
- [ ] Templates Handlebars (`.hbs`)
- [ ] Copia tema base do `@oktis-works/okcms`
- [ ] Gera `package.json` com dependências corretas
- [ ] Gera `.env.example` (o usuário cria `.env` com `cp`)
- [ ] Gera `docker-compose.yml` + `Dockerfile`
- [ ] Gera `.github/workflows/ci.yml`
- [ ] Gera `.gitignore` adequado
- [ ] `bun run dev` funciona out-of-the-box
- [ ] `bun run build` + `bun run start` funcionam
- [ ] Publicado no npm como `create-okcms` (não scoped)
- [ ] Versão sincronizada com `@oktis-works/okcms`

---

## 14. Referências

- [clack prompts](https://github.com/clack-prompts/clack)
- [Handlebars templates](https://handlebarsjs.com/)
- [Vite SSR](https://vitejs.dev/guide/ssr.html)
- [Bun](https://bun.sh/docs)