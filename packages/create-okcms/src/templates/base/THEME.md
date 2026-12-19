# THEME.md — Guia Completo de Desenvolvimento de Temas

> **Stack:** React 19 + Vite + React Router + React Helmet Async + Tailwind CSS + TypeScript
> **SSR:** Dual-mode (Dev/Prod) com Hono + Vite
> **Build:** `vite build` → `dist/themes/{theme}/` (server + client)

---

## 1. Estrutura de Pastas do Tema

```
themes/meu-tema/
├── index.html                # HTML padrão do Vite (dev/standalone)
├── package.json              # Dependências do tema
├── theme.json                # Manifesto obrigatório
├── vite.config.ts            # Config Vite (base /themes/<tema>/)
├── tsconfig.json             # TypeScript config
├── src/
│   ├── main.tsx              # Client entry (BrowserRouter + HelmetProvider + hydrateRoot)
│   ├── entry-server.tsx      # SSR entry point (obrigatório)
│   ├── entry-client.tsx      # Alias de compatibilidade para main.tsx
│   ├── routes.tsx            # Tabela de rotas do React Router (SSR + cliente)
│   ├── App.tsx               # Shell body-only (sem html/head/body)
│   ├── theme.css             # Estilos globais (Tailwind + custom)
│   ├── components/           # Componentes do tema
│   │   ├── Layout.tsx
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   ├── Post.tsx
│   │   ├── Page.tsx
│   │   ├── Archive.tsx
│   │   └── ...
│   ├── hooks/                # Custom hooks
│   ├── lib/                  # Utils, helpers
│   └── styles/               # CSS modules, globals
├── public/                   # Assets estáticos (favicons, images)
├── locales/                  # Traduções do tema
│   ├── pt-BR.json
│   ├── en.json
│   └── ...
└── dist/                     # Gerado pelo build (não commitar)
    ├── server/entry.js       # SSR bundle
    ├── client/entry.js       # Client bundle
    ├── theme-build.json      # Metadados do build
    └── assets/               # CSS/JS com hash
```

---

## 2. theme.json — Manifesto Obrigatório

```json
{
  "name": "meu-tema",
  "slug": "meu-tema",
  "version": "1.0.0",
  "description": "Meu tema personalizado",
  "author": "Seu Nome",
  "type": "theme",
  "compatibility": {
    "cms": "^1.0.0 || ^2.0.0"
  },
  "render": {
    "engine": "react",
    "apiVersion": 2,
    "hydration": "islands",
    "entry": "src/entry-server.tsx"
  },
  "stylesConfig": {
    "engine": "css",
    "entry": "src/theme.css",
    "output": "dist/theme.css"
  },
  "provides": {
    "layouts": ["home", "single", "page", "archive", "404", "search"],
    "assets": ["dist/theme.css"]
  },
  "settings": [
    {
      "name": "primaryColor",
      "type": "color",
      "label": "Cor Primária",
      "default": "#2563eb"
    },
    {
      "name": "showSidebar",
      "type": "boolean",
      "label": "Mostrar Sidebar",
      "default": true
    }
  ],
  "scripts": {
    "build": "vite build",
    "dev": "vite dev"
  }
}
```

**Campos obrigatórios:** `name`, `slug`, `version`, `render.engine`, `render.entry`.

Temas headless (como o marcador `minimal`) usam `"headless": true`, `render.engine: "headless"` e não precisam de `render.entry`. O CMS responde apenas API + Admin e devolve 404 para páginas públicas. Projetos sem a pasta `themes/` também rodam em modo headless.

---

## 3. entry-server.tsx — SSR Entry Point

