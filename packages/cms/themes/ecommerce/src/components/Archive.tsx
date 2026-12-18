import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/utils';

interface ArchiveProps {
  page: {
    body: {
      products?: Array<{
        id: string;
        name: string;
        slug: string;
        description: string;
        price: number;
        image: { url: string; altText: string | null } | null;
        category: string;
      }>;
      pagination?: {
        currentPage: number;
        totalPages: number;
        totalItems: number;
      };
      archiveTitle?: string;
    };
  } | null;
  site: { title: string };
  locale: string;
  isRTL: boolean;
}

export function Archive({ page, locale, isRTL }: ArchiveProps) {
  const products = page?.body?.products || [];
  const pagination = page?.body?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: products.length,
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">{page?.body?.archiveTitle || 'Shop'}</h1>
        <p className="text-muted-foreground">
          {pagination.totalItems} products found
        </p>
      </header>

      <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
        {products.map((product) => (
          <article
            key={product.id}
            className="border rounded-xl p-4 bg-white dark:bg-gray-900 hover:border-primary/30 transition-colors group"
          >
            <div className="aspect-square w-full rounded-lg bg-muted overflow-hidden mb-4 group">
              {product.image?.url ? (
                <img
                  src={product.image.url}
                  alt={product.image.altText ?? ''}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
              {product.category}
            </p>
            <Link to={`/shop/${product.slug}`}>
              <h3 className="text-lg font-bold mb-2 group-hover:text-primary transition-colors">
                {product.name}
              </h3>
            </Link>
            <p className="text-primary font-bold">{formatPrice(product.price)}</p>
          </article>
        ))}
      </div>

      {pagination.totalPages > 1 && (
        <nav className="mt-8 flex justify-center gap-2">
          {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
            <a
              key={p}
              href={`/shop?page=${p}`}
              className={`px-4 py-2 rounded ${
                p === pagination.currentPage
                  ? 'bg-primary text-primary-foreground'
                  : 'border text-muted-foreground hover:bg-muted'
              }`}
            >
              {p}
            </a>
          ))}
        </nav>
      )}
    </main>
  );
}
