import { Calendar, User, Tag, Clock, ArrowLeft } from 'lucide-react';
import { formatDate } from '../lib/utils';
import { cn } from '../lib/utils';
import { BlocksArea } from './BlocksArea';
import { MetaFields, MetaFieldsTable } from '../lib/renderMetaFields';
import { BlockRenderer } from './BlockRenderer';

interface PostProps {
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
    author: { name: string | null; avatarUrl: string | null };
    publishedAt: string | null;
    terms: Array<{ name: string; slug: string; taxonomy: { slug: string } }>;
    fields: Record<string, unknown>;
  } | null;
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
  locale: string;
  isRTL: boolean;
}

export function Post({ page, blocks, locale, isRTL }: PostProps) {
  if (!page) return <NotFound />;

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <a
          href={`/${page.contentType.slug}`}
          className={cn('inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4', isRTL && 'flex-row-reverse')}
        >
          <ArrowLeft className={cn('h-4 w-4', isRTL && 'rotate-180')} />
          <span>{page.contentType.name}</span>
        </a>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">{page.title}</h1>

        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-6">
          {page.author?.name && (
            <div className="flex items-center gap-1">
              <User className="h-4 w-4" aria-hidden="true" />
              <span>{page.author.name}</span>
            </div>
          )}
          {page.publishedAt && (
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <time dateTime={page.publishedAt}>{formatDate(page.publishedAt, locale)}</time>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{Math.ceil((page.excerpt?.length || page.title.length) / 200)} min de leitura</span>
          </div>
        </div>

        {page.terms.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {page.terms.map(term => (
              <a
                key={term.id}
                href={`/${term.taxonomy.slug}/${term.slug}`}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full hover:bg-primary/20"
              >
                <Tag className="h-3 w-3" aria-hidden="true" />
                {term.name}
              </a>
            ))}
          </div>
        )}

        {page.featuredImage && (
          <div className="rounded-xl overflow-hidden mb-8 aspect-video">
            <img
              src={page.featuredImage.url}
              alt={page.featuredImage.altText || page.title}
              className="w-full h-full object-cover"
            />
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

      <div className="prose prose-lg dark:prose-invert max-w-none">
        {/* Body content */}
        <div className="space-y-6">
          {page.excerpt && (
            <p className="lead text-muted-foreground">{page.excerpt}</p>
          )}

          {/* Render flexible content from page.body */}
          {renderFlexibleContent(page.body)}
        </div>
      </div>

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

function humanizeKey(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function renderFlexibleContent(body: Record<string, unknown>): React.ReactNode {
  const entries = Object.entries(body).filter(
    ([, value]) => value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)
  );
  if (entries.length === 0) return null;

  return (
    <div className="space-y-8">
      {entries.map(([key, value]) => (
        <section key={key} className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight">{humanizeKey(key)}</h2>
          {renderFieldValue(value)}
        </section>
      ))}
    </div>
  );
}

function renderFieldValue(value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'string') {
    // Rich text fields store HTML produced by the editor.
    return /<[a-z][\s\S]*>/i.test(value) ? (
      <div className="prose prose-lg dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: value }} />
    ) : (
      <p>{value}</p>
    );
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return <p>{String(value)}</p>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    const isGallery = value.every(
      (item) => item !== null && typeof item === 'object' && typeof (item as Record<string, unknown>).url === 'string'
    );

    if (isGallery) {
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {value.map((item, index) => (
            <div key={index}>{renderFieldValue(item)}</div>
          ))}
        </div>
      );
    }

    return (
      <ul className="list-disc pl-6 space-y-2">
        {value.map((item, index) => (
          <li key={index}>{renderFieldValue(item)}</li>
        ))}
      </ul>
    );
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;

    if (typeof record.url === 'string') {
      return (
        <img
          src={record.url}
          alt={typeof record.alt === 'string' ? record.alt : ''}
          className="rounded-lg w-full h-auto"
        />
      );
    }

    const entries = Object.entries(record).filter(
      ([, item]) => item !== null && item !== undefined && item !== ''
    );
    if (entries.length === 0) return null;

    return (
      <dl className="grid gap-3 sm:grid-cols-2">
        {entries.map(([key, item]) => (
          <div key={key} className={typeof item === 'string' && /<[a-z][\s\S]*>/i.test(item) ? 'sm:col-span-2' : ''}>
            <dt className="text-sm font-medium text-muted-foreground">{humanizeKey(key)}</dt>
            <dd>{renderFieldValue(item)}</dd>
          </div>
        ))}
      </dl>
    );
  }

  return null;
}

function NotFound() {
  return (
    <div className="flex h-[60vh] items-center justify-center text-center">
      <h1 className="text-6xl font-bold">404</h1>
      <p className="mt-4 text-xl text-muted-foreground">Post not found</p>
    </div>
  );
}