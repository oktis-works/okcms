import { hydrateRoot } from 'react-dom/client';
import type { ComponentType } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import App from './App';
import { Home } from './components/Home';
import { Product } from './components/Product';
import { Page } from './components/Page';
import { Archive } from './components/Archive';
import { Search } from './components/Search';
import { NotFound } from './components/NotFound';
import './theme.css';

const templates: Record<string, ComponentType<any>> = {
  home: Home,
  single: Product,
  page: Page,
  archive: Archive,
  search: Search,
  '404': NotFound,
};

function readThemeHydrationPayload(): { templateKey: string; data: ThemePageData } | null {
  const script = document.getElementById('okcms-theme-hydration');
  if (!script) return null;
  try {
    return JSON.parse(script.textContent || '{}');
  } catch {
    return null;
  }
}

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

hydrateRoot(
  root,
  <HelmetProvider>
    <BrowserRouter>
      <Routes>
        <Route element={<App {...data} />}>
          <Route path="*" element={<Component {...data} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </HelmetProvider>
);
