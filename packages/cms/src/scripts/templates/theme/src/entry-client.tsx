import { hydrateRoot } from 'react-dom/client';
import { readThemeHydrationPayload } from '@oktis-works/okcms/theme-sdk';
import Home from './components/Home';
import { Post } from './components/Post';
import { Page } from './components/Page';
import { Archive } from './components/Archive';
import { Search } from './components/Search';
import { NotFound } from './components/NotFound';
import type { ComponentType } from 'react';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';

const templates: Record<string, ComponentType<ThemePageData>> = {
  home: Home,
  single: Post,
  page: Page,
  archive: Archive,
  search: Search,
  '404': NotFound,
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

hydrateRoot(root, <Component {...data} />);
