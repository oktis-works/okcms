import { Link, useLocation } from 'react-router-dom';
import { formatPrice } from '../lib/utils';

interface ListingProduct {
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

interface Listing {
  title: string;
  description?: string;
  items: ListingProduct[];
  pagination?: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
  };
}

interface ArchiveProps {
  page: {
    listing?: Listing;
    search?: unknown;
  } | null;
  site: { title: string };
  locale: string;
  isRTL: boolean;
}

export function Archive({ page, locale, isRTL }: ArchiveProps) {
  const { pathname } = useLocation();
  const pageHref = (pageNumber: number) => `${pathname}?page=${pageNumber}`;
  const listing = page?.listing;
  const products = listing?.items || [];
  const pagination = listing?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: products.length,
  };

  return (
    <main className="store-shell py-12 sm:py-16">
      <header className="mb-10 border-b border-border pb-8">
        <p className="store-kicker text-primary">Catalog</p>
        <h1 className="mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
          {listing?.title || 'Shop'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {pagination.totalItems} products found
        </p>
      </header>

      <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {products.map((product) => {
          const group = (product.fields?.theme_ecommerce_product as { price?: number }) ?? {};
          const price: number = (group.price as number) ?? 0;
          const category =
            product.category ??
            product.terms?.find((t) => t.taxonomy.slug === 'category')?.name ??
            '';
          return (
            <article key={product.id} className="product-card">
              <div className="product-media">
                {product.image?.url ? (
                  <img src={product.image.url} alt={product.image.altText ?? ''} />
                ) : null}
              </div>
              <span className="category-chip mb-2 self-start">{category}</span>
              <Link to={`/shop/${product.slug}`}>
                <h3 className="text-lg font-bold leading-tight transition-colors hover:text-primary">
                  {product.title}
                </h3>
              </Link>
              <p className="price-tag mt-3">{formatPrice(price)}</p>
            </article>
          );
        })}
      </div>

      {pagination.totalPages > 1 && (
        <nav className="mt-12 flex justify-center gap-2">
          {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              to={pageHref(p)}
              className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                p === pagination.currentPage
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-primary hover:text-primary'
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
