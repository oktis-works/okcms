import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import { Helmet } from 'react-helmet-async';
import { Outlet } from 'react-router-dom';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ThemeProvider } from './lib/ThemeProvider';
import { LocaleProvider } from './lib/LocaleProvider';

/**
 * Body-only app shell. The document wrapper (html/head/script) lives in
 * `entry-server.tsx`, so the same tree can be hydrated into `#root`.
 */
export default function App({
  locale,
  isRTL,
  site,
  menus,
  user,
  translations,
  seo,
}: ThemePageData) {
  return (
    <LocaleProvider locale={locale} translations={translations} isRTL={isRTL} defaultNamespace="theme.{{themeName}}">
      <ThemeProvider settings={site.themeConfig}>
        <Helmet>
          <title>{seo.title} | {site.title}</title>
          <meta name="description" content={seo.description} />
          <meta property="og:title" content={seo.ogTitle} />
          <meta property="og:description" content={seo.ogDescription} />
          <meta property="og:type" content={seo.ogType} />
          {seo.ogImage && <meta property="og:image" content={seo.ogImage} />}
          <meta name="twitter:card" content={seo.twitterCard} />
          <meta name="twitter:title" content={seo.twitterTitle} />
          <meta name="twitter:description" content={seo.twitterDescription} />
          {seo.twitterImage && <meta name="twitter:image" content={seo.twitterImage} />}
          <link rel="canonical" href={seo.canonicalUrl} />
          <meta name="robots" content={seo.robots} />
          {seo.jsonLd && (
            <script type="application/ld+json">
              {JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c')}
            </script>
          )}
        </Helmet>
        <div className="min-h-screen flex flex-col">
          <Header menus={menus} user={user} />
          <div className="flex-1">
            <Outlet />
          </div>
          <Footer site={site} />
        </div>
      </ThemeProvider>
    </LocaleProvider>
  );
}
