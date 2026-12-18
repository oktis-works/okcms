import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/utils';

interface ProductProps {
  page: {
    id: string;
    name: string;
    slug: string;
    description: string;
    price: number;
    image: { url: string; altText: string | null } | null;
    gallery?: Array<{ url: string; altText: string | null }>;
    category: string;
    stock: number;
    sku: string;
    fields: Record<string, unknown>;
  } | null;
  locale: string;
  isRTL: boolean;
}

export function Product({ page, locale, isRTL }: ProductProps) {
  if (!page) return <NotFound />;

  const images = page.gallery || (page.image ? [page.image] : []);

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="lg:w-1/2">
          <div className="aspect-square rounded-xl bg-muted overflow-hidden mb-4">
            {images[0]?.url ? (
              <img
                src={images[0].url}
                alt={images[0].altText ?? page.name}
                className="w-full h-full object-cover"
              />
            ) : null}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2">
              {images.map((img, i) => (
                <button
                  key={i}
                  className="w-16 h-16 rounded-lg bg-muted overflow-hidden border border-transparent hover:border-primary/30 transition-colors"
                >
                  <img src={img.url} alt={img.altText ?? ''} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:w-1/2">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
            <div>
              <span className="text-xs text-primary font-medium uppercase tracking-wider">
                {page.category}
              </span>
              <h1 className="text-4xl font-bold mt-2">{page.name}</h1>
            </div>
            <span className="text-2xl font-bold text-primary">
              {formatPrice(page.price)}
            </span>
          </div>

          <div className="mb-6">
            <p className="text-sm text-muted-foreground uppercase tracking-wider mb-1">
              SKU: {page.sku}
            </p>
            <p className="text-sm text-muted-foreground">
              {page.stock > 0 ? 'In Stock' : 'Out of Stock'}
            </p>
          </div>

          <div className="prose dark:prose-invert mb-8">
            <div dangerouslySetInnerHTML={{ __html: page.description }} />
          </div>

          {/* Cart UI - visual only per plan restriction */}
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <label className="text-sm font-medium text-muted-foreground">Quantity</label>
              <select className="border rounded px-3 py-2 text-sm bg-white dark:bg-gray-900">
                {[1, 2, 3, 4, 5, 10].map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>
            <button
              className="w-full py-4 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              Add to Cart
            </button>
          </div>

          <div className="mt-8 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">Note:</span> This cart UI is a visual frontend component. Actual checkout processing requires backend integration.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

import { NotFound } from './NotFound';
