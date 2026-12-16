import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { webhooks, webhookLogs } from '../db/schema';
import { eq, desc, count } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';
import { queueJob } from '../jobs';

const webhookQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

const webhookCreateSchema = z.object({
  name: z.string().min(1).max(100),
  url: z.string().url(),
  events: z.array(z.string()).default([]),
  authType: z.enum(['none', 'bearer', 'basic', 'api_key', 'hmac_sha256']).default('none'),
  authConfig: z.record(z.string(), z.unknown()).default({}),
});

const webhookUpdateSchema = webhookCreateSchema.partial();

export const webhooksRoutes = new Hono()

  // GET /api/v1/webhooks - List webhooks
  .get('/', requirePermission('webhooks:read'), zValidator('query', webhookQuerySchema), async (c) => {
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const [items, totalResult] = await Promise.all([
      db.select().from(webhooks).orderBy(desc(webhooks.createdAt)).limit(limit).offset(offset),
      db.select({ count: count() }).from(webhooks),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/webhooks/dead-letter - List deliveries that exhausted retries
  .get('/dead-letter', requirePermission('webhooks:read'), zValidator('query', webhookQuerySchema), async (c) => {
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;
    const [items, totalResult] = await Promise.all([
      db.select().from(webhookLogs)
        .where(eq(webhookLogs.status, 'dead_letter'))
        .orderBy(desc(webhookLogs.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(webhookLogs).where(eq(webhookLogs.status, 'dead_letter')),
    ]);
    const total = totalResult[0]?.count || 0;
    return c.json({ data: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  })

  // POST /api/v1/webhooks/dead-letter/:id/retry - Requeue a failed delivery
  .post('/dead-letter/:id/retry', requirePermission('webhooks:write'), async (c) => {
    const id = c.req.param('id');
    const log = await db.query.webhookLogs.findFirst({ where: eq(webhookLogs.id, id) });
    if (!log || log.status !== 'dead_letter') return c.json({ error: 'Dead-letter delivery not found' }, 404);

    const payload = log.payload && typeof log.payload === 'object' ? log.payload as Record<string, unknown> : {};
    try {
      await queueJob('webhook.send', {
        webhookId: log.webhookId,
        event: log.event,
        webhookPayload: payload,
      });
      await db.update(webhookLogs).set({ status: 'retrying' }).where(eq(webhookLogs.id, id));
      return c.json({ success: true });
    } catch (error) {
      logger.error('webhook.retry_queue', 'Could not requeue dead-letter delivery', error as Error, { logId: id });
      return c.json({ error: 'Could not queue retry' }, 500);
    }
  })

  // GET /api/v1/webhooks/:id - Get webhook
  .get('/:id', requirePermission('webhooks:read'), async (c) => {
    const id = c.req.param('id');

    const webhook = await db.query.webhooks.findFirst({
      where: eq(webhooks.id, id),
    });

    if (!webhook) {
      return c.json({ error: 'Webhook not found' }, 404);
    }

    return c.json({ data: webhook });
  })

  // POST /api/v1/webhooks - Create webhook
  .post('/', requirePermission('webhooks:write'), zValidator('json', webhookCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const [newWebhook] = await db.insert(webhooks).values(data).returning();

    logger.info('webhook.created', 'Webhook created', { webhookId: newWebhook.id, requestId });

    return c.json({ data: newWebhook }, 201);
  })

  // PUT /api/v1/webhooks/:id - Update webhook
  .put('/:id', requirePermission('webhooks:write'), zValidator('json', webhookUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.webhooks.findFirst({
      where: eq(webhooks.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Webhook not found' }, 404);
    }

    const [updated] = await db.update(webhooks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(webhooks.id, id))
      .returning();

    logger.info('webhook.updated', 'Webhook updated', { webhookId: id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/webhooks/:id - Delete webhook
  .delete('/:id', requirePermission('webhooks:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.webhooks.findFirst({
      where: eq(webhooks.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Webhook not found' }, 404);
    }

    await db.delete(webhooks).where(eq(webhooks.id, id));

    logger.info('webhook.deleted', 'Webhook deleted', { webhookId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/webhooks/:id/test - Test webhook
  .post('/:id/test', requirePermission('webhooks:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const webhook = await db.query.webhooks.findFirst({
      where: eq(webhooks.id, id),
    });

    if (!webhook) {
      return c.json({ error: 'Webhook not found' }, 404);
    }

    try {
      // Enqueue test webhook job
      await queueJob('webhook.send', {
        webhookId: id,
        event: 'webhook.test',
        payload: { test: true, timestamp: new Date().toISOString() },
      });

      return c.json({ success: true, message: 'Test webhook queued' });
    } catch (error) {
      logger.error('webhook.test', 'Test webhook failed', error as Error, { webhookId: id, requestId });
      return c.json({ error: 'Test failed' }, 500);
    }
  })

  // GET /api/v1/webhooks/:id/logs - Get webhook logs
  .get('/:id/logs', requirePermission('webhooks:read'), zValidator('query', z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(50),
  })), async (c) => {
    const id = c.req.param('id');
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const [items, totalResult] = await Promise.all([
      db.select().from(webhookLogs)
        .where(eq(webhookLogs.webhookId, id))
        .orderBy(desc(webhookLogs.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(webhookLogs).where(eq(webhookLogs.webhookId, id)),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/webhooks/events/list - List available events
  .get('/events/list', requirePermission('webhooks:read'), async (c) => {
    const events = [
      'content.created',
      'content.updated',
      'content.published',
      'content.unpublished',
      'content.deleted',
      'content.trashed',
      'content.translated',
      'user.created',
      'user.updated',
      'user.deleted',
      'user.login',
      'media.uploaded',
      'media.deleted',
      'comment.created',
      'comment.approved',
      'comment.spam',
      'comment.trashed',
      'settings.updated',
      'theme.activated',
      'plugin.activated',
      'plugin.deactivated',
    ];

    return c.json({ data: events });
  });
