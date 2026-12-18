import { renderTipTap } from '../lib/renderTipTap';

interface PageProps {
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
    fields: Record<string, unknown>;
  } | null;
  locale: string;
  isRTL: boolean;
}

export function Page({ page, locale, isRTL }: PageProps) {
  if (!page) return <NotFound />;

  return (
    <article className="store-shell max-w-3xl py-14">
      <header className="mb-8 border-b border-border pb-6">
        <p className="store-kicker text-primary">{page.contentType.name}</p>
        <h1 className="mt-1 text-4xl font-extrabold tracking-tight">{page.title}</h1>
        {page.excerpt && (
          <p className="mt-4 text-lg leading-8 text-muted-foreground">{page.excerpt}</p>
        )}
      </header>
      <div className="prose">
        <div dangerouslySetInnerHTML={{ __html: renderTipTap(page.body) }} />
      </div>
    </article>
  );
}

import { NotFound } from './NotFound';
