import type { ComponentType } from 'react';
import { Routes, Route } from 'react-router-dom';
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

/**
 * Canonical theme routes. React Router owns URL matching in both the server
 * and client entries; the CMS only resolves the data for the current URL and
 * passes a `templateKey` used as fallback for custom content types.
 */
export function ThemeRoutes({ data, templateKey }: { data: ThemePageData; templateKey: string }) {
  const Component = templates[templateKey] ?? NotFound;
  const pageProps = data as any;

  return (
    <Routes>
      <Route element={<App {...pageProps} />}>
        <Route index element={<Home {...pageProps} />} />
        <Route path="shop" element={<Archive {...pageProps} />} />
        <Route path="shop/:slug" element={<Product {...pageProps} />} />
        <Route path="product" element={<Archive {...pageProps} />} />
        <Route path="product/:slug" element={<Product {...pageProps} />} />
        <Route path="category/:slug" element={<Archive {...pageProps} />} />
        <Route path="shop/category/:slug" element={<Archive {...pageProps} />} />
        {/* Dynamic taxonomy term archive: /:taxonomySlug/:termSlug.
           Must come after specific content-type routes so they take priority. */}
        <Route path=":taxonomySlug/:termSlug" element={<Archive {...pageProps} />} />
        <Route path="search" element={<Search {...pageProps} />} />
        <Route path="*" element={<Component {...pageProps} />} />
      </Route>
    </Routes>
  );
}
