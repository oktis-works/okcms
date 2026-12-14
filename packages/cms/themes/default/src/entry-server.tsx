import { renderToString } from 'react-dom/server';
import type { ComponentType } from 'react';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import App from './App';
import { Home } from './components/Home';
import { Post } from './components/Post';
import { Page } from './components/Page';
import { Archive } from './components/Archive';
import { Search } from './components/Search';
import { NotFound } from './components/NotFound';

// Register core blocks for SSR
import './blocks/core-blocks';

const templates: Record<string, ComponentType<any>> = {
  home: Home,
  single: Post,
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

/**
 * Server entry contract (apiVersion 2):
 * `render(pageData, templateKey)` returns a complete HTML document.
 */
export function render(data: ThemePageData, templateKey: string): string {
  const Component = templates[templateKey] ?? NotFound;

  const body = renderToString(
    <App {...data}>
      <Component {...data} />
    </App>
  );

  const { seo, site, locale, isRTL } = data;

  const hydrationPayload = JSON.stringify({ templateKey, data }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(locale)}" dir="${isRTL ? 'rtl' : 'ltr'}">
<head>
  <meta charSet="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(seo.title)} | ${escapeHtml(site.title)}</title>
  <meta name="description" content="${escapeHtml(seo.description)}" />
  <meta property="og:title" content="${escapeHtml(seo.ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(seo.ogDescription)}" />
  <meta property="og:type" content="${escapeHtml(seo.ogType)}" />
  ${seo.ogImage ? `<meta property="og:image" content="${escapeHtml(seo.ogImage)}" />` : ''}
  <meta name="twitter:card" content="${escapeHtml(seo.twitterCard)}" />
  <meta name="twitter:title" content="${escapeHtml(seo.twitterTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(seo.twitterDescription)}" />
  ${seo.twitterImage ? `<meta name="twitter:image" content="${escapeHtml(seo.twitterImage)}" />` : ''}
  <link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />
  <meta name="robots" content="${escapeHtml(seo.robots)}" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="stylesheet" href="/themes/${escapeHtml(site.theme)}/theme.css" />
  ${seo.jsonLd ? `<script type="application/ld+json">${JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
  <div id="root">${body}</div>
  <script id="okcms-theme-hydration" type="application/json">${hydrationPayload}</script>
  <script type="module" src="/themes/${escapeHtml(site.theme)}/client/entry.js"></script>
</body>
</html>`;
}
