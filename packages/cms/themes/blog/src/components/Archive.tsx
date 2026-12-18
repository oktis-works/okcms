import { Link } from 'react-router-dom';
import { formatDate } from '../lib/utils';

interface ArchiveProps {
  page: {
    body: {
      posts?: Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string;
        featuredImage: { url: string; altText: string | null } | null;
        publishedAt: string;
        author: { name: string | null };
      }>;
      pagination?: {
        currentPage: number;
        totalPages: number;
        totalItems: number;
      };
      archiveTitle?: string;
    };
  } | null;
  site: { title: string };
  locale: string;
  isRTL: boolean;
}

export function Archive({ page, locale, isRTL }: ArchiveProps) {
  const posts = page?.body?.posts || [];
  const pagination = page?.body?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: posts.length,
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-10">
        <h1 className="text-4xl font-serif font-bold">{page?.body?.archiveTitle || 'Archive'}</h1>
        <p className="text-muted-foreground mt-2">
          {pagination.totalItems} articles found
        </p>
      </header>

      <div className="space-y-8">
        {posts.map((post) => (
          <article key={post.id} className="article-card">
            <div className="flex flex-col md:flex-row gap-8">
              <div className="flex-shrink-0 w-48 h-40 rounded-lg bg-muted overflow-hidden mb-4 md:mb-0">
                {post.featuredImage?.url ? (
                  <img
                    src={post.featuredImage.url}
                    alt={post.featuredImage.altText ?? ''}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div>
                <time className="text-xs text-muted-foreground mb-2 block font-light tracking-widest uppercase">
                  {formatDate(post.publishedAt)}
                </time>
                <Link to={`/blog/${post.slug}`} className="block">
                  <h2 className="text-2xl font-serif font-bold mb-2 group-hover:text-primary transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-muted-foreground line-clamp-3">{post.excerpt}</p>
                  <div className="mt-4 flex items-center gap-3">
                    <span className="text-xs font-medium">{post.author.name}</span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs text-muted-foreground">5 min read</span>
                  </div>
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {pagination.totalPages > 1 && (
        <nav className="mt-12 flex justify-center gap-2">
          {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
            <a
              key={p}
              href={`/archive?page=${p}`}
              className={`px-4 py-2 rounded ${
                p === pagination.currentPage
                  ? 'bg-primary text-primary-foreground'
                  : 'border text-muted-foreground hover:bg-muted'
              }`}
            >
              {p}
            </a>
          ))}
        </nav>
      )}
    </main>
  );
}
