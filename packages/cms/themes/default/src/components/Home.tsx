import { ArrowRight, Sparkles, Zap, Globe, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';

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
  backgroundImage?: string;
};

type Feature = {
  icon: string;
  title: string;
  description: string;
};

type HomePost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  featuredImage: { url: string; altText: string | null } | null;
  publishedAt: string;
  author: { name: string | null };
};

interface ThemeDefaultHome {
  hero?: Hero;
  features?: Feature[];
  posts?: HomePost[];
}

export function Home({ page, locale, isRTL }: HomeProps) {
  const group = (page?.fields?.theme_default_home as ThemeDefaultHome) ?? {};
  const hero = group.hero || {
    title: 'The modern platform for content and digital teams',
    subtitle: 'Launch fast, publish everywhere and keep full control of your content with SSR themes, plugins and native i18n.',
    ctaText: 'Get started',
    ctaLink: '/docs',
  };

  const features = group.features || [
    { icon: 'Sparkles', title: 'Modern admin', description: 'A fast React admin with structured fields, media library and workflow tools.' },
    { icon: 'Zap', title: 'SSR themes', description: 'The same theme code runs in dev with HMR and in production with prebuilt bundles.' },
    { icon: 'Globe', title: 'Native i18n', description: '14 locales including RTL support, with locale-aware URLs and content.' },
    { icon: 'Shield', title: 'Plugin system', description: 'Extend routes, admin pages and field types without forking the core.' },
  ];

  const posts = group.posts || [];

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section
        className={cn(
          'institutional-hero relative flex min-h-[72vh] items-center justify-center overflow-hidden border-b border-border',
          hero.backgroundImage && 'bg-cover bg-center'
        )}
        style={hero.backgroundImage ? { backgroundImage: `url(${hero.backgroundImage})` } : undefined}
      >
        {hero.backgroundImage && (
          <div className="absolute inset-0 bg-black/50" aria-hidden="true" />
        )}
        <div className="relative z-10 mx-auto max-w-5xl px-4 py-24 text-center sm:px-6 lg:px-8">
          <span className={cn(
            'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]',
            hero.backgroundImage
              ? 'border-white/30 text-white'
              : 'border-primary/20 bg-primary/10 text-primary'
          )}>
            Content platform
          </span>
          <h1 className={cn(
            'mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl',
            hero.backgroundImage ? 'text-white' : 'text-foreground'
          )}>
            {hero.title}
          </h1>
          <p className={cn(
            'mx-auto mt-6 max-w-3xl text-lg leading-8 sm:text-xl',
            hero.backgroundImage ? 'text-white/90' : 'text-muted-foreground'
          )}>
            {hero.subtitle}
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={hero.ctaLink}
              className={cn(
                hero.backgroundImage
                  ? 'inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-white/90'
                  : 'btn-primary px-7 py-3.5'
              )}
            >
              {hero.ctaText}
              <ArrowRight className={cn('h-4 w-4', isRTL && 'rotate-180')} />
            </Link>
            <Link
              to="/github"
              className={cn(
                hero.backgroundImage
                  ? 'inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10'
                  : 'btn-outline px-7 py-3.5'
              )}
            >
              View on GitHub
            </Link>
          </div>

          <div className={cn(
            'mx-auto mt-14 grid max-w-2xl grid-cols-3 gap-4 border-t pt-8',
            hero.backgroundImage ? 'border-white/20 text-white' : 'border-border'
          )}>
            <div>
              <p className="text-2xl font-extrabold sm:text-3xl">SSR</p>
              <p className={cn('mt-1 text-xs uppercase tracking-wider', hero.backgroundImage ? 'text-white/70' : 'text-muted-foreground')}>Dual mode</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold sm:text-3xl">14</p>
              <p className={cn('mt-1 text-xs uppercase tracking-wider', hero.backgroundImage ? 'text-white/70' : 'text-muted-foreground')}>Locales</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold sm:text-3xl">100%</p>
              <p className={cn('mt-1 text-xs uppercase tracking-wider', hero.backgroundImage ? 'text-white/70' : 'text-muted-foreground')}>TypeScript</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <p className="section-kicker">Platform</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Everything your team needs</h2>
            <p className="mt-4 text-lg leading-8 text-muted-foreground">
              Powerful tools to create, publish and scale without unnecessary complexity.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => {
              const icons = { Sparkles, Zap, Globe, Shield };
              const Icon = icons[feature.icon as keyof typeof icons] || Sparkles;
              return (
                <div key={index} className="feature-card">
                  <div className="icon-tile">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="mb-2 text-lg font-bold">{feature.title}</h3>
                  <p className="text-sm leading-6 text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Latest Posts */}
      {posts.length > 0 && (
        <section className="border-t border-border bg-muted/40 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="section-kicker">Insights</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Recent posts</h2>
                <p className="mt-2 text-muted-foreground">Latest updates from the team</p>
              </div>
              <Link to="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
                View all
                <ArrowRight className={cn('h-4 w-4', isRTL && 'rotate-180')} />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.slice(0, 6).map(post => (
                <article key={post.id} className="post-card">
                  {post.featuredImage && (
                    <Link to={`/blog/${post.slug}`} className="block aspect-video overflow-hidden">
                      <img
                        src={post.featuredImage.url}
                        alt={post.featuredImage.altText || post.title}
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                    </Link>
                  )}
                  <div className="p-6">
                    <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                      <time dateTime={post.publishedAt}>
                        {new Date(post.publishedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}
                      </time>
                      {post.author?.name && (
                        <>
                          <span>·</span>
                          <span>{post.author.name}</span>
                        </>
                      )}
                    </div>
                    <Link to={`/blog/${post.slug}`}>
                      <h3 className="mb-2 text-xl font-bold line-clamp-2 transition-colors hover:text-primary">{post.title}</h3>
                    </Link>
                    <p className="text-sm leading-6 text-muted-foreground line-clamp-3">{post.excerpt}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
