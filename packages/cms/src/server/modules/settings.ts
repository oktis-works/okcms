import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { options, optionHistory } from '../db/schema';
import { eq, desc, asc, like, or, and, count, sql } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { fireWebhookEvent } from '../utils/webhook-events';
import { requirePermission } from '../middleware/auth';

const optionQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
  group: z.string().optional(),
  search: z.string().optional(),
  visibility: z.enum(['public', 'admin', 'internal', 'secret']).optional(),
});

const optionCreateSchema = z.object({
  optionKey: z.string().min(1).max(100),
  optionValue: z.unknown(),
  group: z.string().default('general'),
  type: z.enum(['string', 'number', 'boolean', 'json', 'secret']).default('string'),
  visibility: z.enum(['public', 'admin', 'internal', 'secret']).default('admin'),
}).strict();

const optionUpdateSchema = z.object({
  optionValue: z.unknown().optional(),
  group: z.string().optional(),
  type: z.enum(['string', 'number', 'boolean', 'json', 'secret']).optional(),
  visibility: z.enum(['public', 'admin', 'internal', 'secret']).optional(),
});

const optionsBulkUpdateSchema = z.object({
  options: z.array(z.object({
    optionKey: z.string(),
    optionValue: z.unknown(),
  })),
});

export const settingsRoutes = new Hono()

  // GET /api/v1/settings - List options
  .get('/', requirePermission('settings:read'), zValidator('query', optionQuerySchema), async (c) => {
    const { page, limit, group, search, visibility } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (group) {
      conditions.push(eq(options.group, group));
    }

    if (search) {
      conditions.push(or(
        like(options.optionKey, `%${search}%`),
        sql`${options.optionValue}::text LIKE ${'%' + search + '%'}`
      ));
    }

    if (visibility) {
      conditions.push(eq(options.visibility, visibility));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalResult] = await Promise.all([
      db.select({
        id: options.id,
        optionKey: options.optionKey,
        optionValue: options.optionValue,
        group: options.group,
        type: options.type,
        visibility: options.visibility,
        createdAt: options.createdAt,
        updatedAt: options.updatedAt,
      })
      .from(options)
      .where(whereClause)
      .orderBy(asc(options.group), asc(options.optionKey))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(options).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    // Group by group for easier consumption
    const grouped = items.reduce((acc, item) => {
      if (!acc[item.group]) acc[item.group] = [];
      acc[item.group].push(item);
      return acc;
    }, {} as Record<string, typeof items>);

    return c.json({
      data: items,
      grouped,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/settings/groups/public - Options visible to every visitor
  // (the admin SPA reads these before the user signs in).
  .get('/groups/public', async (c) => {
    const items = await db
      .select({
        optionKey: options.optionKey,
        optionValue: options.optionValue,
        group: options.group,
      })
      .from(options)
      .where(eq(options.visibility, 'public'))
      .orderBy(asc(options.group), asc(options.optionKey));

    return c.json({ data: items });
  })

  // GET /api/v1/settings/:key - Get single option
  .get('/:key', requirePermission('settings:read'), async (c) => {
    const key = c.req.param('key');

    const item = await db.query.options.findFirst({
      where: eq(options.optionKey, key),
    });

    if (!item) {
      return c.json({ error: 'Option not found' }, 404);
    }

    // Hide secret values from non-admin users
    const user = c.get('user');
    if (item.visibility === 'secret' && !user.roles.includes('admin')) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    return c.json({ data: item });
  })

  // POST /api/v1/settings - Create option
  .post('/', requirePermission('settings:write'), zValidator('json', optionCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const existing = await db.query.options.findFirst({
      where: eq(options.optionKey, data.optionKey),
    });

    if (existing) {
      return c.json({ error: 'Option with this key already exists' }, 409);
    }

    const [newOption] = await db.insert(options).values({
      optionKey: data.optionKey,
      optionValue: data.optionValue,
      group: data.group || 'general',
      type: data.type || 'string',
      visibility: data.visibility || 'admin',
    }).returning();

    logger.info('settings.created', 'Option created', { optionKey: data.optionKey, userId: user.id, requestId });

    return c.json({ data: newOption }, 201);
  })

  // PUT /api/v1/settings/:key - Update option
  .put('/:key', requirePermission('settings:write'), zValidator('json', optionUpdateSchema), async (c) => {
    const key = c.req.param('key');
    const data = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const existing = await db.query.options.findFirst({
      where: eq(options.optionKey, key),
    });

    if (!existing) {
      return c.json({ error: 'Option not found' }, 404);
    }

    // Record history
    await db.insert(optionHistory).values({
      optionId: existing.id,
      oldValue: existing.optionValue,
      newValue: data.optionValue ?? existing.optionValue,
      changedBy: user.id,
    });

    const [updated] = await db.update(options)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(options.optionKey, key))
      .returning();

    await fireWebhookEvent('settings.updated', { optionKey: key });
    logger.info('settings.updated', 'Option updated', { optionKey: key, requestId });

    return c.json({ data: updated });
  })

  // PATCH /api/v1/settings/bulk - Bulk update options
  .patch('/bulk', requirePermission('settings:write'), zValidator('json', optionsBulkUpdateSchema), async (c) => {
    const { options: optionsData } = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const results = [];

    for (const opt of optionsData) {
      const existing = await db.query.options.findFirst({
        where: eq(options.optionKey, opt.optionKey),
      });

      if (existing) {
        await db.insert(optionHistory).values({
          optionId: existing.id,
          oldValue: existing.optionValue,
          newValue: opt.optionValue,
          changedBy: user.id,
        });

        const [updated] = await db.update(options)
          .set({ optionValue: opt.optionValue, updatedAt: new Date() })
          .where(eq(options.optionKey, opt.optionKey))
          .returning();

        results.push(updated);
      } else {
        const [created] = await db.insert(options).values({
          optionKey: opt.optionKey,
          optionValue: opt.optionValue,
        }).returning();

        results.push(created);
      }
    }

    logger.info('settings.bulk_updated', 'Options bulk updated', { count: results.length, requestId });

    return c.json({ data: results });
  })

  // DELETE /api/v1/settings/:key - Delete option
  .delete('/:key', requirePermission('settings:delete'), async (c) => {
    const key = c.req.param('key');
    const requestId = c.get('requestId');

    const existing = await db.query.options.findFirst({
      where: eq(options.optionKey, key),
    });

    if (!existing) {
      return c.json({ error: 'Option not found' }, 404);
    }

    await db.delete(options).where(eq(options.optionKey, key));

    logger.info('settings.deleted', 'Option deleted', { optionKey: key, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/settings/history/:key - Get option history
  .get('/history/:key', requirePermission('settings:read'), async (c) => {
    const key = c.req.param('key');

    const option = await db.query.options.findFirst({
      where: eq(options.optionKey, key),
    });

    if (!option) {
      return c.json({ error: 'Option not found' }, 404);
    }

    const history = await db.query.optionHistory.findMany({
      where: eq(optionHistory.optionId, option.id),
      with: {
        changedBy: {
          columns: { id: true, name: true, email: true },
        },
      },
      orderBy: desc(optionHistory.changedAt),
      limit: 50,
    });

    return c.json({ data: history });
  })

  // GET /api/v1/settings/groups - List option groups
  .get('/groups/list', requirePermission('settings:read'), async (c) => {
    const groups = await db.selectDistinct({ group: options.group }).from(options).orderBy(asc(options.group));
    return c.json({ data: groups.map(g => g.group) });
  });