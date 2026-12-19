import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';

// Database mock (drizzle). `vi.hoisted` lets the `vi.mock` factories below see
// these values before the route module is imported.
const { mockDb, tableSymbols } = vi.hoisted(() => {
  const names = [
    'content',
    'contentTypes',
    'contentMeta',
    'contentRevisions',
    'contentTerms',
    'contentTypeTaxonomy',
    'taxonomies',
    'users',
    'webhooks',
    'previewTokens',
    'themes',
  ];
  const tableSymbols = Object.fromEntries(names.map((name) => [name, Symbol(name)]));
  const mockDb = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    query: {
      contentTypes: {
        findFirst: vi.fn(),
      },
    },
  };
  return { mockDb, tableSymbols };
});

vi.mock('../db', () => ({ db: mockDb }));
vi.mock('../db/schema', () => tableSymbols);
vi.mock('../utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));
vi.mock('../plugins/hooks', () => ({ emitHook: vi.fn() }));
vi.mock('../jobs', () => ({ queueJob: vi.fn() }));
vi.mock('../utils/notifications', () => ({ createNotification: vi.fn() }));
vi.mock('../utils/webhook-events', () => ({ fireWebhookEvent: vi.fn() }));
// The route only asks the query builder for a chain; the expressions themselves
// are not evaluated by these tests.
vi.mock('drizzle-orm', () => ({
  eq: vi.fn(() => ({})),
  and: vi.fn(() => ({})),
  or: vi.fn(() => ({})),
  like: vi.fn(() => ({})),
  desc: vi.fn(() => ({})),
  asc: vi.fn(() => ({})),
  count: vi.fn(() => ({})),
  sql: Object.assign(vi.fn(() => ({})), { raw: vi.fn() }),
}));

import { contentRoutes } from './content';

const app = new Hono();
app.use('*', async (c, next) => {
  c.set('user', {
    id: 'user-1',
    email: 'editor@example.com',
    name: 'Editor',
    avatarUrl: null,
    status: 'ACTIVE',
    locale: 'en',
    timezone: 'UTC',
    roles: ['editor'],
    permissions: ['content:read', 'content:write'],
  });
  c.set('requestId', 'test-1');
  await next();
});
app.route('/content', contentRoutes);

/** A query-builder chain that resolves to `rows` when awaited. */
function selectChain(rows: unknown[]) {
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    leftJoin: () => chain,
    where: () => chain,
    orderBy: () => Promise.resolve(rows),
    limit: () => chain,
    offset: () => chain,
  };
  return chain;
}

const postType = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Post',
  slug: 'post',
  pluralLabel: 'Posts',
  singularLabel: 'Post',
  hasArchive: true,
  singleton: false,
  supports: {},
  defaultFields: {},
  meta: {},
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const pageType = {
  ...postType,
  id: '22222222-2222-2222-2222-222222222222',
  name: 'Page',
  slug: 'page',
  pluralLabel: 'Pages',
  singularLabel: 'Page',
  singleton: true,
};

const categoryTaxonomy = {
  contentTypeId: postType.id,
  id: '33333333-3333-3333-3333-333333333333',
  name: 'Category',
  slug: 'category',
  hierarchical: true,
  labels: {},
};

beforeEach(() => {
  mockDb.select.mockReset();
});

describe('GET /content/types/list', () => {
  it('returns each content type with its attached taxonomies', async () => {
    mockDb.select
      .mockReturnValueOnce(selectChain([postType, pageType]))
      .mockReturnValueOnce(selectChain([categoryTaxonomy]));

    const response = await app.request('/content/types/list');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(2);
    expect(body.data[0].slug).toBe('post');
    expect(body.data[0].taxonomies).toEqual([
      {
        id: categoryTaxonomy.id,
        name: 'Category',
        slug: 'category',
        hierarchical: true,
        labels: {},
      },
    ]);
    // A type with no link still carries an empty list.
    expect(body.data[1].taxonomies).toEqual([]);
  });
});

describe('GET /content/types/:id/taxonomies', () => {
  it('returns the taxonomies attached to the type', async () => {
    mockDb.select.mockReturnValueOnce(selectChain([categoryTaxonomy]));

    const response = await app.request(`/content/types/${postType.id}/taxonomies`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].slug).toBe('category');
  });
});

describe('GET /content/types/:id', () => {
  it('returns the content type by id', async () => {
    mockDb.query.contentTypes.findFirst.mockResolvedValue(postType);

    const response = await app.request(`/content/types/${postType.id}`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.slug).toBe('post');
  });

  it('returns 404 when content type not found', async () => {
    mockDb.query.contentTypes.findFirst.mockResolvedValue(undefined);

    const response = await app.request(`/content/types/${postType.id}`);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe('Content type not found');
  });
});
