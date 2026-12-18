import { Link } from 'react-router-dom';
import { formatDate } from '../lib/utils';

interface HomeProps {
  page: {
    body: {
      hero?: {
        title: string;
        subtitle: string;
        ctaText: string;
        ctaLink: string;
      };
      featuredPosts?: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string;
        featuredImage: { url: string; altText: string | null } | null;
        publishedAt: string;
        author: { name: string | null };
        readingTime?: string;
        series?: { name: string; slug: string };
      }>;
      recentPosts?: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string;
        publishedAt: string;
        author: { name: string | null };
        featuredImage?: { url: string; altText: string | null } | null;
        readingTime?: string;
      }>;
      categories?: Array<{
        name: string;
        slug: string;
        postCount: number;
      }>;
      series?: Array<{
        name: string;
        slug: string;
        description: string;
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
    title: 'Stories that matter',
    subtitle: 'An editorial blog built with OkCMS — thoughtful writing, clean design, and editorial excellence.',
    ctaText: 'Explore Articles',
    ctaLink: '/blog',
  };

  const featuredPosts = page?.body?.featuredPosts || [];
  const recentPosts = page?.body?.recentPosts || [];
  const categories = page?.body?.categories || [];
  const series = page?.body?.series || [];

  return (
    <main className="flex-1">
      <section className="editorial-hero py-20 sm:py-28">
        <div className="editorial-shell max-w-4xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-sm border border-background/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-background/80">
            Featured series
          </div>
          <h1 className="font-serif text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
            {hero.title}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-background/75 sm:text-xl">
            {hero.subtitle}
          </p>
          <Link
            to={hero.ctaLink}
            className="mt-10 inline-flex items-center gap-2 rounded-sm bg-primary px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {hero.ctaText} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="editorial-shell">
          <div className="mb-10 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="editorial-kicker">Dispatches</p>
              <h2 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">Featured stories</h2>
            </div>
            <Link
              to="/series"
              className="text-xs font-semibold uppercase tracking-[0.16em] text-primary hover:underline"
            >
              All series →
            </Link>
          </div>

          <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {featuredPosts.map((post) => (
              <article key={post.id} className="article-card">
                {post.series && (
                  <div className="series-badge mb-4 self-start">
                    {post.series.name}
                  </div>
                )}
                <time className="article-meta mb-2" dateTime={post.publishedAt}>
                  {formatDate(post.publishedAt)}
                </time>
                <Link to={`/blog/${post.slug}`} className="block">
                  <h3 className="article-title">{post.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground line-clamp-3">
                    {post.excerpt}
                  </p>
                  <div className="article-meta mt-5">
                    <span>{post.author.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.readingTime ?? '5 min read'}</span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card/60 py-16 sm:py-20">
        <div className="editorial-shell">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="editorial-kicker">Latest</p>
              <h2 className="mt-2 font-serif text-3xl font-bold">Recent articles</h2>
            </div>
            <Link
              to="/blog"
              className="text-xs font-semibold uppercase tracking-[0.16em] text-primary hover:underline"
            >
              Browse all →
            </Link>
          </div>

          <div className="divide-y divide-border">
            {recentPosts.map((post) => (
              <article key={post.id} className="flex flex-col gap-5 py-7 sm:flex-row sm:items-start">
                <div className="h-28 w-full flex-shrink-0 overflow-hidden rounded-sm bg-muted sm:w-40">
                  {post.featuredImage?.url ? (
                    <img
                      src={post.featuredImage.url}
                      alt={post.featuredImage.altText ?? ''}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <time className="article-meta mb-2 block" dateTime={post.publishedAt}>
                    {formatDate(post.publishedAt)}
                  </time>
                  <Link
                    to={`/blog/${post.slug}`}
                    className="block font-serif text-2xl font-bold leading-tight text-foreground transition-colors hover:text-primary"
                  >
                    {post.title}
                  </Link>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground line-clamp-2">
                    {post.excerpt}
                  </p>
                  <div className="article-meta mt-3">
                    <span>{post.author.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.readingTime ?? '5 min read'}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="py-16 sm:py-20">
          <div className="editorial-shell">
            <div className="mb-8">
              <p className="editorial-kicker">Index</p>
              <h2 className="mt-2 font-serif text-3xl font-bold">Explore by category</h2>
            </div>
            <div className="grid gap-x-10 md:grid-cols-2">
              {categories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/blog/category/${cat.slug}`}
                  className="category-tile"
                >
                  <span className="font-serif text-2xl font-bold">{cat.name}</span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    {cat.postCount} posts
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {series.length > 0 && (
        <section className="border-t border-border py-16 sm:py-20">
          <div className="editorial-shell">
            <div className="mb-8">
              <p className="editorial-kicker">Collections</p>
              <h2 className="mt-2 font-serif text-3xl font-bold">Series</h2>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {series.map((s) => (
                <article key={s.slug} className="border border-border bg-card p-6">
                  <h3 className="font-serif text-xl font-bold">{s.name}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground line-clamp-3">
                    {s.description}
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
