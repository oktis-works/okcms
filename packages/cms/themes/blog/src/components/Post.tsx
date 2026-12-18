import { Link } from 'react-router-dom';
import { formatDate, readingTime } from '../lib/utils';
import { renderTipTap } from '../lib/renderTipTap';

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

  const blogPostFields = (page.fields.theme_blog_post as { reading_time?: string | number }) ?? {};
  const readingTimeValue =
    (blogPostFields.reading_time as string | number) ?? readingTime(String(page.excerpt ?? ''));

  const heroImage = page.featuredImage?.url ? (
    <figure className="my-10">
      <img
        src={page.featuredImage.url}
        alt={page.featuredImage.altText ?? page.title}
        className="h-[420px] w-full rounded-sm object-cover shadow-lg sm:h-[520px]"
      />
      {page.featuredImage.altText && (
        <figcaption className="mt-3 text-center text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          {page.featuredImage.altText}
        </figcaption>
      )}
    </figure>
  ) : null;

  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <header className="mb-12">
        <nav className="mb-6">
          <ol className="flex gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <li>
              <Link to="/" className="transition-colors hover:text-primary">
                Home
              </Link>
            </li>
            <li>
              <span className="text-muted-foreground/50">/</span>
            </li>
            <li>
              <Link to={`/${page.contentType.slug}`} className="transition-colors hover:text-primary">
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
        <time className="editorial-kicker mb-4 block" dateTime={page.publishedAt ?? undefined}>
          {page.publishedAt ? formatDate(page.publishedAt) : ''}
        </time>
        <h1 className="font-serif text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
          {page.title}
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-3 border-y border-border py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 font-serif text-lg font-bold text-primary">
            {page.author.name?.charAt(0) ?? 'A'}
          </div>
          <div>
            <p className="text-sm font-semibold">{page.author.name}</p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              {readingTimeValue} min read
            </p>
          </div>
        </div>
      </header>

      {heroImage}

      <div className="editorial-prose my-10">
        {page.excerpt && (
          <p className="mb-8 font-serif text-2xl leading-relaxed text-foreground">
            {page.excerpt}
          </p>
        )}
        <div dangerouslySetInnerHTML={{ __html: renderTipTap(page.body) }} />
      </div>

      <footer className="mt-16 border-t-2 border-foreground/90 pt-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-full bg-muted">
              {page.author.avatarUrl ? (
                <img
                  src={page.author.avatarUrl}
                  alt={page.author.name ?? ''}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif text-lg text-muted-foreground">
                  {page.author.name?.charAt(0)}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold">{page.author.name}</p>
              <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                {page.contentType.name}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {page.terms
              .filter((t) => t.taxonomy.slug === 'category')
              .map((term) => (
                <Link
                  key={term.slug}
                  to={`/${page.contentType.slug}/category/${term.slug}`}
                  className="rounded-sm border border-border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {term.name}
                </Link>
              ))}
          </div>
        </div>
      </footer>
    </article>
  );
}

import { NotFound } from './NotFound';
