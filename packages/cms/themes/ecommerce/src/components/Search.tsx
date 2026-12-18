import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/utils';

interface SearchProduct {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  price?: number;
  image: { url: string; altText: string | null } | null;
  category?: string;
  fields?: Record<string, unknown>;
  terms?: Array<{ name: string; slug: string; taxonomy: { slug: string } }>;
}

interface SearchProps {
  page: {
    search?: {
      query: string;
      results: SearchProduct[];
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
          {results.map((result) => {
            const group = (result.fields?.theme_ecommerce_product as { price?: number }) ?? {};
            const price: number = (group.price as number) ?? 0;
            const category =
              result.category ??
              result.terms?.find((t) => t.taxonomy.slug === 'category')?.name ??
              '';
            return (
              <article key={result.id} className="product-card">
                <div className="product-media">
                  {result.image?.url ? (
                    <img src={result.image.url} alt={result.image.altText ?? ''} />
                  ) : null}
                </div>
                <span className="category-chip mb-2 self-start">{category}</span>
                <Link to={`/shop/${result.slug}`}>
                  <h3 className="text-lg font-bold leading-tight transition-colors hover:text-primary">
                    {result.title}
                  </h3>
                </Link>
                <p className="price-tag mt-3">{formatPrice(price)}</p>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
