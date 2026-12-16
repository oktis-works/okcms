# THEME.md — Guia Completo de Desenvolvimento de Temas

> **Stack:** React 18 + Vite + Shadcn UI + Tailwind CSS + TypeScript
> **SSR:** Dual-mode (Dev/Prod) com Hono + Vite
> **Build:** `vite build` → `dist/themes/{theme}/` (server + client)

---

## 1. Estrutura de Pastas do Tema

```
themes/meu-tema/
├── package.json              # Dependências do tema (opcional)
├── theme.json                # Manifesto obrigatório
├── vite.config.ts            # Config Vite (SSR + client)
├── tsconfig.json             # TypeScript config
├── src/
│   ├── entry-server.tsx      # SSR entry point (obrigatório)
│   ├── entry-client.tsx      # Hydration entry point (obrigatório)
│   ├── App.tsx               # Componente raiz do tema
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

---

## 3. entry-server.tsx — SSR Entry Point

```tsx
// src/entry-server.tsx
import { renderToString } from 'react-dom/server';
import Home from './components/Home';
import Post from './components/Post';
import Page from './components/Page';
import Archive from './components/Archive';
import Search from './components/Search';
import NotFound from './components/NotFound';
import type { ComponentType } from 'react';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';

// Mapeamento de templates → componentes
const templates: Record<string, ComponentType<ThemePageData>> = {
  home: Home,
  single: Post,
  page: Page,
  archive: Archive,
  search: Search,
  404: NotFound,
};

// Chamado pelo Hono no servidor — sem acesso a `document`
export function render(data: ThemePageData, templateKey: string): string {
  const Component = templates[templateKey] ?? NotFound;
  return renderToString(<Component {...data} />);
}
```

**Pontos-chave:**
- O Hono lê o payload de hidratação e chama `render(data, templateKey)`
- `renderToString` gera HTML estático (SSR puro — nada de `document` neste arquivo)
- O Hono injeta o HTML retornado no response final

---

## 4. entry-client.tsx — Hidratação Client-Side

```tsx
// src/entry-client.tsx
import { hydrateRoot } from 'react-dom/client';
import { readThemeHydrationPayload } from '@oktis-works/okcms/theme-sdk';
import Home from './components/Home';
import Post from './components/Post';
import Page from './components/Page';
import Archive from './components/Archive';
import Search from './components/Search';
import NotFound from './components/NotFound';
import type { ComponentType } from 'react';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';

const templates: Record<string, ComponentType<ThemePageData>> = {
  home: Home,
  single: Post,
  page: Page,
  archive: Archive,
  search: Search,
  404: NotFound,
};

const payload = readThemeHydrationPayload();
if (!payload) {
  throw new Error('Theme hydration payload not found');
}

const { templateKey, data } = payload;
const Component = templates[templateKey] ?? NotFound;

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element not found');
}

// Hidrata o HTML já renderizado pelo servidor
hydrateRoot(root, <Component {...data} />);
```

---

## 5. App.tsx — Componente Raiz

```tsx
// src/App.tsx
import { Outlet } from 'react-router-dom';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ThemeProvider } from './lib/ThemeProvider';
import { LocaleProvider } from './lib/LocaleProvider';
import './theme.css';

interface ThemePageData {
  locale: string;
  isRTL: boolean;
  site: SiteSettings;
  page: ContentPage | null;
  menus: Menu[];
  blocks: Block[];
  user: User | null;
  customer: CustomerUser | null;
  translations: TranslationMap;
  seo: SeoData;
}