```tsx
// src/entry-server.tsx
import { renderToString } from 'react-dom/server';
import type { ComponentType } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { StaticRouter, Routes, Route } from 'react-router-dom';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import App from './App';
import { Home } from './components/Home';
import { Post } from './components/Post';
import { Page } from './components/Page';
import { Archive } from './components/Archive';
import { Search } from './components/Search';
import { NotFound } from './components/NotFound';

const templates: Record<string, ComponentType<any>> = {
  home: Home,
  single: Post,
  page: Page,
  archive: Archive,
  search: Search,
  '404': NotFound,
};

export function render(data: ThemePageData, templateKey: string): string {
  const Component = templates[templateKey] ?? NotFound;
  const helmetContext: { helmet?: any } = {};
  const body = renderToString(
    <HelmetProvider context={helmetContext}>
      <StaticRouter location={new URL(data.seo.canonicalUrl || '/', data.site.url || 'http://localhost').pathname}>
        <Routes>
          <Route element={<App {...data} />}>
            <Route path="*" element={<Component {...data} />} />
          </Route>
        </Routes>
      </StaticRouter>
    </HelmetProvider>
  );

  const helmet = helmetContext.helmet;
  const theme = data.site.theme || 'default';
  const isDev = (globalThis as any).process?.env?.NODE_ENV !== 'production';
  const clientEntry = isDev
    ? `/themes/${theme}/src/main.tsx`
    : `/themes/${theme}/client/entry.js`;

  return `<!DOCTYPE html>
<html lang="${data.locale}" dir="${data.isRTL ? 'rtl' : 'ltr'}">
<head>
  <meta charSet="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${helmet?.title?.toString() ?? ''}
  ${helmet?.meta?.toString() ?? ''}
  ${helmet?.link?.toString() ?? ''}
  <link rel="stylesheet" href="/themes/${theme}/theme.css" />
  ${helmet?.script?.toString() ?? ''}
</head>
<body>
  <div id="root">${body}</div>
  <script id="okcms-theme-hydration" type="application/json">${JSON.stringify({ templateKey, data }).replace(/</g, '\\u003c')}</script>
  <script type="module" src="${clientEntry}"></script>
</body>
</html>`;
}
```

**Pontos-chave:**
- O Hono lê o payload de hidratação e chama `render(data, templateKey)`
- `renderToString` gera HTML estático (SSR puro — nada de `document` neste arquivo)
- `HelmetProvider` coleta as tags SEO e o documento as injeta no `<head>`
- Em dev o HTML aponta para `/themes/<tema>/src/main.tsx`; em produção para `/themes/<tema>/client/entry.js`
- O Hono injeta o HTML retornado no response final

---

## 4. main.tsx / entry-client.tsx — Hidratação Client-Side

```tsx
// src/main.tsx
import { hydrateRoot } from 'react-dom/client';
import type { ComponentType } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import App from './App';
import { Home } from './components/Home';
import { Post } from './components/Post';
import { Page } from './components/Page';
import { Archive } from './components/Archive';
import { Search } from './components/Search';
import { NotFound } from './components/NotFound';
import './theme.css';

const templates: Record<string, ComponentType<any>> = {
  home: Home,
  single: Post,
  page: Page,
  archive: Archive,
  search: Search,
  '404': NotFound,
};

const payload = JSON.parse(document.getElementById('okcms-theme-hydration')?.textContent || '{}');
const Component = templates[payload.templateKey] ?? NotFound;
const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

hydrateRoot(
  root,
  <HelmetProvider>
    <BrowserRouter>
      <Routes>
        <Route element={<App {...payload.data} />}>
          <Route path="*" element={<Component {...payload.data} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </HelmetProvider>
);
```

`src/entry-client.tsx` é um alias fino (`import './main';`) mantido para compatibilidade.

---

## 4.1. React Router (`react-router-dom`) e React Helmet (`react-helmet-async`)

Todo tema React usa **React Router** para navegação e **React Helmet Async** para SEO.

### Dependências

O `package.json` do tema precisa declarar as duas bibliotecas:

```json
{
  "dependencies": {
    "react-router-dom": "^7.18.8",
    "react-helmet-async": "^3.2.0"
  }
}
```

O scaffold gerado por `create-okcms` e por `okcms theme:create` já inclui essas dependências. Se você criou o tema manualmente, instale-as:

```bash
cd themes/meu-tema
bun add react-router-dom react-helmet-async
```

### Regras de uso

