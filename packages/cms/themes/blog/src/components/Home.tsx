import { Link } from 'react-router-dom';
import { cn, formatDate, readingTime } from '../lib/utils';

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
      <section className="py-24 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center max-w-4xl">
          <div className="series-badge mb-6">
            Featured Series
          </div>
          <h1 className="text-5xl md:text-7xl font-serif font-bold mb-6 leading-tight">
            {hero.title}
          </h1>
          <p className="text-lg md:text-xl mb-10 max-w-2xl mx-auto opacity-90 font-light">
            {hero.subtitle}
          </p>
          <a
            href={hero.ctaLink}
            className="inline-flex items-center gap-2 px-8 py-4 bg-primary-foreground text-primary rounded-full font-medium hover:bg-primary-foreground/90 transition-colors"
          >
            {hero.ctaText} <span className="text-sm">→</span>
          </a>
        </div>
      </section>

      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-end mb-10">
            <div>
              <h2 className="text-3xl font-serif font-bold">Featured</h2>
              <p className="text-muted-foreground mt-2">Our best editorial pieces</p>
            </div>
            <Link
              to="/series"
              className="text-sm font-medium text-primary hover:underline"
            >
              All series →
            </Link>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredPosts.map((post, i) => (
              <article key={post.id} className="article-card group">
                {post.series && (
                  <div className="series-badge mb-4">
                    {post.series.name}
                  </div>
                )}
                <time className="text-xs text-muted-foreground mb-2 block">
                  {formatDate(post.publishedAt)}
                </time>
                <Link
                  to={`/blog/${post.slug}`}
                  className="block"
                >
                  <h2 className="article-title">{post.title}</h2>
                  <p className="text-muted-foreground line-clamp-2">{post.excerpt}</p>
                  <div className="article-meta mt-4">
                    <span>{post.author.name}</span>
                    <span>·</span>
                    <span>{post.readingTime}</span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-end mb-8">
            <div>
              <h2 className="text-2xl font-serif font-bold">Latest Articles</h2>
              <p className="text-muted-foreground mt-2">Recent publications</p>
            </div>
            <Link
              to="/blog"
              className="text-sm font-medium text-primary hover:underline"
            >
              Browse all →
            </Link>
          </div>

          <div className="space-y-6">
            {recentPosts.map((post) => (
              <article key={post.id} className="flex gap-6 items-start">
                <div className="flex-shrink-0 w-24 h-24 bg-muted rounded-lg overflow-hidden">
                  {post.featuredImage?.url ? (
                    <img
                      src={post.featuredImage.url}
                      alt={post.featuredImage.altText ?? ''}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div>
                  <time className="text-xs text-muted-foreground mb-1 block">
                    {formatDate(post.publishedAt)}
                  </time>
                  <Link
                    to={`/blog/${post.slug}`}
                    className="text-xl font-serif font-bold text-foreground group-hover:text-primary transition-colors block mb-2"
                  >
                    {post.title}
                  </Link>
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium">{post.author.name}</span>
                    <span className="text-xs text-muted-foreground">· {post.readingTime ?? '5 min read'}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="py-16 bg-background">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl font-serif font-bold mb-8 text-center">Explore by Category</h2>
            <div className="grid md:grid-cols-3 gap-6">
              {categories.map((cat) => (
                <article
                  key={cat.slug}
                  className="border rounded-xl p-6 bg-white dark:bg-gray-900 text-center hover:border-primary/30 transition-colors"
                >
                  <h3 className="text-lg font-serif font-bold">{cat.name}</h3>
                  <p className="text-xs text-muted-foreground mt-2">
                    {cat.postCount} posts
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {series.length > 0 && (
        <section className="py-16 bg-muted/50">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl font-serif font-bold mb-8 text-center">Series</h2>
            <div className="grid md:grid-cols-3 gap-6">
              {series.map((s) => (
                <article key={s.slug} className="border rounded-xl p-6 bg-white dark:bg-gray-900 text-center">
                  <h3 className="text-lg font-serif font-bold">{s.name}</h3>
                  <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{s.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
