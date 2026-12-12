import { ArrowRight, CheckCircle, Sparkles, Zap, Globe, Shield } from 'lucide-react';
import { cn } from '../lib/utils';
import { BlocksArea } from './BlocksArea';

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
        icon: string;
        title: string;
        description: string;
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
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
  site: {
    title: string;
    themeConfig: Record<string, unknown>;
  };
  locale: string;
  isRTL: boolean;
}

export function Home({ page, blocks, site, locale, isRTL }: HomeProps) {
  const hero = page?.body?.hero as HomeProps['page']['body']['hero'] || {
    title: 'OkCMS — Headless CMS Moderno',
    subtitle: 'API-first, React Admin SPA, SSR Themes, Plugins, i18n com 14 locales e RTL. Feito para desenvolvedores.',
    ctaText: 'Começar agora',
    ctaLink: '/docs',
  };

  const features = page?.body?.features as HomeProps['page']['body']['features'] || [
    { icon: 'Sparkles', title: 'Admin SPA React', description: 'Interface moderna com Shadcn UI, Tailwind, TipTap editor e Field Types flexíveis.' },
    { icon: 'Zap', title: 'SSR Dual-Mode', description: 'Mesmo código no dev (Vite HMR) e produção (build estático + import dinâmico).' },
    { icon: 'Globe', title: 'i18n Nativo', description: '14 locales incluindo 3 RTL (árabe, hebraico, persa). CSS Logical Properties + Intl API.' },
    { icon: 'Shield', title: 'Sistema de Plugins', description: 'Arquitetura declarativa com admin bundles isolados, slots e Field Types customizados.' },
  ];

  const posts = page?.body?.posts as HomeProps['page']['body']['posts'] || [];

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section 
        className={cn(
          'relative flex min-h-[70vh] items-center justify-center overflow-hidden',
          hero.backgroundImage && 'bg-cover bg-center'
        )}
        style={hero.backgroundImage ? { backgroundImage: `url(${hero.backgroundImage})` } : undefined}
      >
        {hero.backgroundImage && (
          <div className="absolute inset-0 bg-black/50" aria-hidden="true" />
        )}
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 text-center">
          <h1 className={cn(
            'text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight',
            hero.backgroundImage ? 'text-white' : 'text-foreground'
          )}>
            {hero.title}
          </h1>
          <p className={cn(
            'mt-6 max-w-3xl mx-auto text-lg sm:text-xl',
            hero.backgroundImage ? 'text-white/90' : 'text-muted-foreground'
          )}>
            {hero.subtitle}
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <a
              href={hero.ctaLink}
              className={cn(
                'inline-flex items-center justify-center gap-2 rounded-lg px-8 py-3 text-lg font-medium transition-colors',
                hero.backgroundImage 
                  ? 'bg-white text-foreground hover:bg-white/90' 
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              )}
            >
              {hero.ctaText}
              <ArrowRight className={cn('h-5 w-5', isRTL && '-rotate-180')} />
            </a>
            <a
              href="/github"
              className={cn(
                'inline-flex items-center justify-center gap-2 rounded-lg border px-8 py-3 text-lg font-medium transition-colors',
                hero.backgroundImage 
                  ? 'border-white/30 text-white hover:bg-white/10' 
                  : 'border-border text-foreground hover:bg-accent'
              )}
            >
              Ver no GitHub
            </a>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Tudo que você precisa</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Funcionalidades poderosas para criar sites incríveis, sem complexidade desnecessária.
            </p>
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => {
              const Icon = { Sparkles, Zap, Globe, Shield }[feature.icon as keyof typeof feature] || Sparkles;
              return (
                <div key={index} className="rounded-xl border bg-background p-6 shadow-sm hover:shadow-md transition-shadow">
                  <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Latest Posts */}
      {posts.length > 0 && (
        <section className="py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-3xl font-bold">Posts Recentes</h2>
                <p className="text-muted-foreground">Últimas publicações do blog</p>
              </div>
              <a href="/blog" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                Ver todos
                <ArrowRight className={cn('h-4 w-4', isRTL && '-rotate-180')} />
              </a>
            </div>
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {posts.slice(0, 6).map(post => (
                <article key={post.id} className="rounded-xl border bg-background overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                  {post.featuredImage && (
                    <a href={`/blog/${post.slug}`} className="block aspect-video overflow-hidden">
                      <img 
                        src={post.featuredImage.url} 
                        alt={post.featuredImage.altText || post.title}
                        className="w-full h-full object-cover transition-transform hover:scale-105"
                      />
                    </a>
                  )}
                  <div className="p-6">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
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
                    <a href={`/blog/${post.slug}`}>
                      <h3 className="text-xl font-semibold mb-2 line-clamp-2">{post.title}</h3>
                    </a>
                    <p className="text-muted-foreground line-clamp-3">{post.excerpt}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Blocks */}
      <BlocksArea blocks={blocks} />
    </div>
  );
}