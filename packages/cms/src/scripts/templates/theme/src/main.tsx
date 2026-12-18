import { hydrateRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter } from 'react-router-dom';
import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import { ThemeRoutes } from './routes';
import './theme.css';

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

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element not found');
}

hydrateRoot(
  root,
  <HelmetProvider>
    <BrowserRouter>
      <ThemeRoutes data={payload.data} templateKey={payload.templateKey} />
    </BrowserRouter>
  </HelmetProvider>
);
