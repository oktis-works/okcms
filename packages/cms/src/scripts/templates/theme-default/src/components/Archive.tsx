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
      <header className="mb-8">
        <h1 className="text-3xl font-bold">{page?.body?.archiveTitle || 'Archive'}</h1>
        <p className="text-muted-foreground">
          {pagination.totalItems} items found
        </p>
      </header>

      <div className="space-y-6">
        {posts.map((post) => (
          <article
            key={post.id}
            className="border rounded-lg p-6 bg-white dark:bg-gray-900 hover:border-primary/30 transition-colors"
          >
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-shrink-0">
                <time className="text-xs text-muted-foreground block mb-2">
                  {formatDate(post.publishedAt)}
                </time>
                <h3 className="text-xl font-bold">{post.title}</h3>
                <p className="text-muted-foreground">{post.excerpt}</p>
                <a
                  href={`/blog/${post.slug}`}
                  className="text-sm font-medium text-primary hover:underline mt-2 inline-block"
                >
                  Read more →
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>

      {pagination.totalPages > 1 && (
        <nav className="mt-8 flex justify-center gap-2">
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
