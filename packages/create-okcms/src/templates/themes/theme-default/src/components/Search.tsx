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
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Search Results</h1>
        <p className="text-muted-foreground">
          {totalResults} results for "{query}"
        </p>
      </header>

      {results.length === 0 ? (
        <p className="text-muted-foreground">No results found.</p>
      ) : (
        <div className="space-y-6">
          {results.map((result) => (
            <article
              key={result.id}
              className="border rounded-lg p-4 bg-white dark:bg-gray-900"
            >
              <h3 className="text-lg font-bold mb-1">
                <a href={`/${result.contentType.slug}/${result.slug}`} className="text-primary hover:underline">
                  {result.title}
                </a>
              </h3>
              <p className="text-sm text-muted-foreground mb-2">
                {result.contentType.name} · {result.publishedAt}
              </p>
              <p className="text-sm line-clamp-2">{result.excerpt}</p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
