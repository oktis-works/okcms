import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../db';
import { notifications } from '../db/schema';
import { logger } from '../utils/logger';

const notificationQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  unreadOnly: z.enum(['true', 'false']).optional().transform((value) => value === 'true'),
});

export const notificationsRoutes = new Hono()

  // GET /api/v1/notifications - List the current user's notifications
  .get('/', zValidator('query', notificationQuerySchema), async (c) => {
    const user = c.get('user');
    const { page, limit, unreadOnly } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [eq(notifications.userId, user.id)];
    if (unreadOnly) {
      conditions.push(isNull(notifications.readAt));
    }
    const whereClause = and(...conditions);

    const [items, totalResult, unreadResult] = await Promise.all([
      db.select()
        .from(notifications)
        .where(whereClause)
        .orderBy(desc(notifications.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(notifications).where(whereClause),
      db.select({ count: count() }).from(notifications).where(
        and(eq(notifications.userId, user.id), isNull(notifications.readAt))
      ),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      unreadCount: unreadResult[0]?.count || 0,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // POST /api/v1/notifications/read-all - Mark every notification as read
  .post('/read-all', async (c) => {
    const user = c.get('user');
    const requestId = c.get('requestId');

    const updated = await db.update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)))
      .returning({ id: notifications.id });

    logger.info('notifications.read_all', 'Notifications marked as read', {
      userId: user.id,
      count: updated.length,
      requestId,
    });

    return c.json({ success: true, updated: updated.length });
  })

  // POST /api/v1/notifications/:id/read - Mark a single notification as read
  .post('/:id/read', async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');

    const [updated] = await db.update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)))
      .returning({ id: notifications.id });

    if (!updated) {
      return c.json({ error: 'Notification not found' }, 404);
    }

    return c.json({ success: true });
  });
