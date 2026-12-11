import { ArrowLeft } from 'lucide-react';
import { formatDate } from '../lib/utils';
import { cn } from '../lib/utils';
import { BlocksArea } from './BlocksArea';

interface PageProps {
  page: {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    body: Record<string, unknown>;
    status: string;
    seo: Record<string, unknown>;
    featuredImage: { url: string; altText: string | null } | null;
    contentType: { slug: string; name: string };
    author: { name: string | null };
    publishedAt: string | null;
    terms: Array<{ name: string; slug: string; taxonomy: { slug: string } }>;
  } | null;
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
  locale: string;
  isRTL: boolean;
}

export function Page({ page, blocks, locale, isRTL }: PageProps) {
  if (!page) return <NotFound />;

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <a 
          href="/" 
          className={cn('inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4', isRTL && 'flex-row-reverse')}
        >
          <ArrowLeft className={cn('h-4 w-4', isRTL && 'rotate-180')} />
          <span>Início</span>
        </a>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{page.title}</h1>
        
        {page.excerpt && (
          <p className="mt-4 text-lg text-muted-foreground">{page.excerpt}</p>
        )}

        {page.featuredImage && (
          <div className="mt-8 rounded-xl overflow-hidden">
            <img 
              src={page.featuredImage.url} 
              alt={page.featuredImage.altText || page.title}
              className="w-full h-auto"
            />
          </div>
        )}
      </header>

      <div className="prose prose-lg dark:prose-invert max-w-none">
        <div className="space-y-6">
          {renderFlexibleContent(page.body)}
        </div>
      </div>

      {/* Blocks */}
      <BlocksArea blocks={blocks} />
    </article>
  );
}

function renderFlexibleContent(body: Record<string, unknown>): React.ReactNode {
  if (Object.keys(body).length === 0) return null;
  
  return (
    <div className="text-sm text-muted-foreground">
      <p>Conteúdo: {JSON.stringify(body, null, 2)}</p>
    </div>
  );
}

function NotFound() {
  return (
    <div className="flex h-[60vh] items-center justify-center text-center">
      <h1 className="text-6xl font-bold">404</h1>
      <p className="mt-4 text-xl text-muted-foreground">Página não encontrada</p>
    </div>
  );
}