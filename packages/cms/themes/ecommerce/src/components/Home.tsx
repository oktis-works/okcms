import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/utils';

interface HomeProps {
  page: {
    fields?: Record<string, unknown>;
  } | null;
  site: {
    title: string;
    themeConfig: Record<string, unknown>;
  };
  locale: string;
  isRTL: boolean;
}

type Hero = {
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
};

type FeaturedProduct = {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  image: { url: string; altText: string | null } | null;
  category: string;
};

type Category = {
  name: string;
  slug: string;
  productCount: number;
  image: { url: string; altText: string | null } | null;
};

type Promotion = {
  title: string;
  description: string;
  image: { url: string; altText: string | null } | null;
  link: string;
};

interface ThemeEcommerceHome {
  hero?: Hero;
  featured_products?: FeaturedProduct[];
  categories?: Category[];
  promotions?: Promotion[];
}

export function Home({ page, site, locale, isRTL }: HomeProps) {
  const group = (page?.fields?.theme_ecommerce_home as ThemeEcommerceHome) ?? {};
  const hero = group.hero || {
    title: 'Premium Products for Everyone',
    subtitle: 'Discover our curated collection of quality products at great prices.',
    ctaText: 'Shop Now',
    ctaLink: '/shop',
  };

  const featuredProducts = group.featured_products || [];
  const categories = group.categories || [];
  const promotions = group.promotions || [];

  return (
    <main className="flex-1">
      <section className="store-hero py-20 sm:py-28">
        <div className="store-shell grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-accent-foreground">
              New season
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              {hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-primary-foreground/80">
              {hero.subtitle}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={hero.ctaLink} className="btn-accent px-7 py-3.5">
                {hero.ctaText} <span aria-hidden="true">→</span>
              </Link>
              <Link
                to="/shop"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary-foreground/30 px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-foreground/10"
              >
                Browse catalog
              </Link>
            </div>
          </div>
          <div className="hidden rounded-3xl border border-primary-foreground/15 bg-primary-foreground/10 p-6 backdrop-blur lg:block">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-primary-foreground/10 p-5">
                <p className="text-3xl font-extrabold">24h</p>
                <p className="mt-1 text-xs uppercase tracking-wider text-primary-foreground/70">Fast dispatch</p>
              </div>
              <div className="rounded-2xl bg-accent p-5 text-accent-foreground">
                <p className="text-3xl font-extrabold">30d</p>
                <p className="mt-1 text-xs uppercase tracking-wider">Easy returns</p>
              </div>
              <div className="col-span-2 rounded-2xl bg-primary-foreground/10 p-5">
                <p className="text-sm font-semibold">Curated quality</p>
                <p className="mt-1 text-xs text-primary-foreground/70">Every product checked before it ships.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-card py-6">
        <div className="store-shell grid gap-4 sm:grid-cols-3">
          <div className="trust-item">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">✓</span>
            <div>
              <p className="font-semibold">Free shipping</p>
              <p className="text-xs text-muted-foreground">On orders over $80</p>
            </div>
          </div>
          <div className="trust-item">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">↺</span>
            <div>
              <p className="font-semibold">30-day returns</p>
              <p className="text-xs text-muted-foreground">No questions asked</p>
            </div>
          </div>
          <div className="trust-item">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">🔒</span>
            <div>
              <p className="font-semibold">Secure checkout</p>
              <p className="text-xs text-muted-foreground">Encrypted payments</p>
            </div>
          </div>
        </div>
      </section>

      {promotions.length > 0 && (
        <section className="bg-muted/60 py-16">
          <div className="store-shell">
            <div className="mb-8">
              <p className="store-kicker text-primary">Offers</p>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Featured promotions</h2>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {promotions.map((promo, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-lg"
                >
                  {promo.image?.url ? (
                    <img
                      src={promo.image.url}
                      alt={promo.image.altText ?? ''}
                      className="mb-4 h-44 w-full rounded-xl object-cover"
                    />
                  ) : null}
                  <span className="category-chip">Limited offer</span>
                  <h3 className="mt-3 text-xl font-bold">{promo.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{promo.description}</p>
                  <a
                    href={promo.link}
                    className="mt-4 inline-flex text-sm font-bold text-primary hover:underline"
                  >
                    Shop now →
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-16 sm:py-20">
        <div className="store-shell">
          <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="store-kicker text-primary">Best sellers</p>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Featured products</h2>
              <p className="mt-2 text-sm text-muted-foreground">Our most loved picks this week</p>
            </div>
            <Link to="/shop" className="text-sm font-bold text-primary hover:underline">
              View all products →
            </Link>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <article key={product.id} className="product-card">
                <div className="product-media">
                  {product.image?.url ? (
                    <img
                      src={product.image.url}
                      alt={product.image.altText ?? ''}
                    />
                  ) : null}
                </div>
                <span className="category-chip mb-2 self-start">{product.category}</span>
                <Link to={`/shop/${product.slug}`}>
                  <h3 className="text-lg font-bold leading-tight transition-colors hover:text-primary">
                    {product.name}
                  </h3>
                </Link>
                <div className="mt-3 flex items-center justify-between">
                  <p className="price-tag">{formatPrice(product.price)}</p>
                  <button className="btn-primary px-3 py-2 text-xs">
                    Add to cart
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="border-t border-border bg-muted/40 py-16 sm:py-20">
          <div className="store-shell">
            <div className="mb-10 text-center">
              <p className="store-kicker text-primary">Browse</p>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Shop by category</h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {categories.map((cat) => (
                <article key={cat.slug} className="category-tile">
                  {cat.image?.url ? (
                    <img
                      src={cat.image.url}
                      alt={cat.image.altText ?? ''}
                      className="mb-4 h-16 w-16 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-xl font-extrabold text-primary">
                      {cat.name.charAt(0)}
                    </span>
                  )}
                  <h3 className="text-lg font-bold">{cat.name}</h3>
                  <p className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                    {cat.productCount} products
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
