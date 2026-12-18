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
    <article className="mx-auto max-w-2xl px-4 py-14 sm:px-6 lg:px-8">
      <header className="mb-10 border-b-2 border-foreground/90 pb-8">
        <p className="editorial-kicker">{page.contentType.name}</p>
        <h1 className="mt-3 font-serif text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          {page.title}
        </h1>
        {page.excerpt && (
          <p className="mt-5 text-lg leading-8 text-muted-foreground">{page.excerpt}</p>
        )}
      </header>
      <div className="editorial-prose">
        <div dangerouslySetInnerHTML={{ __html: renderTipTap(page.body) }} />
      </div>
    </article>
  );
}

import { NotFound } from './NotFound';
