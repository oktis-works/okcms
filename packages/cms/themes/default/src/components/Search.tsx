import { useState } from 'react';
import { Search as SearchIcon, X, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate } from '../lib/utils';
import { cn } from '../lib/utils';
interface SearchProps {
  page: {
    search?: {
      query: string;
      results: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string | null;
        image: { url: string; altText: string | null } | null;
        terms: Array<{ id: string; name: string; slug: string; taxonomy: string }>;
        fields: Record<string, unknown>;
        contentType: string;
        publishedAt: Date | null;
      }>;
      totalResults: number;
      currentPage: number;
      totalPages: number;
    };
  } | null;
  locale: string;
  isRTL: boolean;
}

export function Search({ page, locale, isRTL }: SearchProps) {
  const search = page?.search;
  const [query, setQuery] = useState(search?.query || '');
  const [results, setResults] = useState(search?.results || []);
  const [totalResults, setTotalResults] = useState(search?.totalResults || 0);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(search?.currentPage || 1);
  const totalPages = search?.totalPages ?? 0;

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
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <header className="mb-12 border-b border-border pb-8">
        <p className="section-kicker">Search</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Find content</h1>

        <form onSubmit={handleSearch} className="relative mt-8 max-w-2xl">
          <div className="relative">
            <SearchIcon className={cn('absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground', isRTL && 'left-auto right-4')} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Type your search..."
              className={cn(
                'w-full rounded-xl border border-border bg-background px-12 py-3 text-lg placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30',
                isRTL ? 'pl-4 pr-12' : 'pl-12 pr-4'
              )}
              autoFocus
              aria-label="Search"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className={cn('absolute top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground hover:text-foreground', isRTL ? 'left-4' : 'right-4')}
                aria-label="Clear search"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!query.trim() || isLoading}
            className="btn-primary mt-4 px-6 py-2.5 disabled:pointer-events-none disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
          </button>
        </form>
      </header>

      {query && (
        <div className="mb-8 text-sm text-muted-foreground">
          {totalResults > 0 ? (
            <>
              {totalResults} result{totalResults !== 1 ? 's' : ''} found for <strong>&quot;{query}&quot;</strong>
            </>
          ) : (
            <>
              No results found for <strong>&quot;{query}&quot;</strong>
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
          <div className="space-y-5">
            {results.map(result => (
              <article key={result.id} className="rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-md">
                <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                    {result.contentType}
                  </span>
                  {result.publishedAt && (
                    <time dateTime={result.publishedAt}>
                      {formatDate(result.publishedAt, locale)}
                    </time>
                  )}
                </div>
                <Link to={`/${result.contentType.slug}/${result.slug}`}>
                  <h3 className="mb-2 text-xl font-bold transition-colors hover:text-primary">{result.title}</h3>
                </Link>
                <p className="text-sm leading-6 text-muted-foreground line-clamp-3">{result.excerpt}</p>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
              <button
                disabled={currentPage === 1}
                onClick={() => handlePageChange(currentPage - 1)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
                aria-label="Previous page"
              >
                <ChevronLeft className={cn('h-5 w-5', isRTL && 'rotate-180')} />
              </button>

              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => handlePageChange(pageNum)}
                    className={cn(
                      'inline-flex h-10 w-10 items-center justify-center rounded-xl border text-sm font-semibold transition-colors',
                      pageNum === currentPage
                        ? 'border-primary bg-primary text-primary-foreground'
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
                disabled={currentPage === totalPages}
                onClick={() => handlePageChange(currentPage + 1)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
                aria-label="Next page"
              >
                <ChevronRight className={cn('h-5 w-5', isRTL && 'rotate-180')} />
              </button>
            </nav>
          )}
        </>
      ) : query ? (
        <div className="py-16 text-center">
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-10">
            <SearchIcon className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h2 className="mb-2 text-2xl font-bold">No results</h2>
            <p className="text-muted-foreground">
              We found no results for <strong>&quot;{query}&quot;</strong>. Try different terms.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
