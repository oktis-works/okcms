import { ArrowLeft, Tag, Calendar, User, Clock } from 'lucide-react';

import { cn } from '../lib/utils';
import { BlocksArea } from './BlocksArea';
import { MetaFields } from '../lib/renderMetaFields';
import { BlockRenderer } from './BlockRenderer';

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
    fields: Record<string, unknown>;
  } | null;
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
  locale: string;
  isRTL: boolean;
}

export function Page({ page, blocks, isRTL }: PageProps) {
  if (!page) return <NotFound />;

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <a
          href="/"
          className={cn('inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4', isRTL && 'flex-row-reverse')}
        >
          <ArrowLeft className={cn('h-4 w-4', isRTL && 'rotate-180')} />
          <span>Home</span>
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

        <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            {page.author?.name || 'Unknown'}
          </span>
          {page.publishedAt && (
            <time className="flex items-center gap-1" dateTime={page.publishedAt}>
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {new Date(page.publishedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
            </time>
          )}
          {page.contentType && (
            <a href={`/${page.contentType.slug}`} className="flex items-center gap-1 hover:text-foreground">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              {page.contentType.name}
            </a>
          )}
        </div>

        {page.terms.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {page.terms.map((term) => (
              <a
                key={term.slug}
                href={`/${term.taxonomy.slug}/${term.slug}`}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full hover:bg-primary/20"
              >
                {term.name}
              </a>
            ))}
          </div>
        )}

      </header>

      {/* Dynamic Fields (Meta) */}
      {page.fields && Object.keys(page.fields).length > 0 && (
        <section className="mb-12 p-6 bg-muted/30 rounded-xl border" aria-labelledby="meta-heading">
          <h2 id="meta-heading" className="sr-only">Additional Information</h2>
          <MetaFields fields={page.fields} skipKeys={['seo', 'internal']} />
        </section>
      )}

      {/* Flexible Content (Body) */}
      {Object.keys(page.body).length > 0 && (
        <div className="prose prose-lg dark:prose-invert max-w-none mb-12">
          <div className="space-y-6">
            {renderFlexibleContent(page.body)}
          </div>
        </div>
      )}

      {/* Blocks */}
      <BlocksArea blocks={blocks} />

      {/* Additional Meta Fields Table (for detailed view) */}
      {page.fields && Object.keys(page.fields).length > 0 && (
        <section className="mt-12 pt-8 border-t" aria-labelledby="details-heading">
          <h2 id="details-heading" className="text-2xl font-bold mb-6">Details</h2>
          <MetaFieldsTable fields={page.fields} skipKeys={['seo', 'internal']} />
        </section>
      )}
    </article>
  );
}

function renderFlexibleContent(body: Record<string, unknown>): React.ReactNode {
  if (Object.keys(body).length === 0) return null;

  // If body has blocks, render them
  if (body.blocks && Array.isArray(body.blocks)) {
    return (
      <div className="space-y-8">
        {body.blocks.map((block: Record<string, unknown>, i: number) => (
          <BlockRenderer key={i} block={block as { id: string; name: string; type: string; content: Record<string, unknown> }} />
        ))}
      </div>
    );
  }

  // Fallback: render as JSON for debugging
  return (
    <div className="text-sm text-muted-foreground">
      <pre className="bg-muted p-4 rounded overflow-auto">{JSON.stringify(body, null, 2)}</pre>
    </div>
  );
}

function NotFound() {
  return (
    <div className="flex h-[60vh] items-center justify-center text-center">
      <h1 className="text-6xl font-bold">404</h1>
      <p className="mt-4 text-xl text-muted-foreground">Page not found</p>
    </div>
  );
}