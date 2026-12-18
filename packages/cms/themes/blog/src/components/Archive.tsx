import { Link, useLocation } from 'react-router-dom';
import { formatDate } from '../lib/utils';

interface ArchiveProps {
  page: {
    listing?: {
      title?: string;
      description?: string;
      items: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string;
        featuredImage: { url: string; altText: string | null } | null;
        publishedAt: string;
        author: { name: string | null };
      }>;
      pagination?: {
        currentPage: number;
        totalPages: number;
        totalItems: number;
      };
    };
  } | null;
  site: { title: string };
  locale: string;
  isRTL: boolean;
}

export function Archive({ page, locale, isRTL }: ArchiveProps) {
  const { pathname } = useLocation();
  const pageHref = (pageNumber: number) => `${pathname}?page=${pageNumber}`;
  const listing = page?.listing;
  const posts = listing?.items || [];
  const pagination = listing?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: posts.length,
  };

  return (
    <main className="editorial-shell max-w-4xl py-14">
      <header className="mb-12 border-b-2 border-foreground/90 pb-8">
        <p className="editorial-kicker">Archive</p>
        <h1 className="mt-3 font-serif text-4xl font-bold tracking-tight sm:text-5xl">
          {page?.listing?.title || 'Archive'}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {pagination.totalItems} articles found
        </p>
      </header>

      <div className="space-y-10">
        {posts.map((post) => (
          <article key={post.id} className="article-card">
            <div className="flex flex-col gap-6 md:flex-row md:gap-8">
              <div className="h-44 w-full flex-shrink-0 overflow-hidden rounded-sm bg-muted md:w-56">
                {post.featuredImage?.url ? (
                  <img
                    src={post.featuredImage.url}
                    alt={post.featuredImage.altText ?? ''}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <time className="article-meta mb-2 block" dateTime={post.publishedAt}>
                  {formatDate(post.publishedAt)}
                </time>
                <Link to={`/blog/${post.slug}`} className="block">
                  <h2 className="article-title">{post.title}</h2>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground line-clamp-3">
                    {post.excerpt}
                  </p>
                  <div className="article-meta mt-4">
                    <span>{post.author.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>5 min read</span>
                  </div>
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {pagination.totalPages > 1 && (
        <nav className="mt-14 flex justify-center gap-2">
          {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              to={pageHref(p)}
              className={`rounded-sm border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                p === pagination.currentPage
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-primary hover:text-primary'
              }`}
            >
              {p}
            </Link>
          ))}
        </nav>
      )}
    </main>
  );
}
