import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { blocks } from '../db/schema';
import { eq, asc } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';

const blockSchema = z.object({
  contentId: z.string().uuid(),
  name: z.string().min(1).max(255),
  type: z.string().min(1).max(100),
  content: z.record(z.string(), z.unknown()).default({}),
  orderPosition: z.number().int().min(0).default(0),
});

const blockUpdateSchema = blockSchema.partial();

const blockReorderSchema = z.object({
  blocks: z.array(
    z.object({
      id: z.string().uuid(),
      orderPosition: z.number().int().min(0),
    })
  ),
});

export const blocksRoutes = new Hono()

  // GET /api/v1/blocks?contentId=xxx - List blocks for a piece of content
  .get('/', requirePermission('content:read'), zValidator('query', z.object({
    contentId: z.string().uuid(),
  })), async (c) => {
    const { contentId } = c.req.valid('query');

    const items = await db.select({
      id: blocks.id,
      name: blocks.name,
      type: blocks.type,
      content: blocks.content,
      orderPosition: blocks.orderPosition,
      createdAt: blocks.createdAt,
      updatedAt: blocks.updatedAt,
    })
    .from(blocks)
    .where(eq(blocks.contentId, contentId))
    .orderBy(asc(blocks.orderPosition), asc(blocks.createdAt));

    return c.json({ data: items });
  })

  // GET /api/v1/blocks/:id - Get a single block
  .get('/:id', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');

    const block = await db.query.blocks.findFirst({
      where: eq(blocks.id, id),
    });

    if (!block) {
      return c.json({ error: 'Block not found' }, 404);
    }

    return c.json({ data: block });
  })

  // POST /api/v1/blocks - Create a block
  .post('/', requirePermission('content:write'), zValidator('json', blockSchema), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const [newBlock] = await db.insert(blocks).values(data).returning();

    logger.info('blocks.created', 'Block created', { blockId: newBlock.id, contentId: data.contentId, requestId });

    return c.json({ data: newBlock }, 201);
  })

  // PUT /api/v1/blocks/:id - Update a block
  .put('/:id', requirePermission('content:write'), zValidator('json', blockUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');

    const existing = await db.query.blocks.findFirst({
      where: eq(blocks.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Block not found' }, 404);
    }

    const [updated] = await db.update(blocks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(blocks.id, id))
      .returning();

    logger.info('blocks.updated', 'Block updated', { blockId: id, requestId: c.get('requestId') });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/blocks/:id - Delete a block
  .delete('/:id', requirePermission('content:write'), async (c) => {
    const id = c.req.param('id');

    const existing = await db.query.blocks.findFirst({
      where: eq(blocks.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Block not found' }, 404);
    }

    await db.delete(blocks).where(eq(blocks.id, id));

    logger.info('blocks.deleted', 'Block deleted', { blockId: id, requestId: c.get('requestId') });

    return c.json({ success: true });
  })

  // PATCH /api/v1/blocks/reorder - Reorder blocks
  .patch('/reorder', requirePermission('content:write'), zValidator('json', blockReorderSchema), async (c) => {
    const { blocks: blockUpdates } = c.req.valid('json');

    for (const blockUpdate of blockUpdates) {
      await db.update(blocks)
        .set({ orderPosition: blockUpdate.orderPosition, updatedAt: new Date() })
        .where(eq(blocks.id, blockUpdate.id));
    }

    logger.info('blocks.reordered', 'Blocks reordered', { count: blockUpdates.length, requestId: c.get('requestId') });

    return c.json({ success: true });
  });