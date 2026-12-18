import { Link } from 'react-router-dom';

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
    };
  } | null;
  locale: string;
  isRTL: boolean;
}

export function Search({ page, locale, isRTL }: SearchProps) {
  const query = page?.body?.query || '';
  const results = page?.body?.results || [];
  const totalResults = page?.body?.totalResults || 0;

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
                {result.contentType.name} · {result.publishedAt}
              </p>
              <h2 className="article-title">
                <Link to={`/${result.contentType.slug}/${result.slug}`} className="hover:text-primary">
                  {result.title}
                </Link>
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground line-clamp-2">
                {result.excerpt}
              </p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
