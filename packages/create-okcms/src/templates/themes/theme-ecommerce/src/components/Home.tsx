import { Link } from 'react-router-dom';
import { cn, formatPrice } from '../lib/utils';

interface HomeProps {
  page: {
    body: {
      hero?: {
        title: string;
        subtitle: string;
        ctaText: string;
        ctaLink: string;
      };
      featuredProducts?: Array<{
        id: string;
        name: string;
        slug: string;
        description: string;
        price: number;
        image: { url: string; altText: string | null } | null;
        category: string;
      }>;
      categories?: Array<{
        name: string;
        slug: string;
        productCount: number;
        image: { url: string; altText: string | null } | null;
      }>;
      promotions?: Array<{
        title: string;
        description: string;
        image: { url: string; altText: string | null } | null;
        link: string;
      }>;
    };
  } | null;
  site: {
    title: string;
    themeConfig: Record<string, unknown>;
  };
  locale: string;
  isRTL: boolean;
}

export function Home({ page, site, locale, isRTL }: HomeProps) {
  const hero = page?.body?.hero || {
    title: 'Premium Products for Everyone',
    subtitle: 'Discover our curated collection of quality products at great prices.',
    ctaText: 'Shop Now',
    ctaLink: '/shop',
  };

  const featuredProducts = page?.body?.featuredProducts || [];
  const categories = page?.body?.categories || [];
  const promotions = page?.body?.promotions || [];

  return (
    <main className="flex-1">
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center max-w-4xl">
          <h1 className="text-5xl md:text-7xl font-bold mb-6">{hero.title}</h1>
          <p className="text-lg md:text-xl mb-10 max-w-2xl mx-auto opacity-90">
            {hero.subtitle}
          </p>
          <a
            href={hero.ctaLink}
            className="inline-flex items-center gap-2 px-8 py-4 bg-primary-foreground text-primary rounded-lg font-medium hover:bg-primary-foreground/90 transition-colors"
          >
            {hero.ctaText} <span className="text-sm">→</span>
          </a>
        </div>
      </section>

      {promotions.length > 0 && (
        <section className="py-16 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-3 gap-6">
              {promotions.map((promo, i) => (
                <div
                  key={i}
                  className="rounded-xl p-8 bg-white dark:bg-gray-900 overflow-hidden"
                >
                  {promo.image?.url ? (
                    <img
                      src={promo.image.url}
                      alt={promo.image.altText ?? ''}
                      className="w-full h-48 object-cover mb-4"
                    />
                  ) : null}
                  <h3 className="text-xl font-bold mb-2">{promo.title}</h3>
                  <p className="text-muted-foreground mb-4">{promo.description}</p>
                  <a
                    href={promo.link}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Shop →
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-end mb-10">
            <div>
              <h2 className="text-3xl font-bold">Featured Products</h2>
              <p className="text-muted-foreground mt-2">Our best sellers</p>
            </div>
            <Link href="/shop" className="text-sm font-medium text-primary hover:underline">
              View all products →
            </Link>
          </div>

          <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
            {featuredProducts.map((product) => (
              <article
                key={product.id}
                className="product-card"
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
                <Link href={`/shop/${product.slug}`}>
                  <h3 className="text-lg font-bold mb-2 group-hover:text-primary transition-colors">
                    {product.name}
                  </h3>
                </Link>
                <p className="text-primary font-bold">{formatPrice(product.price)}</p>
                <button className="mt-4 w-full px-4 py-2 bg-primary text-primary-foreground rounded text-sm font-medium hover:bg-primary/90 transition-colors">
                  Add to Cart
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="py-16 bg-white dark:bg-gray-900">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold mb-10 text-center">Shop by Category</h2>
            <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
              {categories.map((cat) => (
                <article
                  key={cat.slug}
                  className="aspect-square border rounded-lg p-6 bg-white dark:bg-gray-900 overflow-hidden flex flex-col justify-center items-center text-center hover:border-primary/30 transition-colors group"
                >
                  {cat.image?.url ? (
                    <img
                      src={cat.image.url}
                      alt={cat.image.altText ?? ''}
                      className="w-16 h-16 object-cover mb-4 group-hover:scale-110 transition-transform duration-200"
                    />
                  ) : null}
                  <h3 className="text-lg font-bold">{cat.name}</h3>
                  <p className="text-xs text-muted-foreground mt-2">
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
