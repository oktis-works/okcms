import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { menus, menuItems, content } from '../db/schema';
import { eq, asc, count, inArray, and, sql } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';

const menuQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(20),
});

const menuCreateSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100),
  location: z.string().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

const menuUpdateSchema = menuCreateSchema.partial();

const menuItemCreateSchema = z.object({
  menuId: z.string().uuid(),
  label: z.string().min(1).max(255),
  url: z.string().optional(),
  itemType: z.enum(['custom', 'home', 'page', 'post', 'content', 'archive', 'taxonomy']),
  contentId: z.string().uuid().optional(),
  orderPosition: z.number().default(0),
  parentId: z.string().uuid().optional(),
  meta: z.record(z.string(), z.unknown()).default({}),
});

const menuItemUpdateSchema = menuItemCreateSchema.partial();

const reorderSchema = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    parentId: z.string().uuid().nullable().optional(),
    orderPosition: z.number(),
  })),
});

export const menusRoutes = new Hono()

  // GET /api/v1/menus - List menus
  .get('/', requirePermission('menus:read'), zValidator('query', menuQuerySchema), async (c) => {
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const [items, totalResult] = await Promise.all([
      db.select().from(menus).orderBy(asc(menus.name)).limit(limit).offset(offset),
      db.select({ count: count() }).from(menus),
    ]);

    const total = Number(totalResult[0]?.count) || 0;

    // Fetch items count for each menu
    const menuIds = items.map(m => m.id);
    const itemsCounts = menuIds.length > 0
      ? await db.select({
          menuId: menuItems.menuId,
          count: count(),
        })
        .from(menuItems)
        .where(inArray(menuItems.menuId, menuIds))
        .groupBy(menuItems.menuId)
      : [];

    const countsMap = new Map(itemsCounts.map(i => [i.menuId, i.count]));

    const data = items.map(menu => ({
      ...menu,
      itemsCount: countsMap.get(menu.id) || 0,
    }));

    return c.json({
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/menus/:id - Get menu with items
  .get('/:id', requirePermission('menus:read'), async (c) => {
    const id = c.req.param('id');

    const menu = await db.query.menus.findFirst({
      where: eq(menus.id, id),
    });

    if (!menu) {
      return c.json({ error: 'Menu not found' }, 404);
    }

    const items = await db.query.menuItems.findMany({
      where: eq(menuItems.menuId, id),
      with: {
        content: { columns: { id: true, title: true, slug: true, contentTypeId: true } },
        parent: true,
      },
      orderBy: asc(menuItems.orderPosition),
    });

    // Build tree structure
    type MenuItemWithChildren = typeof items[0] & { children: MenuItemWithChildren[] };
    const itemsById = new Map(items.map(item => [item.id, { ...item, children: [] as MenuItemWithChildren[] }]));
    const rootItems: MenuItemWithChildren[] = [];

    for (const item of items) {
      const node = itemsById.get(item.id)!;
      if (item.parentId) {
        const parent = itemsById.get(item.parentId);
        if (parent) {
          parent.children.push(node);
        }
      } else {
        rootItems.push(node);
      }
    }

    return c.json({ data: { ...menu, items: rootItems } });
  })

  // POST /api/v1/menus - Create menu
  .post('/', requirePermission('menus:write'), zValidator('json', menuCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.menus.findFirst({
      where: eq(menus.slug, data.slug),
    });

    if (existing) {
      return c.json({ error: 'Menu with this slug already exists' }, 409);
    }

    const [newMenu] = await db.insert(menus).values(data).returning();

    logger.info('menu.created', 'Menu created', { menuId: newMenu.id, requestId });

    return c.json({ data: newMenu }, 201);
  })

  // PUT /api/v1/menus/:id - Update menu
  .put('/:id', requirePermission('menus:write'), zValidator('json', menuUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.menus.findFirst({
      where: eq(menus.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Menu not found' }, 404);
    }

    if (data.slug && data.slug !== existing.slug) {
      const slugConflict = await db.query.menus.findFirst({
        where: and(eq(menus.slug, data.slug), sql`${menus.id} != ${id}`),
      });

      if (slugConflict) {
        return c.json({ error: 'Menu with this slug already exists' }, 409);
      }
    }

    const [updated] = await db.update(menus)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(menus.id, id))
      .returning();

    logger.info('menu.updated', 'Menu updated', { menuId: id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/menus/:id - Delete menu
  .delete('/:id', requirePermission('menus:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.menus.findFirst({
      where: eq(menus.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Menu not found' }, 404);
    }

    await db.transaction(async (tx) => {
      await tx.delete(menus).where(eq(menus.id, id));
    });

    logger.info('menu.deleted', 'Menu deleted', { menuId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/menus/location/:location - Get menu by location
  .get('/location/:location', async (c) => {
    const location = c.req.param('location');

    const menu = await db.query.menus.findFirst({
      where: eq(menus.location, location),
      with: {
        items: {
          with: {
            content: { columns: { id: true, title: true, slug: true } },
            children: true,
          },
          orderBy: asc(menuItems.orderPosition),
        },
      },
    });

    if (!menu) {
      return c.json({ data: null });
    }

    // Build tree
    type MenuItemWithChildren = typeof menu.items[0] & { children: MenuItemWithChildren[] };
    const itemsById = new Map(menu.items.map(item => [item.id, { ...item, children: [] as MenuItemWithChildren[] }]));
    const rootItems: MenuItemWithChildren[] = [];

    for (const item of menu.items) {
      const node = itemsById.get(item.id)!;
      if (item.parentId) {
        const parent = itemsById.get(item.parentId);
        if (parent) parent.children.push(node);
      } else {
        rootItems.push(node);
      }
    }

    return c.json({ data: { ...menu, items: rootItems } });
  })

  // POST /api/v1/menus/:id/items - Create menu item
  .post('/:id/items', requirePermission('menus:write'), zValidator('json', menuItemCreateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const menu = await db.query.menus.findFirst({
      where: eq(menus.id, id),
    });

    if (!menu) {
      return c.json({ error: 'Menu not found' }, 404);
    }

    // Validate contentId if provided
    if (data.contentId) {
      const contentItem = await db.query.content.findFirst({
        where: eq(content.id, data.contentId),
        columns: { id: true },
      });
      if (!contentItem) {
        return c.json({ error: 'Content not found' }, 404);
      }
    }

    const [newItem] = await db.insert(menuItems).values({
      ...data,
      menuId: id,
    }).returning();

    logger.info('menu_item.created', 'Menu item created', { itemId: newItem.id, requestId });

    return c.json({ data: newItem }, 201);
  })

  // PUT /api/v1/menus/:id/items/:itemId - Update menu item
  .put('/:id/items/:itemId', requirePermission('menus:write'), zValidator('json', menuItemUpdateSchema), async (c) => {
    const itemId = c.req.param('itemId');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.menuItems.findFirst({
      where: eq(menuItems.id, itemId),
    });

    if (!existing) {
      return c.json({ error: 'Menu item not found' }, 404);
    }

    if (data.contentId) {
      const contentItem = await db.query.content.findFirst({
        where: eq(content.id, data.contentId),
        columns: { id: true },
      });
      if (!contentItem) {
        return c.json({ error: 'Content not found' }, 404);
      }
    }

    const [updated] = await db.update(menuItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(menuItems.id, itemId))
      .returning();

    logger.info('menu_item.updated', 'Menu item updated', { itemId, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/menus/:id/items/:itemId - Delete menu item
  .delete('/:id/items/:itemId', requirePermission('menus:delete'), async (c) => {
    const itemId = c.req.param('itemId');
    const requestId = c.get('requestId');

    const existing = await db.query.menuItems.findFirst({
      where: eq(menuItems.id, itemId),
    });

    if (!existing) {
      return c.json({ error: 'Menu item not found' }, 404);
    }

    await db.delete(menuItems).where(eq(menuItems.id, itemId));

    logger.info('menu_item.deleted', 'Menu item deleted', { itemId, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/menus/:id/reorder - Reorder menu items
  .post('/:id/reorder', requirePermission('menus:write'), zValidator('json', reorderSchema), async (c) => {
    const id = c.req.param('id');
    const { items } = c.req.valid('json');
    const requestId = c.get('requestId');

    await db.transaction(async (tx) => {
      for (const item of items) {
        await tx.update(menuItems)
          .set({ parentId: item.parentId || null, orderPosition: item.orderPosition, updatedAt: new Date() })
          .where(eq(menuItems.id, item.id));
      }
    });

    logger.info('menu.reordered', 'Menu items reordered', { menuId: id, count: items.length, requestId });

    return c.json({ success: true });
  });