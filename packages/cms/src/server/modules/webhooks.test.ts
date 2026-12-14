import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

// Database mock (drizzle), declared with vi.hoisted so the `vi.mock` factories
// below can reach it before the route module is imported.
const { webhooksTable, webhookLogsTable, mockDb } = vi.hoisted(() => {
  const webhooksTable = Symbol('webhooks');
  const webhookLogsTable = Symbol('webhookLogs');
  const mockDb = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    query: {
      webhooks: { findFirst: vi.fn() },
    },
  };
  return { webhooksTable, webhookLogsTable, mockDb };
});

vi.mock('../db', () => ({ db: mockDb }));
vi.mock('../db/schema', () => ({
  webhooks: webhooksTable,
  webhookLogs: webhookLogsTable,
  webhookAuthTypeEnum: () => [],
}));
vi.mock('../utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));
vi.mock('../jobs', () => ({ queueJob: vi.fn() }));

import { webhooksRoutes } from './webhooks';

const app = new Hono();
app.use('*', cors());
// Simulated auth: a user with every webhook permission.
app.use('*', async (c, next) => {
  c.set('user', { permissions: ['webhooks:read', 'webhooks:write', 'webhooks:delete'] });
  c.set('requestId', 'test-1');
  await next();
});
app.route('/webhooks', webhooksRoutes);

// Helper for a drizzle-like (thenable) chain
function chain<T>(result: T) {
  const thenable = {
    // The mock must be thenable: the code under test awaits the query builder.
    // eslint-disable-next-line unicorn/no-thenable
    then: (onFulfilled: (v: T) => unknown) => onFulfilled(result),
  };
  return thenable as unknown as Promise<T>;
}

function makeChain<T>(result: T) {
  const link: any = {
    from: vi.fn(() => link),
    orderBy: vi.fn(() => link),
    where: vi.fn(() => link),
    limit: vi.fn(() => link),
    offset: vi.fn(() => chain(result)),
  };
  return link;
}

const baseWebhook = {
  id: 'webhook-1',
  name: 'My webhook',
  url: 'https://example.com/webhook',
  events: ['content.created'],
  authType: 'none' as const,
  authConfig: {},
  active: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('webhooks routes', () => {
  it('GET /webhooks - lists webhooks with pagination', async () => {
    const items = [baseWebhook];
    mockDb.select.mockImplementation((args: any) => {
      if (args && args.count) return makeChain([{ count: 2 }]);
      return makeChain(items);
    });

    const res = await app.request('/webhooks?page=1&limit=20');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toEqual(items);
    expect(json.pagination.page).toBe(1);
  });

  it('GET /webhooks/:id - returns a single webhook', async () => {
    mockDb.query.webhooks.findFirst.mockResolvedValue(baseWebhook);

    const res = await app.request('/webhooks/webhook-1');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toEqual(baseWebhook);
  });

  it('GET /webhooks/:id - 404 when not found', async () => {
    mockDb.query.webhooks.findFirst.mockResolvedValue(undefined);

    const res = await app.request('/webhooks/missing');
    expect(res.status).toBe(404);
  });

  it('POST /webhooks - creates a webhook', async () => {
    const created = { ...baseWebhook, id: 'webhook-new' };
    mockDb.insert.mockReturnValue({
      values: vi.fn(() => ({ returning: vi.fn(() => chain([created])) })),
    });

    const res = await app.request('/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'New webhook',
        url: 'https://example.com/new',
        events: ['content.published'],
      }),
    });
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.data).toEqual(created);
  });

  it('POST /webhooks - 400 on invalid body', async () => {
    const res = await app.request('/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' }),
    });
    expect(res.status).toBe(400);
  });

  it('PUT /webhooks/:id - updates a webhook', async () => {
    const updated = { ...baseWebhook, name: 'Renamed' };
    mockDb.query.webhooks.findFirst.mockResolvedValue(baseWebhook);
    mockDb.update.mockReturnValue({
      set: vi.fn(() => ({ where: vi.fn(() => ({ returning: vi.fn(() => chain([updated])) })) })),
    });

    const res = await app.request('/webhooks/webhook-1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Renamed' }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.name).toBe('Renamed');
  });

  it('PUT /webhooks/:id - 404 when not found', async () => {
    mockDb.query.webhooks.findFirst.mockResolvedValue(undefined);

    const res = await app.request('/webhooks/missing', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'X' }),
    });
    expect(res.status).toBe(404);
  });

  it('DELETE /webhooks/:id - deletes a webhook', async () => {
    mockDb.query.webhooks.findFirst.mockResolvedValue(baseWebhook);
    mockDb.delete.mockReturnValue({ where: vi.fn(() => chain(undefined)) });

    const res = await app.request('/webhooks/webhook-1', { method: 'DELETE' });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
  });

  it('DELETE /webhooks/:id - 404 when not found', async () => {
    mockDb.query.webhooks.findFirst.mockResolvedValue(undefined);

    const res = await app.request('/webhooks/missing', { method: 'DELETE' });
    expect(res.status).toBe(404);
  });

  it('POST /webhooks/:id/test - queues a test webhook', async () => {
    mockDb.query.webhooks.findFirst.mockResolvedValue(baseWebhook);

    const res = await app.request('/webhooks/webhook-1/test', {
      method: 'POST',
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
  });

  it('GET /webhooks/:id/logs - returns delivery logs', async () => {
    const logs = [{ id: 'log-1', webhookId: 'webhook-1', event: 'content.created', statusCode: 200 }];
    mockDb.select.mockImplementation((args: any) => {
      if (args && args.count) return makeChain([{ count: 1 }]);
      return makeChain(logs);
    });

    const res = await app.request('/webhooks/webhook-1/logs?limit=50');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toEqual(logs);
  });

  it('GET /webhooks/events/list - returns available events', async () => {
    const res = await app.request('/webhooks/events/list');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data).toContain('content.created');
  });
});
