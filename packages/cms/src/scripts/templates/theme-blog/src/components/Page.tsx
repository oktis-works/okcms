import { cn } from '../lib/utils';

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
    <article className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-12">
        <h1 className="text-5xl font-serif font-bold mb-6 leading-tight">
          {page.title}
        </h1>
        {page.excerpt && (
          <p className="text-lg text-muted-foreground mb-6">{page.excerpt}</p>
        )}
      </header>

      <div className="prose prose-xl dark:prose-invert mx-auto">
        {/* Render page.fields via Field Groups - theme interprets structured data */}
        <div className="mb-8">
          {/* Fields rendered here via page.fields interpretation */}
        </div>
      </div>
    </article>
  );
}

import { NotFound } from './NotFound';
