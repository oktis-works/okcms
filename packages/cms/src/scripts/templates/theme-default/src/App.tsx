import type { ThemePageData } from '@oktis-works/okcms/theme-sdk';
import { Outlet } from 'react-router-dom';

interface ThemeProviderProps {
  children: React.ReactNode;
}

export default function App({
  locale,
  isRTL,
  site,
  page,
  menus,
  user,
  customer,
  translations,
  seo,
}: ThemePageData) {
  return (
    <html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{seo.title} | {site.title}</title>
        <meta name="description" content={seo.description} />
        <meta property="og:title" content={seo.ogTitle} />
        <meta property="og:description" content={seo.ogDescription} />
        <meta property="og:type" content={seo.ogType} />
        {seo.ogImage && (
          <meta property="og:image" content={seo.ogImage} />
        )}
        <meta name="twitter:card" content={seo.twitterCard} />
        <meta name="twitter:title" content={seo.twitterTitle} />
        <meta name="twitter:description" content={seo.twitterDescription} />
        {seo.twitterImage && (
          <meta name="twitter:image" content={seo.twitterImage} />
        )}
        <link rel="canonical" href={seo.canonicalUrl} />
        <meta name="robots" content={seo.robots} />
        {seo.jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c'),
            }}
          />
        )}
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="stylesheet" href="/themes/default/theme.css" />
      </head>
      <body className="min-h-screen flex flex-col">
        <Outlet context={{ page, site, locale, isRTL }} />
      </body>
    </html>
  );
}
