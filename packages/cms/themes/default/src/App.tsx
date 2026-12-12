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
  page: {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    body: Record<string, unknown>;
    status: string;
    seo: Record<string, unknown>;
    featuredImage: { url: string; altText: string | null } | null;
    contentType: { slug: string; name: string };
    author: { name: string | null };
    publishedAt: string | null;
    terms: Array<{ name: string; slug: string; taxonomy: { slug: string } }>;
  } | null;
  menus: Array<{
    id: string;
    name: string;
    slug: string;
    location: string | null;
    items: Array<{
      id: string;
      label: string;
      url: string | null;
      itemType: string;
      children: Array<{
        id: string;
        label: string;
        url: string | null;
        itemType: string;
        children: any[];
      }>;
      content: { id: string; title: string; slug: string } | null;
    }>;
  }>;
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
  user: {
    id: string;
    email: string;
    name: string | null;
    avatarUrl: string | null;
    roles: string[];
  } | null;
  translations: Record<string, string>;
  seo: {
    title: string;
    description: string;
    ogTitle: string;
    ogDescription: string;
    ogImage: string | null;
    ogType: string;
    twitterCard: string;
    twitterTitle: string;
    twitterDescription: string;
    twitterImage: string | null;
    canonicalUrl: string;
    robots: string;
    jsonLd: Record<string, unknown> | null;
  };
}

/**
 * Body-only app shell. The document wrapper (html/head/script) lives in
 * `entry-server.tsx`, so the same tree can be hydrated into `#root`.
 */
export default function App({
  locale,
  isRTL,
  site,
  page,
  menus,
  blocks,
  user,
  translations,
  seo,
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