export default function App({ locale, isRTL, site, page, menus, blocks, user, customer, translations, seo }: ThemePageData) {
  return (
    <LocaleProvider locale={locale} translations={translations}>
      <ThemeProvider isRTL={isRTL} settings={site.themeConfig}>
        <html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
          <head>
            <meta charSet="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <title>{seo.title} | {site.title}</title>
            <meta name="description" content={seo.description} />
            <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          </head>
          <body className="min-h-screen flex flex-col">
            <Header menus={menus} user={user} />
            <main className="flex-1">
              <Outlet context={{ page, blocks, site, locale, isRTL }} />
            </main>
            <Footer site={site} />
          </body>
        </html>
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

export function Home({ page, blocks, site, locale, isRTL }: ThemePageData) {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex gap-8">
        <div className="flex-1">
          <Hero data={page?.hero} />
          <PostsGrid posts={page?.posts} />
        </div>
        <aside className="w-72 shrink-0">
          <Sidebar blocks={blocks} />
        </aside>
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

export function Post({ page, blocks, locale, isRTL }: ThemePageData) {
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

export function Archive({ page, blocks, site, locale, isRTL }: ThemePageData) {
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
        <aside className="w-72 shrink-0">
          <Sidebar blocks={blocks} />
        </aside>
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

### Estrutura
```
locales/
├── pt-BR.json
├── en.json
├── es-ES.json
├── ar-SA.json
└── ...
```

### pt-BR.json
```json
{
  "theme": {
    "readMore": "Leia mais",
    "publishedOn": "Publicado em {date}",
    "byAuthor": "Por {author}",
    "relatedPosts": "Posts relacionados",
    "noPosts": "Nenhum post encontrado",
    "search": "Buscar",
    "categories": "Categorias",
    "tags": "Tags"
  }
}
```

### Uso
```tsx
import { useTranslations } from '../hooks/useTranslations';

export function PostMeta({ date, author }) {
  const t = useTranslations();
  return (
    <div className="text-sm text-muted-foreground">
      <time>{t('theme.publishedOn', { date })}</time>
      <span>{t('theme.byAuthor', { author })}</span>
    </div>
  );
}
```

> **Carregamento automático:** Arquivos em `locales/{locale}.json` do tema são carregados automaticamente pelo sistema de i18n via `GET /api/v1/i18n/translations/:locale`, junto com os catálogos do core e de plugins ativados. Não é necessário registrar manualmente.
>
> **Fallback:** quando o tema não tem `locales/{locale}.json` para o idioma ativo, o sistema carrega `locales/en.json` do próprio tema. Assim o tema nunca mostra chaves cruas nos 14 idiomas do admin.

---

## 12.5. Autenticação de Cliente no Tema

Um plugin de autenticação de cliente (ex.: `customer-auth`) pode registrar rotas públicas (`/customer/login`, `/customer/register`, `/customer/refresh`, `/customer/logout`, `/customer/forgot-password`, `/customer/reset-password`) via `registerPublicRoute` no plugin SDK. O cliente autenticado fica disponível no `PageData` como `customer`:

```tsx
// No tema (qualquer template)
export function Post({ page, customer, blocks, locale, isRTL }: ThemePageData) {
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
      <BlocksArea blocks={blocks} />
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

## 13. Blocks — Componentes Reutilizáveis

### Registro de Block
Todos os 6 templates (`Home`, `Post`, `Page`, `Archive`, `Search`, `404/NotFound`) recebem a prop `blocks` e renderizam via `BlocksArea`, que delega para `BlockRenderer` com switch por tipo.

### src/components/BlockRenderer.tsx
```tsx
export function BlockRenderer({ block }: BlockRendererProps) {
  switch (block.type) {
    case 'hero':
      return <HeroBlock content={block.content as HeroContent} />;
    case 'cta':
      return <CtaBlock content={block.content as CtaContent} />;
    case 'gallery':
      return <GalleryBlock content={block.content as GalleryContent} />;
    case 'text':
      return <TextBlock content={block.content as TextContent} />;
    case 'image':
      return <ImageBlock content={block.content as ImageContent} />;
    default:
      return <div>Block: {block.name} ({block.type})</div>;
  }
}
```

### src/components/BlocksArea.tsx
```tsx
export function BlocksArea({ blocks }: BlocksAreaProps) {
  if (blocks.length === 0) return null;
  return (
    <section className="py-20 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {blocks.map((block) => (
          <div key={block.id} className="mb-12">
            <BlockRenderer block={block} />
          </div>
        ))}
      </div>
    </section>
  );
}
```

### Uso nos templates
Cada template importa e chama `<BlocksArea blocks={blocks} />` no local desejado:
- `Home.tsx` — abaixo dos posts recentes
- `Post.tsx` — abaixo do conteúdo do artigo
- `Page.tsx` — abaixo do conteúdo da página
- `Archive.tsx` — após a lista de posts
- `Search.tsx` — após os resultados da busca
- `NotFound.tsx` (404) — abaixo do conteúdo de erro

### Adicionando um novo tipo de bloco
1. Crie o componente do bloco (ex.: `MyBlock.tsx`) em `src/components/`
2. Adicione o tipo no `switch` de `BlockRenderer.tsx`
3. Crie blocos no Admin via `BlocksEditor` — eles serão salvos no banco e renderizados automaticamente nos templates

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
| `CSS not loading` | Caminho errado no `theme.json` | Verifique `stylesConfig.output` |

---

## 16. Checklist de Entrega

- [ ] `theme.json` válido com todos os campos obrigatórios
- [ ] `entry-server.tsx` exporta HTML string
- [ ] `entry-client.tsx` hidrata corretamente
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