interface SearchProps {
  page: {
    body: {
      query?: string;
      results?: Array<{
        id: string;
        name: string;
        slug: string;
        description: string;
        price: number;
        image: { url: string; altText: string | null } | null;
        category: string;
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
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Search Results</h1>
        <p className="text-muted-foreground">
          {totalResults} results for "{query}"
        </p>
      </header>

      {results.length === 0 ? (
        <p className="text-muted-foreground">No products found.</p>
      ) : (
        <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
          {results.map((result) => (
            <article
              key={result.id}
              className="border rounded-xl p-4 bg-white dark:bg-gray-900"
            >
              <div className="aspect-square w-full rounded-lg bg-muted overflow-hidden mb-4">
                {result.image?.url ? (
                  <img
                    src={result.image.url}
                    alt={result.image.altText ?? ''}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                {result.category}
              </p>
              <Link href={`/shop/${result.slug}`}>
                <h3 className="text-lg font-bold mb-2">
                  {result.name}
                </h3>
              </Link>
              <p className="text-primary font-bold">{formatPrice(result.price)}</p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/utils';