1. **Nunca** use `<a href="/...">` para navegação interna. Use `<Link to="/...">` do `react-router-dom`.
2. O roteador fica nas entradas, não no `App.tsx`:
   - `entry-server.tsx` usa `<StaticRouter location={...}>` para o SSR.
   - `main.tsx` usa `<BrowserRouter>` para a hidratação no cliente.
3. O `App.tsx` renderiza apenas o layout e a navegação com `<Outlet />`; ele não cria outro `Router`.
4. Rotas externas, downloads de API e links para o Admin (`/admin`) podem continuar com `<a>`.
5. O `<HelmetProvider>` envolve a árvore nas duas entradas. Assim o Helmet coleta as tags no servidor e injeta no `<head>`.
6. Use o componente `<Helmet>` no `App.tsx` (ou em qualquer página) para `title`, `meta description`, `canonical` e `robots`:

```tsx
import { Helmet } from 'react-helmet-async';

export default function App({ seo, site, ...rest }: ThemePageData) {
  return (
    <>
      <Helmet>
        <title>{seo.title} | {site.title}</title>
        <meta name="description" content={seo.description} />
        <link rel="canonical" href={seo.canonicalUrl} />
        <meta name="robots" content={seo.robots} />
      </Helmet>
      {/* layout + <Outlet /> */}
    </>
  );
}
```

7. Não importe `react-helmet` (pacote antigo). Use sempre `react-helmet-async`.
8. As rotas internas do tema são resolvidas pelo `react-router-dom`. Declare-as em `src/routes.tsx` (usado por `entry-server.tsx` e `main.tsx`). Rotas canônicas usadas pelos temas: `/` (home), `/blog` e `/blog/:slug` (archive/single de posts), `/shop` e `/shop/:slug` (archive/single de produtos), `/search`, `/category/:slug` (termos de taxonomia) e `*` como fallback ao `templateKey` do CMS (páginas e tipos de conteúdo personalizados).
9. O CMS resolve os dados da URL atual para rotas como `/blog/minha-nota`, `/post/minha-nota`, `/shop/meu-produto`, `/product/meu-produto`, `/category/tech` e `/post/category/tech`; o React Router faz o matching da rota e renderiza o componente correspondente.

### Exemplo mínimo de navegação

```tsx
import { Link, useLocation } from 'react-router-dom';

export function Header({ menus }: { menus: ThemePageData['menus'] }) {
  const { pathname } = useLocation();
  return (
    <nav>
      {menus.map((item) => (
        <Link
          key={item.id}
          to={item.url || '/'}
          aria-current={pathname === item.url ? 'page' : undefined}
        >
          {item.name}
        </Link>
      ))}
    </nav>
  );
}
```

---

## 5. App.tsx — Componente Raiz

`App.tsx` é **body-only**: nunca use `<html>`, `<head>` ou `<body>` no JSX. O documento é montado em `entry-server.tsx`.

```tsx
// src/App.tsx
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import { Helmet } from 'react-helmet-async';
import { Outlet } from 'react-router-dom';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ThemeProvider } from './lib/ThemeProvider';
import { LocaleProvider } from './lib/LocaleProvider';

export default function App({ locale, isRTL, site, menus, user, translations, seo }: ThemePageData) {
  return (
    <LocaleProvider locale={locale} translations={translations} isRTL={isRTL}>
      <ThemeProvider settings={site.themeConfig}>
        <Helmet>
          <title>{seo.title} | {site.title}</title>
          <meta name="description" content={seo.description} />
          <link rel="canonical" href={seo.canonicalUrl} />
          <meta name="robots" content={seo.robots} />
        </Helmet>
        <div className="min-h-screen flex flex-col">
          <Header menus={menus} user={user} />
          <div className="flex-1">
            <Outlet />
          </div>
          <Footer site={site} />
        </div>
      </ThemeProvider>
    </LocaleProvider>
  );
}
```

---

## 6. Templates — Páginas do Tema

### 6.1 Home.tsx
```tsx
// src/components/Home.tsx
import { Hero } from './Hero';
import { PostsGrid } from './PostsGrid';
import { Sidebar } from './Sidebar';

export function Home({ page, site, locale, isRTL }: ThemePageData) {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex gap-8">
        <div className="flex-1">
          <Hero data={page?.hero} />
          <PostsGrid posts={page?.posts} />
        </div>
      </div>
    </div>
  );
}
```

