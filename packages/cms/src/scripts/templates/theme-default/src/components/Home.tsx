import { cn } from '../lib/utils';
import { formatDate } from '../lib/utils';

interface HomeProps {
  page: {
    body: {
      hero?: {
        title: string;
        subtitle: string;
        ctaText: string;
        ctaLink: string;
        backgroundImage?: string;
      };
      features?: Array<{
        title: string;
        description: string;
        icon?: string;
      }>;
      posts?: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string;
        featuredImage: { url: string; altText: string | null } | null;
        publishedAt: string;
        author: { name: string | null };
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
    title: 'Welcome to OkCMS',
    subtitle: 'Institutional website built with OkCMS — modern, API-first, and developer friendly.',
    ctaText: 'Get Started',
    ctaLink: '/about',
  };

  const features = page?.body?.features || [
    {
      title: 'Modern Stack',
      description: 'Built with React, Tailwind, and TypeScript for a great developer experience.',
    },
    {
      title: 'API-First',
      description: 'Headless CMS with REST API ready for any frontend integration.',
    },
    {
      title: 'SSR Ready',
      description: 'Server-side rendering for excellent SEO and performance.',
    },
  ];

  const posts = page?.body?.posts || [];

  return (
    <main className="flex-1">
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-4xl md:text-6xl font-bold mb-4">{hero.title}</h1>
          <p className="text-lg md:text-xl mb-8 max-w-2xl mx-auto opacity-90">
            {hero.subtitle}
          </p>
          <a
            href={hero.ctaLink}
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary-foreground text-primary rounded-lg font-medium hover:bg-primary-foreground/90 transition-colors"
          >
            {hero.ctaText} <span className="text-sm">→</span>
          </a>
        </div>
      </section>

      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">Features</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <div
                key={i}
                className="p-6 border rounded-lg bg-muted/50 hover:bg-muted/100 transition-colors"
              >
                <h3 className="text-lg font-bold mb-2">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {posts.length > 0 && (
        <section className="py-16 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="flex justify-between items-end mb-8">
              <h2 className="text-2xl font-bold">Latest Posts</h2>
              <Link href="/blog" className="text-sm font-medium text-primary hover:underline">
                View all →
              </Link>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {posts.map((post) => (
                <article
                  key={post.id}
                  className="border rounded-lg p-6 bg-white dark:bg-gray-900 hover:border-primary/30 transition-colors"
                >
                  <time className="text-xs text-muted-foreground mb-2 block">
                    {formatDate(post.publishedAt)}
                  </time>
                  <h3 className="text-lg font-bold mb-2">{post.title}</h3>
                  <p className="text-muted-foreground mb-4 line-clamp-2">{post.excerpt}</p>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Read more →
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

import { Link } from 'react-router-dom';
