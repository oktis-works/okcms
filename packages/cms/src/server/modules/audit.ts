import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { auditLogs, users } from '../db/schema';
import { eq, desc, count, like, and, or, sql } from 'drizzle-orm';

import { requirePermission } from '../middleware/auth';

// Accepts an ISO datetime or a plain `YYYY-MM-DD` date (what <input type="date"> sends).
const dateFilter = z.string().refine(
  (value) => !Number.isNaN(new Date(value).getTime()),
  'Invalid date'
);

const auditQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
  search: z.string().optional(),
  userId: z.string().uuid().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  action: z.string().optional(),
  startDate: dateFilter.optional(),
  endDate: dateFilter.optional(),
});

function toDate(value: string, endOfDay = false): Date {
  const date = new Date(value);
  // A date-only value means midnight; for an upper bound we include the whole day.
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date.setHours(23, 59, 59, 999);
  }
  return date;
}

function buildConditions(query: z.infer<typeof auditQuerySchema>) {
  const { search, userId, entityType, entityId, action, startDate, endDate } = query;
  const conditions = [];

  if (userId) {
    conditions.push(eq(auditLogs.userId, userId));
  }

  if (entityType) {
    conditions.push(eq(auditLogs.entityType, entityType));
  }

  if (entityId) {
    conditions.push(eq(auditLogs.entityId, entityId));
  }

  if (action) {
    conditions.push(like(auditLogs.action, `%${action}%`));
  }

  if (search) {
    conditions.push(or(
      like(auditLogs.action, `%${search}%`),
      like(auditLogs.entityType, `%${search}%`),
      like(auditLogs.entityId, `%${search}%`),
      like(auditLogs.ipAddress, `%${search}%`),
    ));
  }

  if (startDate) {
    conditions.push(sql`${auditLogs.createdAt} >= ${toDate(startDate)}`);
  }

  if (endDate) {
    conditions.push(sql`${auditLogs.createdAt} <= ${toDate(endDate, true)}`);
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

export const auditRoutes = new Hono()

  // GET /api/v1/audit-logs - List audit logs
  .get('/', requirePermission('audit:read'), zValidator('query', auditQuerySchema), async (c) => {
    const query = c.req.valid('query');
    const { page, limit } = query;
    const offset = (page - 1) * limit;
    const whereClause = buildConditions(query);

    const [items, totalResult] = await Promise.all([
      db.select({
        id: auditLogs.id,
        userId: auditLogs.userId,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        metadata: auditLogs.metadata,
        ipAddress: auditLogs.ipAddress,
        userAgent: auditLogs.userAgent,
        requestId: auditLogs.requestId,
        createdAt: auditLogs.createdAt,
        user: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(auditLogs).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/audit-logs/stats/summary - Get audit stats
  // Registered before `/:id` so the static path is not captured as an id.
  .get('/stats/summary', requirePermission('audit:read'), async (c) => {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [total, last24h, lastWeek, lastMonth, byAction, byEntity, topUsers] = await Promise.all([
      db.select({ count: count() }).from(auditLogs),
      db.select({ count: count() }).from(auditLogs).where(sql`${auditLogs.createdAt} >= ${dayAgo}`),
      db.select({ count: count() }).from(auditLogs).where(sql`${auditLogs.createdAt} >= ${weekAgo}`),
      db.select({ count: count() }).from(auditLogs).where(sql`${auditLogs.createdAt} >= ${monthAgo}`),
      db.select({
        action: auditLogs.action,
        count: count(),
      }).from(auditLogs).groupBy(auditLogs.action).orderBy(desc(count())).limit(10),
      db.select({
        entityType: auditLogs.entityType,
        count: count(),
      }).from(auditLogs).groupBy(auditLogs.entityType).orderBy(desc(count())).limit(10),
      db.select({
        userId: auditLogs.userId,
        count: count(),
        user: { name: users.name, email: users.email },
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(sql`${auditLogs.userId} IS NOT NULL`)
      .groupBy(auditLogs.userId, users.name, users.email)
      .orderBy(desc(count()))
      .limit(10),
    ]);

    return c.json({
      data: {
        total: Number(total[0]?.count || 0),
        last24h: Number(last24h[0]?.count || 0),
        lastWeek: Number(lastWeek[0]?.count || 0),
        lastMonth: Number(lastMonth[0]?.count || 0),
        byAction,
        byEntity,
        topUsers,
      },
    });
  })

  // GET /api/v1/audit-logs/export - Export audit logs as CSV
  // Registered before `/:id` so `/export` is not captured as an id.
  .get('/export', requirePermission('audit:read'), zValidator('query', auditQuerySchema), async (c) => {
    const whereClause = buildConditions(c.req.valid('query'));

    const items = await db.select({
      id: auditLogs.id,
      userId: auditLogs.userId,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      ipAddress: auditLogs.ipAddress,
      userAgent: auditLogs.userAgent,
      requestId: auditLogs.requestId,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .where(whereClause)
    .orderBy(desc(auditLogs.createdAt));

    const escapeCsv = (v: unknown) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const header = 'ID,User ID,Action,Entity Type,Entity ID,IP,User Agent,Request ID,Created At\n';
    const rows = items.map((item) => [
      item.id,
      item.userId,
      item.action,
      item.entityType,
      item.entityId,
      item.ipAddress,
      item.userAgent,
      item.requestId,
      item.createdAt,
    ].map(escapeCsv).join(',')).join('\n');

    return new Response(header + rows, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="audit-logs.csv"',
      },
    });
  })

  // GET /api/v1/audit-logs/:id - Get audit log
  .get('/:id', requirePermission('audit:read'), async (c) => {
    const id = c.req.param('id');

    const log = await db.query.auditLogs.findFirst({
      where: eq(auditLogs.id, id),
      with: {
        user: { columns: { id: true, name: true, email: true } },
      },
    });

    if (!log) {
      return c.json({ error: 'Audit log not found' }, 404);
    }

    return c.json({ data: log });
  });
