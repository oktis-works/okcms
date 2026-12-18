import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/utils';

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
    <main className="store-shell py-12 sm:py-16">
      <header className="mb-10 border-b border-border pb-8">
        <p className="store-kicker text-primary">Search</p>
        <h1 className="mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">Search results</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {totalResults} results for &quot;{query}&quot;
        </p>
      </header>

      {results.length === 0 ? (
        <p className="text-muted-foreground">No products found.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {results.map((result) => (
            <article key={result.id} className="product-card">
              <div className="product-media">
                {result.image?.url ? (
                  <img
                    src={result.image.url}
                    alt={result.image.altText ?? ''}
                  />
                ) : null}
              </div>
              <span className="category-chip mb-2 self-start">{result.category}</span>
              <Link to={`/shop/${result.slug}`}>
                <h3 className="text-lg font-bold leading-tight transition-colors hover:text-primary">
                  {result.name}
                </h3>
              </Link>
              <p className="price-tag mt-3">{formatPrice(result.price)}</p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