### 6.2 Post.tsx (Single)
```tsx
// src/components/Post.tsx
import { Article } from './Article';
import { Comments } from './Comments';

export function Post({ page, locale, isRTL }: ThemePageData) {
  if (!page) return <NotFound />;
  
  return (
    <article className="container mx-auto px-4 py-8 max-w-3xl">
      <Article page={page} locale={locale} isRTL={isRTL} />
      <Comments contentId={page.id} locale={locale} isRTL={isRTL} />
    </article>
  );
}
```

### 6.3 Archive.tsx
```tsx
// src/components/Archive.tsx
import { PostsGrid } from './PostsGrid';
import { Sidebar } from './Sidebar';

export function Archive({ page, site, locale, isRTL }: ThemePageData) {
  return (
    <div className="container mx-auto px-4 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">{page?.title}</h1>
        <p className="text-muted-foreground">{page?.description}</p>
      </header>
      <div className="flex gap-8">
        <div className="flex-1">
          <PostsGrid posts={page?.posts} />
        </div>
      </div>
    </div>
  );
}
```

---

## 7. theme.css — Estilos Globais (Tailwind)

```css
/* src/theme.css */
@import "tailwindcss";
@config "../tailwind.config.js";

@layer base {
  :root {
    --color-primary: 37 99 235;
    --color-primary-hover: 29 78 216;
    --color-bg: 255 255 255;
    --color-text: 15 23 42;
    --color-muted: 148 163 184;
    --radius: 0.5rem;
  }

  [data-theme="dark"] {
    --color-bg: 15 23 42;
    --color-text: 248 250 252;
    --color-muted: 100 116 139;
  }

  html {
    font-family: 'Inter', system-ui, sans-serif;
    scroll-behavior: smooth;
  }

  body {
    @apply bg-[rgb(var(--color-bg))] text-[rgb(var(--color-text))] antialiased;
  }

  /* RTL Support */
  [dir="rtl"] {
    direction: rtl;
  }

  /* Logical Properties para RTL/LTR */
  .container {
    @apply mx-auto max-w-7xl px-4 sm:px-6 lg:px-8;
  }
}

@layer components {
  .btn {
    @apply inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2;
  }
  .btn-primary {
    @apply bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500;
  }
  .input {
    @apply w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent;
  }
}
```

---

## 8. Componentes Shadcn UI + Tailwind

### Exemplo: Button
```tsx
// src/components/ui/Button.tsx
import { Button as ShadcnButton, ButtonProps } from '@/components/ui/button';

export function Button({ className, ...props }: ButtonProps) {
  return <ShadcnButton className={cn('btn', className)} {...props} />;
}
```

### Usando Shadcn UI
```bash
# Instalar Shadcn UI no tema
cd themes/meu-tema
npx shadcn-ui@latest init
npx shadcn-ui@latest add button card dialog dropdown-menu form input label select separator sheet sidebar table tabs toast tooltip
```

---

## 9. Hooks Customizados

```tsx
// src/hooks/usePageData.ts
import { useContext } from 'react';
import { PageDataContext } from '../lib/PageDataContext';

export function usePageData() {
  return useContext(PageDataContext);
}

// src/hooks/useTranslations.ts
export function useTranslations() {
  const { translations } = usePageData();
  return (key: string, params?: Record<string, string>) => {
    const keys = key.split('.');
    let value: any = translations;
    for (const k of keys) value = value?.[k];
    if (!value) return key;
    if (params) {
      return Object.entries(params).reduce((str, [k, v]) => str.replace(`{${k}}`, v), value);
    }
    return value;
  };
}
```

### Custom Field Renderers (Plugin Field Types)

`page.fields` is keyed by field group key and then by field name:
`page.fields[groupKey][fieldName]`. Group, repeater, flexible_content, choices
and subfields arrive resolved from the normalized tables (SSR).

For custom field types registered by plugins, register a client-side renderer by
type using the Theme SDK registry:

