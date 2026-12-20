import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { content, contentSchedules } from '../db/schema';
import { eq, asc, count, and, lte } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { createNotification } from '../utils/notifications';
import { requirePermission } from '../middleware/auth';
import { queueJob, queueJobLater, cancelJob } from '../jobs';
import { parseDateTimeInput } from '../utils/datetime-settings';

// Accept Z / offset / naive 'YYYY-MM-DDTHH:mm' / 'YYYY-MM-DD' strings.
// Real validation + timezone interpretation happens in parseDateTimeInput.
const datetimeInputSchema = z.string().refine(
  (v) =>
    /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(v),
  { message: 'Invalid datetime format' }
);

const scheduleQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  status: z.enum(['pending', 'processing', 'completed', 'failed', 'cancelled']).optional(),
  action: z.enum(['publish', 'unpublish']).optional(),
  contentId: z.string().uuid().optional(),
});

const scheduleCreateSchema = z.object({
  contentId: z.string().uuid(),
  action: z.enum(['publish', 'unpublish']),
  scheduledAt: datetimeInputSchema,
  recurrence: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly']),
    interval: z.number().min(1).max(365).default(1),
    endDate: datetimeInputSchema.optional(),
    daysOfWeek: z.array(z.number().min(0).max(6)).optional(),
    dayOfMonth: z.number().min(1).max(31).optional(),
  }).optional(),
});

const scheduleUpdateSchema = scheduleCreateSchema.partial();

