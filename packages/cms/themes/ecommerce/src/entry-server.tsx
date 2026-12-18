import { renderToString } from 'react-dom/server';
import type { ComponentType } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { StaticRouter, Routes, Route } from 'react-router-dom';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import App from './App';
import { Home } from './components/Home';
import { Product } from './components/Product';
import { Page } from './components/Page';
import { Archive } from './components/Archive';
import { Search } from './components/Search';
import { NotFound } from './components/NotFound';

const templates: Record<string, ComponentType<any>> = {
  home: Home,
  single: Product,
  page: Page,
  archive: Archive,
  search: Search,
  '404': NotFound,
};

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveLocation(data: ThemePageData): string {
  try {
    const url = new URL(data.seo.canonicalUrl || '/', data.site.url || 'http://localhost');
    return url.pathname + url.search;
  } catch {
    return '/';
  }
}

/**
 * Server entry contract (apiVersion 2):
 * `render(pageData, templateKey)` returns a complete HTML document.
 */
export function render(data: ThemePageData, templateKey: string): string {
  const Component = templates[templateKey] ?? NotFound;
  const helmetContext: { helmet?: any } = {};
  const location = resolveLocation(data);

  const body = renderToString(
    <HelmetProvider context={helmetContext}>
      <StaticRouter location={location}>
        <Routes>
          <Route element={<App {...data} />}>
            <Route path="*" element={<Component {...data} />} />
          </Route>
        </Routes>
      </StaticRouter>
    </HelmetProvider>
  );

  const helmet = helmetContext.helmet;
  const theme = data.site.theme || 'ecommerce';
  const isDev = process.env.NODE_ENV !== 'production';
  const clientEntry = isDev
    ? `/themes/${escapeHtml(theme)}/src/main.tsx`
    : `/themes/${escapeHtml(theme)}/client/entry.js`;

  const hydrationPayload = JSON.stringify({ templateKey, data }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(data.locale)}" dir="${data.isRTL ? 'rtl' : 'ltr'}">
<head>
  <meta charSet="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${helmet?.title?.toString() ?? `<title>${escapeHtml(data.seo.title)} | ${escapeHtml(data.site.title)}</title>`}
  ${helmet?.meta?.toString() ?? ''}
  ${helmet?.link?.toString() ?? ''}
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="stylesheet" href="/themes/${escapeHtml(theme)}/theme.css" />
  ${helmet?.script?.toString() ?? ''}
</head>
<body>
  <div id="root">${body}</div>
  <script id="okcms-theme-hydration" type="application/json">${hydrationPayload}</script>
  <script type="module" src="${clientEntry}"></script>
</body>
</html>`;
}