```tsx
import { registerFieldRenderer, getFieldRenderer } from '@oktis-works/okcms/theme-sdk';

// Register once on the client
registerFieldRenderer('meu-plugin:meu-campo', ({ value, label }) => (
  <div>{label}: {String(value ?? '')}</div>
));

// Resolve in a component when rendering an unknown field type
const Renderer = getFieldRenderer(fieldType);
return Renderer ? <Renderer fieldType={fieldType} fieldName={name} label={label} value={value} config={{}} /> : null;
```

### Media Field Types (`image`, `gallery`, `file`)

The `image`, `gallery` and `file` field types integrate 100% with the CMS media system
(`media` table + `/api/v1/media` endpoint). In the Admin, they open the media library
modal so editors can pick existing media or upload new files.

| Field type | Value delivered in `page.fields` | Admin UI |
|------------|----------------------------------|----------|
| `image` | `{ id, url, altText }` (object) or raw URL string when `returnFormat: "url"` | Single-image media picker with preview + remove |
| `gallery` | Array of `{ id, url, altText }` objects | Multi-image media picker with thumbnails + remove per item |
| `file` | Array of `{ id, url, originalFilename, mimeType }` objects | Multi-file media picker with file names + remove per item |

The server resolves media by ID from the `media` table. Raw URLs pass through unchanged.
Invalid media IDs are silently ignored (no page break).

```tsx
// Example: rendering a product gallery from field group theme_ecommerce_product
const group = page.fields.theme_ecommerce_product as { gallery?: Array<{ url: string; altText: string | null }> };
const images = group?.gallery ?? [];

{images.map((img) => (
  <img key={img.url} src={img.url} alt={img.altText ?? ''} />
))}
```

Plugins can register additional media-aware field types via the field type extensions API
(`POST /api/v1/field-groups/types`) with `adminComponentPath` pointing to a client component
that uses the shared `MediaPicker` from `@/components/media`.

---

## 10. Build e Deploy

### Desenvolvimento (`okcms dev` — comando único)
```bash
# Um único comando sobe API + Admin + Tema (SSR) com HMR
okcms dev
# API:  http://localhost:3000
# Admin: http://localhost:3001
# Tema: http://localhost:3002 (SSR + HMR em .tsx, .css, .json)
```

### Produção (`okcms build` + `okcms start`)
```bash
# Build único (Admin + Tema)
okcms build

# Ou build só do tema
okcms theme:build
# Gera: dist/themes/meu-tema/
#   ├── server/entry.js      # SSR bundle
#   ├── client/entry.js      # Client bundle
#   ├── theme-build.json     # Metadados (buildId, hash, etc.)
#   └── assets/              # CSS/JS com hash imutável
```

### Deploy
```bash
# O tema é servido automaticamente pelo Hono em produção
okcms start
# Acessa: https://meusite.com (SSR do tema)
#         https://meusite.com/admin (Admin SPA)
```

---

## 11. Configuração do Tema (Settings)

### theme.json — Settings Schema
```json
{
  "settings": [
    {
      "name": "primaryColor",
      "type": "color",
      "label": "Cor Primária",
      "default": "#2563eb"
    },
    {
      "name": "fontFamily",
      "type": "select",
      "label": "Fonte",
      "options": {
        "inter": "Inter",
        "roboto": "Roboto",
        "system": "Sistema"
      },
      "default": "inter"
    },
    {
      "name": "showSidebar",
      "type": "boolean",
      "label": "Mostrar Sidebar",
      "default": true
    },
    {
      "name": "postsPerPage",
      "type": "number",
      "label": "Posts por Página",
      "default": 10,
      "min": 1,
      "max": 50
    }
  ]
}
```

### Uso no Tema
```tsx
// src/lib/ThemeProvider.tsx
import { createContext, useContext, useMemo } from 'react';

interface ThemeSettings {
  primaryColor: string;
  fontFamily: string;
  showSidebar: boolean;
  postsPerPage: number;
}

const ThemeContext = createContext<ThemeSettings | null>(null);

export function ThemeProvider({ settings, children }: { settings: ThemeSettings; children: React.ReactNode }) {
  const value = useMemo(() => settings, [settings]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeSettings() {
  return useContext(ThemeContext);
}

// Uso no componente
export function Header() {
  const { primaryColor, showSidebar } = useThemeSettings();
  return <header style={{ '--color-primary': primaryColor }}>...</header>;
}
```

