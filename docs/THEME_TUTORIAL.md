# Theme Development Tutorial

This tutorial creates a server-rendered theme with a hydrated client and a custom block.

## 1. Scaffold a theme

```bash
bunx create-okcms theme my-theme
cd my-theme
bun install
```

The scaffold contains `src/entry-server.tsx`, `src/entry-client.tsx`, templates, styles, and a theme manifest.

## 2. Render the page

The server entry exports `render(pageData, templateKey)`. Use `pageData.page`, `pageData.menus`, `pageData.blocks`, `pageData.translations`, and `pageData.seo` as the input contract. Preview and draft requests set `isPreview` and `isDraft`; keep draft content out of search engines.

## 3. Hydrate the client

The client entry reads the serialized page data and hydrates the same root rendered by the server. Keep the server and client component trees compatible to avoid hydration errors.

## 4. Register blocks

Register theme blocks with the theme SDK and provide a deterministic name. The development watcher rebuilds the theme when source files change and invalidates the cached renderer, so block changes are visible without restarting the CMS.

## 5. Validate the theme

```bash
bun run theme:build my-theme
bun run theme:dev my-theme
bun run build
```

Check the home page, a content page, a missing page, a preview token, locale-prefixed URLs, and browser hydration before publishing.

## Runtime checklist

- Escape user content through React or the template renderer.
- Keep image `alt` text and semantic headings present.
- Use translation keys for visible copy.
- Do not expose preview tokens in analytics or logs.
- Document required theme settings and supported block names.
