import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/utils';
import { renderTipTap } from '../lib/renderTipTap';
import { NotFound } from './NotFound';

interface ProductGroupFields {
  price?: number;
  sku?: string;
  stock?: number;
  description?: string;
  gallery?: Array<{ url: string; altText: string | null }> | string[];
}

interface ProductProps {
  page: {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    body: Record<string, unknown>;
    featuredImage: { url: string; altText: string | null } | null;
    terms: Array<{ name: string; slug: string; taxonomy: { slug: string } }>;
    fields: Record<string, unknown>;
  } | null;
  locale: string;
  isRTL: boolean;
}

function asImageArray(
  value: unknown,
  fallback: { url: string; altText: string | null } | null,
): Array<{ url: string; altText: string | null }> {
  if (!value) return fallback ? [fallback] : [];
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'string') return { url: item, altText: null };
      return {
        url: String((item as { url?: string }).url ?? ''),
        altText: (item as { altText?: string }).altText ?? null,
      };
    });
  }
  return fallback ? [fallback] : [];
}

export function Product({ page, locale, isRTL }: ProductProps) {
  if (!page) return <NotFound />;

  const group = (page.fields.theme_ecommerce_product as ProductGroupFields) ?? {};
  const price: number = (group.price as number) ?? 0;
  const sku: string = (group.sku as string) ?? '';
  const stock: number = (group.stock as number) ?? 0;
  const description: string = (group.description as string) ?? '';
  const gallery = asImageArray(group.gallery, page.featuredImage);
  const category = page.terms.find((t) => t.taxonomy.slug === 'category')?.name ?? '';

  const images = gallery.length > 0 ? gallery : (page.featuredImage ? [page.featuredImage] : []);

  return (
    <main className="store-shell py-12 sm:py-16">
      <nav className="mb-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        <Link to="/" className="hover:text-primary">Home</Link>
        <span className="mx-2">/</span>
        <Link to="/shop" className="hover:text-primary">Shop</Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{page.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <div className="product-media aspect-square rounded-2xl border border-border">
            {images[0]?.url ? (
              <img src={images[0].url} alt={images[0].altText ?? page.title} />
            ) : null}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {images.map((img, i) => (
                <button
                  key={i}
                  className="h-16 w-16 overflow-hidden rounded-xl border border-border bg-muted transition-colors hover:border-primary"
                  aria-label={`View image ${i + 1}`}
                >
                  <img src={img.url} alt={img.altText ?? ''} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <span className="category-chip">{category}</span>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            {page.title}
          </h1>
          <p className="price-tag mt-4 text-3xl">{formatPrice(price)}</p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                stock > 0 ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'
              }`}
            >
              {stock > 0 ? 'In stock' : 'Out of stock'}
            </span>
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              SKU: {sku}
            </span>
          </div>

          <div className="prose mt-6 text-sm leading-7 text-muted-foreground">
            <div dangerouslySetInnerHTML={{ __html: renderTipTap(description) ?? description }} />
          </div>

          <div className="mt-8 space-y-4 rounded-2xl border border-border bg-muted/40 p-5">
            <div className="flex items-center gap-4">
              <label className="text-sm font-semibold text-muted-foreground">Quantity</label>
              <select className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
                {[1, 2, 3, 4, 5, 10].map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn-accent w-full py-4 text-base">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              Add to cart
            </button>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="trust-item text-xs">
              <span className="font-semibold">Free shipping</span>
              <span className="text-muted-foreground">Orders over $80</span>
            </div>
            <div className="trust-item text-xs">
              <span className="font-semibold">30-day returns</span>
              <span className="text-muted-foreground">Easy and free</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