---

## 12. Traduções do Tema

O catálogo de UI vive no banco (`locale_strings`). Cada tema tem um namespace
`theme.<slug>` declarado no manifesto:

```json
// theme.json
{
  "slug": "meu-tema",
  "i18nNamespace": "theme.meu-tema"
}
```

### Estrutura dos arquivos de seed
```
locales/
├── pt-BR.json
├── en.json
├── es-ES.json
├── ar-SA.json
└── ...
```

### en.json (seed)
```json
{
  "theme.meu-tema.theme": {
    "readMore": "Read more",
    "publishedOn": "Published on {date}",
    "byAuthor": "By {author}",
    "relatedPosts": "Related posts",
    "noPosts": "No posts found",
    "search": "Search",
    "categories": "Categories",
    "tags": "Tags",
    "items": "{count, plural, one {# item} other {# items}}"
  }
}
```

As chaves devem incluir o prefixo completo do namespace (`theme.<slug>.*`) e os
valores usam ICU MessageFormat. Chaves literais `{` e `}` devem ser escapadas com
aspas simples (`'{'` ... `'}'`).

### Uso
```tsx
import { useTranslations } from '../lib/LocaleProvider';

export function PostMeta({ date, author }) {
  const t = useTranslations();
  return (
    <div className="text-sm text-muted-foreground">
      <time>{t('theme.meu-tema.theme.publishedOn', { date })}</time>
      <span>{t('theme.meu-tema.theme.byAuthor', { author })}</span>
    </div>
  );
}
```

`useTranslations()` vem do `LocaleProvider` do tema, que usa
`createTranslator(translations, locale, defaultNamespace)` do
`@oktis-works/okcms/theme-sdk` (ICU via `intl-messageformat`). Passe
`defaultNamespace="theme.meu-tema"` ao `LocaleProvider` para usar chaves curtas
como `t('theme.search')`.

### Ciclo de vida
- Ao ativar o tema, `themes/<slug>/locales/*.json` é importado para o banco.
- O catálogo é resolvido com a cadeia de fallback configurada (`pt-BR → pt → en`
  por padrão) e chaves sem tradução retornam a própria chave.
- Desativar o tema marca as strings do namespace como obsoletas; reativar
  reativa os arquivos de seed.
- SSR injeta o catálogo mesclado (core + tema ativo + plugins ativos) em
  `PageData.translations` e no payload de hidratação.

> Guia completo, CLI e fluxo com Weblate: `docs/i18n-for-theme-plugin-devs.md`.

---

## 12.5. Autenticação de Cliente no Tema

Um plugin de autenticação de cliente (ex.: `customer-auth`) pode registrar rotas públicas (`/customer/login`, `/customer/register`, `/customer/refresh`, `/customer/logout`, `/customer/forgot-password`, `/customer/reset-password`) via `registerPublicRoute` no plugin SDK. O cliente autenticado fica disponível no `PageData` como `customer`:

```tsx
// No tema (qualquer template)
export function Post({ page, customer, locale, isRTL }: ThemePageData) {
  if (!customer) {
    return (
      <article className="container mx-auto px-4 py-8">
        <h1>{page.title}</h1>
        <p>Faça login para acessar este conteúdo</p>
        <a href="/customer/login">Entrar</a>
      </article>
    );
  }

  return (
    <article className="container mx-auto px-4 py-8">
      <h1>{page.title}</h1>
      <p>Bem-vindo, {customer.name}</p>
      <p>Seu email: {customer.email}</p>
      {/* Renderize page.fields via Field Groups */}
    </article>
  );
}
```

### Tipo `CustomerUser`

```typescript
interface CustomerUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}
```

O `customer` vem preenchido automaticamente pelo `customerAuthMiddleware` quando há um token de sessão válido do tipo `customer` nos cookies. Caso contrário, é `null`.

