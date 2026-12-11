import { useState, useEffect } from 'react';
import { Search as SearchIcon, X, Loader2 } from 'lucide-react';
import { formatDate } from '../lib/utils';
import { cn } from '../lib/utils';
import { BlocksArea } from './BlocksArea';

interface SearchProps {
  page: {
    body: {
      query?: string;
      results?: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string;
        contentType: { slug: string; name: string };
        featuredImage: { url: string; altText: string | null } | null;
        publishedAt: string;
      }>;
      totalResults?: number;
      currentPage?: number;
      totalPages?: number;
    };
  } | null;
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
  locale: string;
  isRTL: boolean;
}

export function Search({ page, locale, isRTL }: SearchProps) {
  const [query, setQuery] = useState(page?.body?.query || '');
  const [results, setResults] = useState(page?.body?.results || []);
  const [totalResults, setTotalResults] = useState(page?.body?.totalResults || 0);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(page?.body?.currentPage || 1);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    
    setIsLoading(true);
    try {
      const response = await fetch(`/api/v1/search?q=${encodeURIComponent(query)}&page=1`);
      const data = await response.json();
      setResults(data.data || []);
      setTotalResults(data.total || 0);
      setCurrentPage(1);
    } catch {
      setResults([]);
      setTotalResults(0);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePageChange = async (newPage: number) => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/v1/search?q=${encodeURIComponent(query)}&page=${newPage}`);
      const data = await response.json();
      setResults(data.data || []);
      setCurrentPage(newPage);
    } catch {
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Busca</h1>
        
        <form onSubmit={handleSearch} className="mt-8 relative max-w-2xl">
          <div className="relative">
            <SearchIcon className={cn('absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground', isRTL && 'left-auto right-4')} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Digite sua busca..."
              className={cn(
                'w-full rounded-lg border border-border bg-background px-12 py-3 text-lg placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring',
                isRTL ? 'pr-12 pl-4' : 'pl-12 pr-4'
              )}
              autoFocus
              aria-label="Buscar"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className={cn('absolute top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground hover:text-foreground', isRTL ? 'left-4' : 'right-4')}
                aria-label="Limpar busca"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!query.trim() || isLoading}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
          </button>
        </form>
      </header>

      {query && (
        <div className="mb-8 text-sm text-muted-foreground">
          {totalResults > 0 ? (
            <>
              {totalResults} resultado{totalResults !== 1 ? 's' : ''} encontrado{totalResults !== 1 ? 's' : ''} para <strong>"{query}"</strong>
            </>
          ) : (
            <>
              Nenhum resultado encontrado para <strong>"{query}"</strong>
            </>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : results.length > 0 ? (
        <>
          <div className="space-y-6">
            {results.map(result => (
              <article key={result.id} className="rounded-xl border bg-background p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                  <span className="px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded">
                    {result.contentType.name}
                  </span>
                  {result.publishedAt && (
                    <time dateTime={result.publishedAt}>
                      {formatDate(result.publishedAt, locale)}
                    </time>
                  )}
                </div>
                <a href={`/${result.contentType.slug}/${result.slug}`}>
                  <h3 className="text-xl font-semibold mb-2">{result.title}</h3>
                </a>
                <p className="text-muted-foreground line-clamp-3">{result.excerpt}</p>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {page && page.body.totalPages && page.body.totalPages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
              <button
                disabled={currentPage === 1}
                onClick={() => handlePageChange(currentPage - 1)}
                className={cn('inline-flex items-center justify-center h-10 w-10 rounded-lg border border-border bg-background text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50')}
                aria-label="Previous page"
              >
                <ChevronLeft className={cn('h-5 w-5', isRTL && 'rotate-180')} />
              </button>
              
              {Array.from({ length: Math.min(5, page.body.totalPages) }, (_, i) => {
                let pageNum: number;
                if (page.body.totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= page.body.totalPages - 2) {
                  pageNum = page.body.totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => handlePageChange(pageNum)}
                    className={cn(
                      'inline-flex items-center justify-center h-10 w-10 rounded-lg border text-sm font-medium transition-colors',
                      pageNum === currentPage
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'border-border bg-background hover:bg-accent'
                    )}
                    aria-label={`Page ${pageNum}`}
                    aria-current={pageNum === currentPage ? 'page' : undefined}
                  >
                    {pageNum}
                  </button>
                );
              })}
              
              <button
                disabled={currentPage === page.body.totalPages}
                onClick={() => handlePageChange(currentPage + 1)}
                className={cn('inline-flex items-center justify-center h-10 w-10 rounded-lg border border-border bg-background text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50')}
                aria-label="Next page"
              >
                <ChevronRight className={cn('h-5 w-5', isRTL && 'rotate-180')} />
              </button>
            </nav>
          )}
        </>
      ) : query ? (
        <div className="text-center py-16">
          <div className="mx-auto max-w-md">
            <SearchIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-2xl font-semibold mb-2">Nenhum resultado</h2>
            <p className="text-muted-foreground">
              Não encontramos resultados para <strong>"{query}"</strong>. Tente termos diferentes.
            </p>
          </div>
        </div>
      ) : null}

      {/* Blocks */}
      <BlocksArea blocks={blocks} />
    </div>
  );
}