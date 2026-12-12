import type { ReactNode } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ThemeProvider } from './lib/ThemeProvider';
import { LocaleProvider } from './lib/LocaleProvider';
import './theme.css';

interface ThemePageData {
  locale: string;
  isRTL: boolean;
  site: {
    title: string;
    tagline: string;
    url: string;
    themeConfig: Record<string, unknown>;
  };
  page: any;
  menus: any[];
  blocks: any[];
  user: any | null;
  translations: Record<string, string>;
  seo: any;
}

export default function App({
  locale,
  isRTL,
  site,
  menus,
  user,
  translations,
  children,
}: ThemePageData & { children?: ReactNode }) {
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
