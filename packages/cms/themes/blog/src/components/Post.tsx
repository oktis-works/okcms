import { Link } from 'react-router-dom';
import { formatDate, readingTime } from '../lib/utils';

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

  const body = page.body as Record<string, unknown>;
  const heroImage = page.featuredImage?.url ? (
    <figure className="my-8">
      <img
        src={page.featuredImage.url}
        alt={page.featuredImage.altText ?? page.title}
        className="w-full h-[500px] object-cover rounded-xl shadow-lg"
      />
      {page.featuredImage.altText && (
        <figcaption className="mt-2 text-xs text-muted-foreground text-center">
          {page.featuredImage.altText}
        </figcaption>
      )}
    </figure>
  ) : null;

  return (
    <article className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-12">
        <nav className="mb-6">
          <ol className="flex gap-2 text-xs text-muted-foreground">
            <li>
              <Link to="/" className="hover:text-primary transition-colors">
                Home
              </Link>
            </li>
            <li>
              <span className="text-muted-foreground/50">/</span>
            </li>
            <li>
              <Link to={`/${page.contentType.slug}`} className="hover:text-primary transition-colors">
                {page.contentType.name}
              </Link>
            </li>
          </ol>
        </nav>
        {page.terms.some((t) => t.taxonomy.slug === 'series') && (
          <div className="series-badge mb-6">
            {page.terms.find((t) => t.taxonomy.slug === 'series')?.name}
          </div>
        )}
        <time className="text-xs text-muted-foreground mb-4 block font-light tracking-widest uppercase">
          {page.publishedAt ? formatDate(page.publishedAt) : ''}
        </time>
        <h1 className="text-5xl font-serif font-bold mb-6 leading-tight">
          {page.title}
        </h1>
        <div className="article-meta">
          <span>{page.author.name}</span>
          <span>·</span>
          <span>{readingTime(String(page.excerpt ?? ''))}</span>
        </div>
      </header>

      {heroImage}

      <div className="prose prose-xl dark:prose-invert mx-auto my-8">
        {/* Render page.fields via Field Groups - theme interprets structured data */}
        <div className="mb-8">
          {/* Fields rendered here via page.fields interpretation */}
        </div>
      </div>

      <footer className="mt-16 pt-8 border-t border-muted/30">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-muted overflow-hidden flex-shrink-0">
              {page.author.avatarUrl ? (
                <img src={page.author.avatarUrl} alt={page.author.name ?? ''} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  {page.author.name?.charAt(0)}
                </div>
              )}
            </div>
            <div>
              <p className="font-medium">{page.author.name}</p>
              <p className="text-sm text-muted-foreground">{page.contentType.name}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {page.terms
              .filter((t) => t.taxonomy.slug === 'category')
              .map((term) => (
                <a
                  key={term.slug}
                  href={`/${page.contentType.slug}/category/${term.slug}`}
                  className="text-xs px-3 py-1.5 border rounded-full text-muted-foreground hover:text-primary hover:border-primary transition-colors"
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