export const schedulingRoutes = new Hono()

  // GET /api/v1/scheduling - List scheduled actions
  .get('/', requirePermission('content:read'), zValidator('query', scheduleQuerySchema), async (c) => {
    const { page, limit, status, action, contentId } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (status) {
      conditions.push(eq(contentSchedules.status, status));
    }

    if (action) {
      conditions.push(eq(contentSchedules.action, action));
    }

    if (contentId) {
      conditions.push(eq(contentSchedules.contentId, contentId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalResult] = await Promise.all([
      db.select({
        id: contentSchedules.id,
        contentId: contentSchedules.contentId,
        action: contentSchedules.action,
        scheduledAt: contentSchedules.scheduledAt,
        recurrence: contentSchedules.recurrence,
        status: contentSchedules.status,
        attempts: contentSchedules.attempts,
        lastAttemptAt: contentSchedules.lastAttemptAt,
        errorMessage: contentSchedules.errorMessage,
        createdAt: contentSchedules.createdAt,
        updatedAt: contentSchedules.updatedAt,
        content: {
          id: content.id,
          title: content.title,
          slug: content.slug,
          status: content.status,
        },
      })
      .from(contentSchedules)
      .leftJoin(content, eq(contentSchedules.contentId, content.id))
      .where(whereClause)
      .orderBy(asc(contentSchedules.scheduledAt))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(contentSchedules).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/scheduling/:id - Get scheduled action
  .get('/:id', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');

    const schedule = await db.query.contentSchedules.findFirst({
      where: eq(contentSchedules.id, id),
      with: {
        content: { columns: { id: true, title: true, slug: true, status: true } },
      },
    });

    if (!schedule) {
      return c.json({ error: 'Scheduled action not found' }, 404);
    }

    return c.json({ data: schedule });
  })

  // POST /api/v1/scheduling - Create scheduled action
  .post('/', requirePermission('content:publish'), zValidator('json', scheduleCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    // Verify content exists
    const contentItem = await db.query.content.findFirst({
      where: eq(content.id, data.contentId),
    });

    if (!contentItem) {
      return c.json({ error: 'Content not found' }, 404);
    }

    // Validate action vs current status
    if (data.action === 'publish' && contentItem.status === 'PUBLISHED') {
      return c.json({ error: 'Content is already published' }, 400);
    }

    if (data.action === 'unpublish' && contentItem.status !== 'PUBLISHED') {
      return c.json({ error: 'Content is not published' }, 400);
    }

    // Interpret scheduledAt in the configured timezone (naive) or as-is (Z/offset).
    let scheduledAt: Date;
    try {
      scheduledAt = await parseDateTimeInput(data.scheduledAt);
    } catch {
      return c.json({ error: 'Invalid datetime input' }, 400);
    }
    if (scheduledAt <= new Date()) {
      return c.json({ error: 'Scheduled time must be in the future' }, 400);
    }

    const [newSchedule] = await db.insert(contentSchedules).values({
      contentId: data.contentId,
      action: data.action,
      scheduledAt,
      recurrence: data.recurrence || null,
      status: 'pending',
    }).returning();

    // Schedule the job
    await queueJob('content.scheduled-action', {
      scheduleId: newSchedule.id,
      contentId: data.contentId,
      action: data.action,
    });

    logger.info('scheduling.created', 'Scheduled action created', { scheduleId: newSchedule.id, contentId: data.contentId, action: data.action, scheduledAt, userId: user.id, requestId });

    return c.json({ data: newSchedule }, 201);
  })

  // PUT /api/v1/scheduling/:id - Update scheduled action
  .put('/:id', requirePermission('content:publish'), zValidator('json', scheduleUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.contentSchedules.findFirst({
      where: eq(contentSchedules.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Scheduled action not found' }, 404);
    }

    if (existing.status !== 'pending') {
      return c.json({ error: 'Can only modify pending scheduled actions' }, 400);
    }

    const updateData: Record<string, unknown> = { ...data, updatedAt: new Date() };

    if (data.scheduledAt) {
      let scheduledAt: Date;
      try {
        scheduledAt = await parseDateTimeInput(data.scheduledAt);
      } catch {
        return c.json({ error: 'Invalid datetime input' }, 400);
      }
      if (scheduledAt <= new Date()) {
        return c.json({ error: 'Scheduled time must be in the future' }, 400);
      }
      updateData.scheduledAt = scheduledAt;
    }

    const [updated] = await db.update(contentSchedules)
      .set(updateData)
      .where(eq(contentSchedules.id, id))
      .returning();

    // Reschedule job if time changed
    if (data.scheduledAt) {
      const scheduledAt = await parseDateTimeInput(data.scheduledAt).catch(() => null);
      // Cancel the old job if it exists
      await cancelJob('content.scheduled-action', existing.id);
      await queueJobLater('content.scheduled-action', {
        scheduleId: updated.id,
        contentId: updated.contentId,
        action: updated.action,
      }, scheduledAt ? scheduledAt.getTime() - Date.now() : 0);
    }

    logger.info('scheduling.updated', 'Scheduled action updated', { scheduleId: id, userId: c.get('user').id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/scheduling/:id - Cancel scheduled action
  .delete('/:id', requirePermission('content:publish'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.contentSchedules.findFirst({
      where: eq(contentSchedules.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Scheduled action not found' }, 404);
    }

    if (existing.status !== 'pending') {
      return c.json({ error: 'Can only cancel pending scheduled actions' }, 400);
    }

    await db.update(contentSchedules)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(contentSchedules.id, id));

    // Cancel the job
    await cancelJob('content.scheduled-action', id);

    logger.info('scheduling.cancelled', 'Scheduled action cancelled', { scheduleId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/scheduling/:id/retry - Retry failed scheduled action
  .post('/:id/retry', requirePermission('content:publish'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');
    const user = c.get('user');

    const existing = await db.query.contentSchedules.findFirst({
      where: eq(contentSchedules.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Scheduled action not found' }, 404);
    }

    if (existing.status !== 'failed') {
      return c.json({ error: 'Can only retry failed scheduled actions' }, 400);
    }

    if (existing.attempts >= 3) {
      return c.json({ error: 'Maximum retry attempts reached' }, 400);
    }

    // Reschedule for immediate execution
    await db.update(contentSchedules)
      .set({ status: 'pending', attempts: 0, errorMessage: null, updatedAt: new Date() })
      .where(eq(contentSchedules.id, id));

    await queueJob('content.scheduled-action', {
      scheduleId: id,
      contentId: existing.contentId,
      action: existing.action,
    });

    try {
      const contentItem = await db.query.content.findFirst({
        where: eq(content.id, existing.contentId),
        columns: { authorId: true, title: true },
      });

      if (contentItem?.authorId && contentItem.authorId !== user.id) {
        await createNotification({
          userId: contentItem.authorId,
          type: 'content.schedule_retry',
          title: 'notifications.scheduleRetry',
          body: JSON.stringify({ title: contentItem.title }),
          entityType: 'content',
          entityId: existing.contentId,
        });
      }
    } catch (notificationError) {
      logger.error('scheduling.retry', 'Failed to create retry notification', notificationError as Error, { scheduleId: id, requestId });
    }

    logger.info('scheduling.retry', 'Scheduled action retry queued', { scheduleId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/scheduling/:id/cancel - Cancel a pending scheduled action
  .post('/:id/cancel', requirePermission('content:publish'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.contentSchedules.findFirst({
      where: eq(contentSchedules.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Scheduled action not found' }, 404);
    }

    if (existing.status !== 'pending' && existing.status !== 'processing') {
      return c.json({ error: 'Only pending or processing actions can be cancelled' }, 400);
    }

    const [updated] = await db.update(contentSchedules)
      .set({ status: 'cancelled', errorMessage: null, updatedAt: new Date() })
      .where(eq(contentSchedules.id, id))
      .returning();

    logger.info('scheduling.cancelled', 'Scheduled action cancelled', { scheduleId: id, requestId });

    return c.json({ data: updated });
  })

  // GET /api/v1/scheduling/stats - Get scheduling statistics
  .get('/stats/overview', requirePermission('content:read'), async (c) => {
    const now = new Date();

    const [pending, processing, completed, failed, cancelled, overdue] = await Promise.all([
      db.select({ count: count() }).from(contentSchedules).where(eq(contentSchedules.status, 'pending')),
      db.select({ count: count() }).from(contentSchedules).where(eq(contentSchedules.status, 'processing')),
      db.select({ count: count() }).from(contentSchedules).where(eq(contentSchedules.status, 'completed')),
      db.select({ count: count() }).from(contentSchedules).where(eq(contentSchedules.status, 'failed')),
      db.select({ count: count() }).from(contentSchedules).where(eq(contentSchedules.status, 'cancelled')),
      db.select({ count: count() }).from(contentSchedules).where(and(eq(contentSchedules.status, 'pending'), lte(contentSchedules.scheduledAt, now))),
    ]);

    const byAction = await db.select({
      action: contentSchedules.action,
      count: count(),
    })
    .from(contentSchedules)
    .groupBy(contentSchedules.action);

    return c.json({
      data: {
        total: {
          pending: pending[0]?.count || 0,
          processing: processing[0]?.count || 0,
          completed: completed[0]?.count || 0,
          failed: failed[0]?.count || 0,
          cancelled: cancelled[0]?.count || 0,
          overdue: overdue[0]?.count || 0,
        },
        byAction: byAction.reduce((acc, item) => {
          acc[item.action] = item.count;
          return acc;
        }, {} as Record<string, number>),
      },
    });
  });