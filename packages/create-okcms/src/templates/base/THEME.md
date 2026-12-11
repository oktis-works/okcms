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
│   │   ├── Search.tsx
│   │   ├── NotFound.tsx
│   │   └── BlockRenderer.tsx # Renderiza blocos por tipo
│   │   └── BlocksArea.tsx    # Itera e renderiza blocos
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
    "cms": "^1.0.0"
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
  translations: TranslationMap;
  seo: SeoData;
}

export default function App({ locale, isRTL, site, page, menus, blocks, user, translations, seo }: ThemePageData) {
  return (
    <LocaleProvider locale={locale} translations={translations}>
      <ThemeProvider isRTL={isRTL} settings={site.themeConfig}>
        <div id="root" className="min-h-screen flex flex-col">
          <Header menus={menus} user={user} />
          <main className="flex-1">{children}</main>
          <Footer site={site} />
        </div>
      </ThemeProvider>
    </LocaleProvider>
  );
}
```

---

## 6. Templates — Páginas do Tema

Os 6 templates recebem a prop `blocks` e renderizam blocos via `<BlocksArea blocks={blocks} />`:

- **Home.tsx** — Hero, posts recentes e blocos
- **Post.tsx** (single) — Artigo, comentários e blocos
- **Page.tsx** — Página estática e blocos
- **Archive.tsx** — Lista de posts com paginação e blocos
- **Search.tsx** — Resultados da busca e blocos
- **NotFound.tsx** (404) — Página de erro e blocos

Exemplo (`Home.tsx`):
```tsx
import { BlocksArea } from './BlocksArea';

export function Home({ page, blocks, site, locale, isRTL }: ThemePageData) {
  return (
    <div className="flex flex-col">
      {/* Hero, features, posts... */}
      <BlocksArea blocks={blocks} />
    </div>
  );
}
```

---

## 7. Blocks — Componentes Reutilizáveis

### src/components/BlockRenderer.tsx

```tsx
import { cn } from '../lib/utils';

interface BlockRendererProps {
  block: { id: string; name: string; type: string; content: Record<string, unknown> };
}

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
      return (
        <div className="p-4 rounded-lg border bg-muted/30">
          <h3 className="font-medium">{block.name}</h3>
          <p className="text-sm text-muted-foreground">{block.type}</p>
          <pre className="mt-2 text-xs overflow-auto">{JSON.stringify(block.content, null, 2)}</pre>
        </div>
      );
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

### Adicionando um novo tipo de bloco

1. Crie o componente do bloco (ex.: `MyBlock.tsx`) em `src/components/`
2. Adicione o tipo no `switch` de `BlockRenderer.tsx`
3. Crie blocos no Admin via `BlocksEditor` — eles serão salvos no banco e renderizados automaticamente nos templates

---

## 8. theme.css — Estilos Globais (Tailwind)

```css
/* src/theme.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --color-primary: 37 99 235;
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

  [dir="rtl"] {
    direction: rtl;
  }
}
```

---

## 9. Build e Deploy

### Desenvolvimento
```bash
# Um único comando sobe API + Admin + Tema com HMR
okcms dev
```

### Produção
```bash
# Build do tema
okcms theme:build
# Gera: dist/themes/meu-tema/

# Build completo (admin + tema)
okcms build

# Iniciar servidor
okcms start
```

---

## 10. Configuração do Tema (Settings)

Defina em `theme.json` → `settings`. Os valores ficam disponíveis em `site.themeConfig` no `ThemePageData`.

---

## 11. Traduções do Tema

```
locales/
├── pt-BR.json
├── en.json
└── ...
```

---

## 12. Checklist de Entrega

- [ ] `theme.json` válido com todos os campos obrigatórios
- [ ] `entry-server.tsx` exporta função `render`
- [ ] `entry-client.tsx` hidrata corretamente
- [ ] Todos os 6 templates: `home`, `single`, `page`, `archive`, `404`, `search`
- [ ] `theme.css` com Tailwind + variáveis CSS
- [ ] `locales/` com pelo menos `pt-BR.json` e `en.json`
- [ ] Blocos renderizados em todos os templates via `BlocksArea`
- [ ] Build `okcms theme:build` sem erros
- [ ] `okcms dev` → HMR funcionando
- [ ] RTL testado (ar-SA, he-IL, fa-IR)
- [ ] Acessibilidade (navegação teclado, contraste WCAG AA)

---

## 13. Referências

- [Vite SSR Guide](https://vitejs.dev/guide/ssr.html)
- [React 18 Hydration](https://react.dev/reference/react-dom/client/hydrateRoot)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Shadcn UI](https://ui.shadcn.com/)
- [Hono Docs](https://hono.dev/)
- [CMS Theme SDK](https://github.com/oktis-works/cms/tree/main/packages/cms/src/theme-sdk)