Exemplo de uso condicional no tema:

```tsx
export function Header({ menus, user, customer }: ThemePageData) {
  return (
    <header>
      {customer ? (
        <div>
          <span>Olá, {customer.name}</span>
          <a href="/customer/logout">Sair</a>
        </div>
      ) : (
        <div>
          <a href="/customer/login">Entrar</a>
          <a href="/customer/register">Criar conta</a>
        </div>
      )}
    </header>
  );
}
```

---

## 14. Boas Práticas

### Performance
- Use `React.lazy` + `Suspense` para code-splitting de templates
- `React.memo` em componentes puros
- `useMemo`/`useCallback` para callbacks e valores derivados

### SEO
- Sempre preencha `seo.title`, `seo.description`, `seo.ogImage`
- Use `<meta>` tags dinâmicas no `App.tsx`
- Sitemap.xml e robots.txt gerados automaticamente pelo CMS

### Acessibilidade
- Semantic HTML (`<main>`, `<article>`, `<nav>`, `<aside>`)
- `alt` em todas as imagens
- Focus visible em elementos interativos
- Contraste WCAG AA mínimo

### RTL
- Use propriedades lógicas CSS (`margin-inline-start`, `padding-inline-end`)
- Teste com `dir="rtl"` no `<html>`
- Ícones direcionais invertidos: `<ChevronRight className={isRTL ? 'scale-x-[-1]' : ''} />`

---

## 15. Debug e Troubleshooting

### Logs no Dev
```bash
# Logs do Vite SSR
DEBUG=vite:* okcms dev

# Logs do Hono
DEBUG=hono:* okcms dev
```

### Erros Comuns
| Erro | Causa | Solução |
|------|-------|---------|
| `Theme hydration payload not found` | `<script id="okcms-theme-hydration">` não injetado | Verifique se Hono está chamando `renderTheme()` |
| `Entry point not found` | `entry-server.tsx` não encontrado | Verifique `theme.json` → `render.entry` |
| `Hydration mismatch` | HTML do servidor ≠ client | Verifique dados assíncronos no `PageData` |
| `CSS not loading` | CSS fonte servido sem compilar ou proxy dev ausente | Em dev o servidor principal faz proxy de `/themes/*` para o Vite; em produção rode `okcms theme:build` e sirva `dist/themes/<tema>/theme.css` |

---

## 16. Checklist de Entrega

- [ ] `theme.json` válido com todos os campos obrigatórios
- [ ] `entry-server.tsx` exporta HTML string com `HelmetProvider` + `StaticRouter`
- [ ] `main.tsx` hidrata com `BrowserRouter` + `HelmetProvider`
- [ ] `App.tsx` é body-only (sem `<html>`, `<head>` ou `<body>`)
- [ ] `react-router-dom` e `react-helmet-async` nas dependências do tema
- [ ] Todos os 6 templates: `home`, `single`, `page`, `archive`, `404`, `search`
- [ ] `theme.css` com Tailwind + variáveis CSS
- [ ] `locales/` com pelo menos `pt-BR.json` e `en.json`
- [ ] `theme.json` → `settings` funcional no Admin
- [ ] Build `okcms theme:build` sem erros
- [ ] `okcms dev` → HMR funcionando
- [ ] `okcms build` → `dist/themes/{theme}/` gerado
- [ ] `okcms start` → SSR funcionando em produção
- [ ] RTL testado (ar-SA, he-IL, fa-IR)
- [ ] Acessibilidade (axe-core, navegação teclado)
- [ ] SEO meta tags dinâmicas
- [ ] Documentação do tema (README próprio)

---

## 17. Referências

- [Vite SSR Guide](https://vitejs.dev/guide/ssr.html)
- [React 18 Hydration](https://react.dev/reference/react-dom/client/hydrateRoot)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Shadcn UI](https://ui.shadcn.com/)
- [Hono Docs](https://hono.dev/)
- [CMS Theme SDK](https://github.com/oktis-works/cms/tree/main/packages/cms/src/theme-sdk)