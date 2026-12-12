import { Calendar, User, Tag, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDate } from '../lib/utils';
import { cn } from '../lib/utils';
import { BlocksArea } from './BlocksArea';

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
        terms: Array<{ name: string; slug: string; taxonomy: { slug: string } }>;
      }>;
      pagination?: {
        currentPage: number;
        totalPages: number;
        totalItems: number;
      };
    };
  } | null;
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
  site: { title: string };
  locale: string;
  isRTL: boolean;
}

export function Archive({ page, blocks, site, locale, isRTL }: ArchiveProps) {
  const posts = page?.body?.posts as ArchiveProps['page']['body']['posts'] || [];
  const pagination = page?.body?.pagination as ArchiveProps['page']['body']['pagination'] || {
    currentPage: 1,
    totalPages: 1,
    totalItems: posts.length,
  };

  const archiveTitle = page?.body?.archiveTitle || 'Arquivo';
  const archiveDescription = page?.body?.archiveDescription || '';

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{archiveTitle}</h1>
        {archiveDescription && (
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">{archiveDescription}</p>
        )}
        {pagination.totalItems > 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            {pagination.totalItems} {pagination.totalItems === 1 ? 'post' : 'posts'} encontrado{pagination.totalItems !== 1 ? 's' : ''}
          </p>
        )}
      </header>

      {posts.length > 0 ? (
        <>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 mb-12">
            {posts.map(post => (
              <article key={post.id} className="rounded-xl border bg-background overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                {post.featuredImage && (
                  <a href={`/blog/${post.slug}`} className="block aspect-video overflow-hidden">
                    <img 
                      src={post.featuredImage.url} 
                      alt={post.featuredImage.altText || post.title}
                      className="w-full h-full object-cover transition-transform hover:scale-105"
                    />
                  </a>
                )}
                <div className="p-6">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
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
                  <a href={`/blog/${post.slug}`}>
                    <h3 className="text-xl font-semibold mb-2 line-clamp-2">{post.title}</h3>
                  </a>
                  <p className="text-muted-foreground line-clamp-3">{post.excerpt}</p>
                  
                  {post.terms.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {post.terms.slice(0, 3).map(term => (
                        <a 
                          key={term.id} 
                          href={`/${term.taxonomy.slug}/${term.slug}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded hover:bg-primary/20"
                        >
                          <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                          {term.name}
                        </a>
                      ))}
                      {post.terms.length > 3 && (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-muted text-muted-foreground rounded">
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
            <nav className="flex items-center justify-center gap-2" aria-label="Pagination">
              <button
                disabled={pagination.currentPage === 1}
                onClick={() => window.location.href = `?page=${pagination.currentPage - 1}`}
                className={cn(
                  'inline-flex items-center justify-center h-10 w-10 rounded-lg border border-border bg-background text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50 disabled:pointer-events-none',
                  isRTL && 'rotate-180'
                )}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              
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
                  <button
                    key={pageNum}
                    onClick={() => window.location.href = `?page=${pageNum}`}
                    className={cn(
                      'inline-flex items-center justify-center h-10 w-10 rounded-lg border text-sm font-medium transition-colors',
                      pageNum === pagination.currentPage
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'border-border bg-background hover:bg-accent'
                    )}
                    aria-label={`Page ${pageNum}`}
                    aria-current={pageNum === pagination.currentPage ? 'page' : undefined}
                  >
                    {pageNum}
                  </button>
                );
              })}
              
              <button
                disabled={pagination.currentPage === pagination.totalPages}
                onClick={() => window.location.href = `?page=${pagination.currentPage + 1}`}
                className={cn(
                  'inline-flex items-center justify-center h-10 w-10 rounded-lg border border-border bg-background text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50 disabled:pointer-events-none',
                  isRTL && 'rotate-180'
                )}
                aria-label="Next page"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="text-center py-16">
          <div className="mx-auto max-w-md">
            <h2 className="text-2xl font-semibold mb-2">Nenhum post encontrado</h2>
            <p className="text-muted-foreground">Não há posts publicados neste arquivo.</p>
          </div>
        </div>
      )}

      {/* Blocks */}
      <BlocksArea blocks={blocks} />
    </div>
  );
}