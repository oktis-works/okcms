import { User, Tag, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { formatDate } from '../lib/utils';
import { cn } from '../lib/utils';
interface ArchiveProps {
  page: {
    body: {
      posts?: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string;
        featuredImage: { url: string; altText: string | null } | null;
        publishedAt: string;
        author: { name: string | null };
        terms: Array<{ id: string; name: string; slug: string; taxonomy: { slug: string } }>;
      }>;
      pagination?: {
        currentPage: number;
        totalPages: number;
        totalItems: number;
      };
      archiveTitle?: string;
      archiveDescription?: string;
    };
  } | null;
  site: { title: string };
  locale: string;
  isRTL: boolean;
}

export function Archive({ page, locale, isRTL }: ArchiveProps) {
  const { pathname } = useLocation();
  const pageHref = (pageNumber: number) => `${pathname}?page=${pageNumber}`;
  const posts = page?.body?.posts || [];
  const pagination = page?.body?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: posts.length,
  };

  const archiveTitle = page?.body?.archiveTitle || 'Archive';
  const archiveDescription = page?.body?.archiveDescription || '';

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <header className="mb-12 border-b border-border pb-8">
        <p className="section-kicker">Archive</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{archiveTitle}</h1>
        {archiveDescription && (
          <p className="mt-4 max-w-2xl text-lg leading-8 text-muted-foreground">{archiveDescription}</p>
        )}
        {pagination.totalItems > 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            {pagination.totalItems} {pagination.totalItems === 1 ? 'post' : 'posts'} found
          </p>
        )}
      </header>

      {posts.length > 0 ? (
        <>
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map(post => (
              <article key={post.id} className="post-card">
                {post.featuredImage && (
                  <Link to={`/blog/${post.slug}`} className="block aspect-video overflow-hidden">
                    <img
                      src={post.featuredImage.url}
                      alt={post.featuredImage.altText || post.title}
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  </Link>
                )}
                <div className="p-6">
                  <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                    <time dateTime={post.publishedAt}>
                      {formatDate(post.publishedAt, locale)}
                    </time>
                    {post.author?.name && (
                      <>
                        <span>·</span>
                        <User className="h-3 w-3" aria-hidden="true" />
                        <span>{post.author.name}</span>
                      </>
                    )}
                  </div>
                  <Link to={`/blog/${post.slug}`}>
                    <h3 className="mb-2 text-xl font-bold line-clamp-2 transition-colors hover:text-primary">{post.title}</h3>
                  </Link>
                  <p className="text-sm leading-6 text-muted-foreground line-clamp-3">{post.excerpt}</p>

                  {post.terms.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {post.terms.slice(0, 3).map(term => (
                        <Link
                          key={term.id}
                          to={`/${term.taxonomy.slug}/${term.slug}`}
                          className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/20"
                        >
                          <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                          {term.name}
                        </Link>
                      ))}
                      {post.terms.length > 3 && (
                        <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                          +{post.terms.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <nav className="mt-14 flex items-center justify-center gap-2" aria-label="Pagination">
              {pagination.currentPage === 1 ? (
                <span
                  className={cn(
                    'inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-sm font-medium text-muted-foreground opacity-50',
                    isRTL && 'rotate-180'
                  )}
                  aria-disabled="true"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-5 w-5" />
                </span>
              ) : (
                <Link
                  to={pageHref(pagination.currentPage - 1)}
                  className={cn(
                    'inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-sm font-medium transition-colors hover:bg-accent',
                    isRTL && 'rotate-180'
                  )}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-5 w-5" />
                </Link>
              )}

              {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                let pageNum: number;
                if (pagination.totalPages <= 5) {
                  pageNum = i + 1;
                } else if (pagination.currentPage <= 3) {
                  pageNum = i + 1;
                } else if (pagination.currentPage >= pagination.totalPages - 2) {
                  pageNum = pagination.totalPages - 4 + i;
                } else {
                  pageNum = pagination.currentPage - 2 + i;
                }
                return (
                  <Link
                    key={pageNum}
                    to={pageHref(pageNum)}
                    className={cn(
                      'inline-flex h-10 w-10 items-center justify-center rounded-xl border text-sm font-semibold transition-colors',
                      pageNum === pagination.currentPage
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background hover:bg-accent'
                    )}
                    aria-label={`Page ${pageNum}`}
                    aria-current={pageNum === pagination.currentPage ? 'page' : undefined}
                  >
                    {pageNum}
                  </Link>
                );
              })}

              {pagination.currentPage === pagination.totalPages ? (
                <span
                  className={cn(
                    'inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-sm font-medium text-muted-foreground opacity-50',
                    isRTL && 'rotate-180'
                  )}
                  aria-disabled="true"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-5 w-5" />
                </span>
              ) : (
                <Link
                  to={pageHref(pagination.currentPage + 1)}
                  className={cn(
                    'inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-sm font-medium transition-colors hover:bg-accent',
                    isRTL && 'rotate-180'
                  )}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-5 w-5" />
                </Link>
              )}
            </nav>
          )}
        </>
      ) : (
        <div className="py-16 text-center">
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-10">
            <h2 className="mb-2 text-2xl font-bold">No posts found</h2>
            <p className="text-muted-foreground">No posts published in this archive.</p>
          </div>
        </div>
      )}
    </div>
  );
}
