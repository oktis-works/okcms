import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    query: { auditLogs: { findFirst: vi.fn() } },
  },
}));
vi.mock('../db/schema', () => ({
  auditLogs: Symbol('auditLogs'),
  users: Symbol('users'),
}));
vi.mock('../utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));
vi.mock('../middleware/auth', () => ({
  requirePermission: () => async (c: any, next: any) => {
    c.set('user', { id: 'user-1', permissions: ['audit:read'] });
    await next();
  },
}));

import { auditRoutes } from './audit';
import { db } from '../db';

const app = new Hono();
app.route('/audit-logs', auditRoutes);

// Result queue for db.select (each call consumes one item)
const selectQueue: any[] = [];

function makeDrizzleLink(nextResult: any) {
  const link: any = {
    from: vi.fn(() => link),
    leftJoin: vi.fn(() => link),
    groupBy: vi.fn(() => link),
    orderBy: vi.fn(() => link),
    where: vi.fn(() => link),
    limit: vi.fn(() => link),
    offset: vi.fn(() => link),
    // The mock must be thenable: the code under test awaits the query builder.
    // eslint-disable-next-line unicorn/no-thenable
    then: (onFulfilled: (v: any) => unknown) => onFulfilled(nextResult),
  };
  return link as unknown as Promise<any>;
}

(db.select as any).mockImplementation(() => {
  const next = selectQueue.shift();
  return makeDrizzleLink(next ?? [{ count: 0 }]);
});

const baseLog = {
  id: 'log-1',
  userId: 'user-1',
  action: 'POST content',
  entityType: 'content',
  entityId: 'content-1',
  metadata: {},
  ipAddress: '127.0.0.1',
  userAgent: 'test-agent',
  requestId: 'req-1',
  createdAt: '2026-01-01T00:00:00Z',
  user: { id: 'user-1', name: 'Test User', email: 'user@test.com' },
};

beforeEach(() => {
  vi.clearAllMocks();
  selectQueue.length = 0;
  (db.query.auditLogs.findFirst as any).mockReset();
});

describe('audit-logs routes', () => {
  it('GET /audit-logs - lists audit logs with pagination', async () => {
    selectQueue.push([baseLog]);   // items
    selectQueue.push([{ count: 1 }]); // total

    const res = await app.request('/audit-logs?page=1&limit=50');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toHaveLength(1);
    expect(json.pagination.total).toBe(1);
  });

  it('GET /audit-logs/stats/summary - returns aggregated stats', async () => {
    const countResult = [{ count: 5 }];
    // All 7 select calls return the same fixed result
    selectQueue.push(countResult); // total
    selectQueue.push(countResult); // last24h
    selectQueue.push(countResult); // lastWeek
    selectQueue.push(countResult); // lastMonth
    selectQueue.push(countResult); // byAction
    selectQueue.push(countResult); // byEntity
    selectQueue.push(countResult); // topUsers

    const res = await app.request('/audit-logs/stats/summary');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.total).toBe(5);
  });

  it('GET /audit-logs/:id - returns single log', async () => {
    (db.query.auditLogs.findFirst as any).mockResolvedValue(baseLog);

    const res = await app.request('/audit-logs/log-1');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.id).toBe('log-1');
  });

  it('GET /audit-logs/export - answers CSV instead of being captured by /:id', async () => {
    selectQueue.push([baseLog]); // exported rows

    const res = await app.request('/audit-logs/export');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
  });

  it('GET /audit-logs - accepts search and date-only filters', async () => {
    selectQueue.push([baseLog]); // items
    selectQueue.push([{ count: 1 }]); // total

    const res = await app.request('/audit-logs?search=POST&startDate=2026-01-01&endDate=2026-01-31');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toHaveLength(1);
  });

  it('GET /audit-logs/:id - returns 404 when not found', async () => {
    (db.query.auditLogs.findFirst as any).mockResolvedValue(null);

    const res = await app.request('/audit-logs/missing');
    expect(res.status).toBe(404);
  });
});
