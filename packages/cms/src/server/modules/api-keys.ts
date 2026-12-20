import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { apiKeys, apiKeyLogs, users } from '../db/schema';
import { eq, desc, count } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';
import { randomBytes } from 'crypto';
import { parseDateTimeInput } from '../utils/datetime-settings';

const datetimeInputSchema = z.string().refine(
  (v) =>
    /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(v),
  { message: 'Invalid datetime format' }
);

const apiKeyQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

const apiKeyCreateSchema = z.object({
  name: z.string().min(1).max(100),
  expiresAt: datetimeInputSchema.optional(),
  oneTime: z.boolean().default(false),
});

export const apiKeysRoutes = new Hono()

  // GET /api/v1/api-keys - List API keys
  .get('/', requirePermission('api-keys:read'), zValidator('query', apiKeyQuerySchema), async (c) => {
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;
    const user = c.get('user');

    const [items, totalResult] = await Promise.all([
      db.select({
        id: apiKeys.id,
        userId: apiKeys.userId,
        name: apiKeys.name,
        keyPrefix: apiKeys.keyPrefix,
        oneTime: apiKeys.oneTime,
        expiresAt: apiKeys.expiresAt,
        useCount: apiKeys.useCount,
        lastUsedAt: apiKeys.lastUsedAt,
        revokedAt: apiKeys.revokedAt,
        createdAt: apiKeys.createdAt,
        user: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(apiKeys)
      .leftJoin(users, eq(apiKeys.userId, users.id))
      .where(user.roles.includes('admin') ? undefined : eq(apiKeys.userId, user.id))
      .orderBy(desc(apiKeys.createdAt))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() })
        .from(apiKeys)
        .where(user.roles.includes('admin') ? undefined : eq(apiKeys.userId, user.id)),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/api-keys/:id - Get API key
  .get('/:id', requirePermission('api-keys:read'), async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');

    const key = await db.query.apiKeys.findFirst({
      where: eq(apiKeys.id, id),
      with: {
        user: {
          columns: { id: true, name: true, email: true },
        },
      },
    });

    if (!key) {
      return c.json({ error: 'API key not found' }, 404);
    }

    // Non-admin users can only see their own keys
    if (!user.roles.includes('admin') && key.userId !== user.id) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    return c.json({ data: key });
  })

  // POST /api/v1/api-keys - Create API key
  .post('/', requirePermission('api-keys:write'), zValidator('json', apiKeyCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    // Generate key: `okcms_` + 8 hex chars are stored as lookup prefix,
    // the full key is only ever hashed and returned once.
    const fullKey = 'okcms_' + randomBytes(32).toString('hex');
    const keyPrefix = fullKey.slice(0, 14);
    const keyHash = await Bun.password.hash(fullKey, { algorithm: 'bcrypt', cost: 10 });

    let expiresAt: Date | null = null;
    if (data.expiresAt) {
      try {
        expiresAt = await parseDateTimeInput(data.expiresAt);
      } catch {
        return c.json({ error: 'Invalid datetime input' }, 400);
      }
    }

    const [newKey] = await db.insert(apiKeys).values({
      userId: user.id,
      name: data.name,
      keyPrefix,
      keyHash,
      oneTime: data.oneTime,
      expiresAt,
    }).returning();

    logger.info('api_key.created', 'API key created', { keyId: newKey.id, requestId });

    // Return the full key only once
    return c.json({
      data: {
        ...newKey,
        key: fullKey, // Only returned once!
      },
    }, 201);
  })

  // DELETE /api/v1/api-keys/:id - Revoke API key
  .delete('/:id', requirePermission('api-keys:delete'), async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const key = await db.query.apiKeys.findFirst({
      where: eq(apiKeys.id, id),
    });

    if (!key) {
      return c.json({ error: 'API key not found' }, 404);
    }

    if (!user.roles.includes('admin') && key.userId !== user.id) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    await db.update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(eq(apiKeys.id, id));

    logger.info('api_key.revoked', 'API key revoked', { keyId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/api-keys/:id/logs - Get API key logs
  .get('/:id/logs', requirePermission('api-keys:read'), zValidator('query', z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(50),
  })), async (c) => {
    const id = c.req.param('id');
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;
    const user = c.get('user');

    const key = await db.query.apiKeys.findFirst({
      where: eq(apiKeys.id, id),
    });

    if (!key) {
      return c.json({ error: 'API key not found' }, 404);
    }

    if (!user.roles.includes('admin') && key.userId !== user.id) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    const [items, totalResult] = await Promise.all([
      db.select().from(apiKeyLogs)
        .where(eq(apiKeyLogs.apiKeyId, id))
        .orderBy(desc(apiKeyLogs.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(apiKeyLogs).where(eq(apiKeyLogs.apiKeyId, id)),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  });