import { Link } from 'react-router-dom';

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
  const query = search?.query || '';
  const results = search?.results || [];
  const totalResults = search?.totalResults || 0;
  const currentPage = search?.currentPage || 1;
  const totalPages = search?.totalPages || 0;

  return (
    <main className="editorial-shell max-w-4xl py-14">
      <header className="mb-10 border-b-2 border-foreground/90 pb-8">
        <p className="editorial-kicker">Search</p>
        <h1 className="mt-3 font-serif text-4xl font-bold tracking-tight sm:text-5xl">
          Search results
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {totalResults} results for &quot;{query}&quot;
        </p>
      </header>

      {results.length === 0 ? (
        <p className="text-muted-foreground">No articles found.</p>
      ) : (
        <div className="space-y-8">
          {results.map((result) => (
            <article key={result.id} className="article-card">
              <p className="article-meta mb-2">
                {result.contentType} · {result.publishedAt?.toLocaleDateString(locale) ?? ''}
              </p>
              <h2 className="article-title">
                <Link to={`/${result.contentType}/${result.slug}`} className="hover:text-primary">
                  {result.title}
                </Link>
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground line-clamp-2">
                {result.excerpt ?? ''}
              </p>
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              to={`/search?q=${encodeURIComponent(query)}&page=${p}`}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border text-sm font-semibold transition-colors ${
                p === currentPage
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background hover:bg-accent'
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
