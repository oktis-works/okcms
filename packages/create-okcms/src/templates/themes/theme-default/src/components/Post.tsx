import { formatDate } from '../lib/utils';
import { cn } from '../lib/utils';

interface PostProps {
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
    author: { name: string | null; avatarUrl: string | null };
    publishedAt: string | null;
    terms: Array<{ name: string; slug: string; taxonomy: { slug: string } }>;
    fields: Record<string, unknown>;
  } | null;
  locale: string;
  isRTL: boolean;
}

export function Post({ page, locale, isRTL }: PostProps) {
  if (!page) return <NotFound />;

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <a
          href={`/${page.contentType.slug}`}
          className="text-sm text-muted-foreground hover:text-primary transition-colors"
        >
          ← Back to {page.contentType.name}
        </a>
        <time className="text-xs text-muted-foreground mb-4 block">
          {page.publishedAt ? formatDate(page.publishedAt) : ''}
        </time>
        <h1 className="text-4xl font-bold mb-6">{page.title}</h1>
        {page.excerpt && (
          <p className="text-lg text-muted-foreground mb-6">{page.excerpt}</p>
        )}
      </header>

      <div className="prose prose-lg dark:prose-invert">
        {/* Render page.fields via Field Groups - theme interprets structured data */}
        <div className="mb-8">
          {/* Fields rendered here via page.fields interpretation */}
        </div>
      </div>

      <footer className="mt-12 pt-8 border-t">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <p className="font-medium">By {page.author.name || 'Anonymous'}</p>
            <p className="text-sm text-muted-foreground">{page.contentType.name}</p>
          </div>
          <div className="flex gap-2">
            {page.terms.map((term) => (
              <a
                key={term.slug}
                href={`/${page.contentType.slug}/taxonomy/${term.taxonomy.slug}/${term.slug}`}
                className="text-xs px-2 py-1 border rounded text-muted-foreground hover:text-primary hover:border-primary transition-colors"
              >
                {term.name}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </article>
  );
}

import { NotFound } from './NotFound';
