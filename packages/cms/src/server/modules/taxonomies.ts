import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { taxonomies, taxonomyTerms, contentTypeTaxonomy, contentTypes, contentTerms } from '../db/schema';
import { eq, asc, count, like, or, and, inArray, sql, SQL } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';

const taxonomyQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  // Taxonomy slug, used by the admin sidebar (`?type=category`, `?type=tag`).
  type: z.string().optional(),
});

const taxonomyCreateSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100),
  hierarchical: z.boolean().default(false),
  labels: z.record(z.string(), z.unknown()).default({}),
  meta: z.record(z.string(), z.unknown()).default({}),
});

const taxonomyUpdateSchema = taxonomyCreateSchema.partial();

const termQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
  search: z.string().optional(),
  parentId: z.string().uuid().optional(),
});

const termCreateSchema = z.object({
  taxonomyId: z.string().uuid(),
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  description: z.string().optional(),
  parentId: z.string().uuid().optional(),
  sortOrder: z.number().default(0),
  meta: z.record(z.string(), z.unknown()).default({}),
});

const termUpdateSchema = termCreateSchema.partial();

export const taxonomiesRoutes = new Hono()

  // GET /api/v1/taxonomies - List taxonomies
  .get('/', requirePermission('taxonomies:read'), zValidator('query', taxonomyQuerySchema), async (c) => {
    const { page, limit, search, type } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (search) {
      conditions.push(or(
        like(taxonomies.name, `%${search}%`),
        like(taxonomies.slug, `%${search}%`)
      ));
    }

    if (type) {
      conditions.push(eq(taxonomies.slug, type));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalResult] = await Promise.all([
      db.select().from(taxonomies)
        .where(whereClause)
        .orderBy(asc(taxonomies.name))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(taxonomies).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    // Fetch terms count for each taxonomy
    const taxonomyIds = items.map(t => t.id);
    const termsCounts = taxonomyIds.length > 0
      ? await db.select({
          taxonomyId: taxonomyTerms.taxonomyId,
          count: count(),
        })
        .from(taxonomyTerms)
        .where(inArray(taxonomyTerms.taxonomyId, taxonomyIds))
        .groupBy(taxonomyTerms.taxonomyId)
      : [];

    const countsMap = new Map(termsCounts.map(t => [t.taxonomyId, t.count]));

    const data = items.map(taxonomy => ({
      ...taxonomy,
      _count: {
        terms: countsMap.get(taxonomy.id) || 0,
      },
    }));

    return c.json({
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/taxonomies/:id - Get taxonomy
  .get('/:id', requirePermission('taxonomies:read'), async (c) => {
    const id = c.req.param('id');

    const taxonomy = await db.query.taxonomies.findFirst({
      where: eq(taxonomies.id, id),
      with: {
        contentTypes: {
          with: { contentType: { columns: { id: true, name: true, slug: true } } },
        },
      },
    });

    if (!taxonomy) {
      return c.json({ error: 'Taxonomy not found' }, 404);
    }

    return c.json({ data: taxonomy });
  })

  // POST /api/v1/taxonomies - Create taxonomy
  .post('/', requirePermission('taxonomies:write'), zValidator('json', taxonomyCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.taxonomies.findFirst({
      where: or(eq(taxonomies.name, data.name), eq(taxonomies.slug, data.slug)),
    });

    if (existing) {
      return c.json({ error: 'Taxonomy with this name or slug already exists' }, 409);
    }

    const [newTaxonomy] = await db.insert(taxonomies).values(data).returning();

    logger.info('taxonomy.created', 'Taxonomy created', { taxonomyId: newTaxonomy.id, requestId });

    return c.json({ data: newTaxonomy }, 201);
  })

  // PUT /api/v1/taxonomies/:id - Update taxonomy
  .put('/:id', requirePermission('taxonomies:write'), zValidator('json', taxonomyUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.taxonomies.findFirst({
      where: eq(taxonomies.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Taxonomy not found' }, 404);
    }

    if (data.name || data.slug) {
      const conflict = await db.query.taxonomies.findFirst({
        where: and(
          or(
            data.name ? eq(taxonomies.name, data.name) : sql`false`,
            data.slug ? eq(taxonomies.slug, data.slug) : sql`false`
          ),
          sql`${taxonomies.id} != ${id}`
        ),
      });

      if (conflict) {
        return c.json({ error: 'Taxonomy with this name or slug already exists' }, 409);
      }
    }

    const [updated] = await db.update(taxonomies)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(taxonomies.id, id))
      .returning();

    logger.info('taxonomy.updated', 'Taxonomy updated', { taxonomyId: id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/taxonomies/:id - Delete taxonomy
  .delete('/:id', requirePermission('taxonomies:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.taxonomies.findFirst({
      where: eq(taxonomies.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Taxonomy not found' }, 404);
    }

    await db.delete(taxonomies).where(eq(taxonomies.id, id));

    logger.info('taxonomy.deleted', 'Taxonomy deleted', { taxonomyId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/taxonomies/:id/content-types - Attach content type
  .post('/:id/content-types', requirePermission('taxonomies:write'), zValidator('json', z.object({
    contentTypeId: z.string().uuid(),
  })), async (c) => {
    const id = c.req.param('id');
    const { contentTypeId } = c.req.valid('json');
    const requestId = c.get('requestId');

    const taxonomy = await db.query.taxonomies.findFirst({
      where: eq(taxonomies.id, id),
    });

    if (!taxonomy) {
      return c.json({ error: 'Taxonomy not found' }, 404);
    }

    const contentType = await db.query.contentTypes.findFirst({
      where: eq(contentTypes.id, contentTypeId),
    });

    if (!contentType) {
      return c.json({ error: 'Content type not found' }, 404);
    }

    const existing = await db.query.contentTypeTaxonomy.findFirst({
      where: and(eq(contentTypeTaxonomy.taxonomyId, id), eq(contentTypeTaxonomy.contentTypeId, contentTypeId)),
    });

    if (existing) {
      return c.json({ error: 'Content type already attached' }, 409);
    }

    await db.insert(contentTypeTaxonomy).values({
      taxonomyId: id,
      contentTypeId,
    });

    logger.info('taxonomy.content_type_attached', 'Content type attached to taxonomy', { taxonomyId: id, contentTypeId, requestId });

    return c.json({ success: true });
  })

  // DELETE /api/v1/taxonomies/:id/content-types/:contentTypeId - Detach content type
  .delete('/:id/content-types/:contentTypeId', requirePermission('taxonomies:write'), async (c) => {
    const id = c.req.param('id');
    const contentTypeId = c.req.param('contentTypeId');
    const requestId = c.get('requestId');

    await db.delete(contentTypeTaxonomy)
      .where(and(eq(contentTypeTaxonomy.taxonomyId, id), eq(contentTypeTaxonomy.contentTypeId, contentTypeId)));

    logger.info('taxonomy.content_type_detached', 'Content type detached from taxonomy', { taxonomyId: id, contentTypeId, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/taxonomies/:id/terms - List terms
  .get('/:id/terms', requirePermission('taxonomies:read'), zValidator('query', termQuerySchema), async (c) => {
    const id = c.req.param('id');
    const { page, limit, search, parentId } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions: SQL<unknown>[] = [eq(taxonomyTerms.taxonomyId, id)];

    if (parentId !== undefined) {
      if (parentId === '') {
        conditions.push(sql`${taxonomyTerms.parentId} IS NULL`);
      } else {
        conditions.push(eq(taxonomyTerms.parentId, parentId));
      }
    }

    let whereClause = and(...conditions);

    if (search) {
      whereClause = and(
        whereClause,
        or(
          like(taxonomyTerms.name, `%${search}%`),
          like(taxonomyTerms.slug, `%${search}%`)
        )
      );
    }

    const [items, totalResult] = await Promise.all([
      db.select().from(taxonomyTerms)
        .where(whereClause)
        .orderBy(asc(taxonomyTerms.sortOrder), asc(taxonomyTerms.name))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(taxonomyTerms).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    // Fetch content count for each term
    const termIds = items.map(t => t.id);
    const contentCounts = termIds.length > 0
      ? await db.select({
          termId: contentTerms.taxonomyTermId,
          count: count(),
        })
        .from(contentTerms)
        .where(inArray(contentTerms.taxonomyTermId, termIds))
        .groupBy(contentTerms.taxonomyTermId)
      : [];

    const contentCountsMap = new Map(contentCounts.map(c => [c.termId, c.count]));

    const data = items.map(term => ({
      ...term,
      _count: {
        content: contentCountsMap.get(term.id) || 0,
      },
    }));

    return c.json({
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/taxonomies/:id/terms/:termId - Get term
  .get('/:id/terms/:termId', requirePermission('taxonomies:read'), async (c) => {
    const termId = c.req.param('termId');

    const term = await db.query.taxonomyTerms.findFirst({
      where: eq(taxonomyTerms.id, termId),
      with: {
        taxonomy: true,
        parent: true,
        children: true,
      },
    });

    if (!term) {
      return c.json({ error: 'Term not found' }, 404);
    }

    return c.json({ data: term });
  })

  // POST /api/v1/taxonomies/:id/terms - Create term
  .post('/:id/terms', requirePermission('taxonomies:write'), zValidator('json', termCreateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const taxonomy = await db.query.taxonomies.findFirst({
      where: eq(taxonomies.id, id),
    });

    if (!taxonomy) {
      return c.json({ error: 'Taxonomy not found' }, 404);
    }

    // Check slug uniqueness within taxonomy
    const existing = await db.query.taxonomyTerms.findFirst({
      where: and(eq(taxonomyTerms.taxonomyId, id), eq(taxonomyTerms.slug, data.slug)),
    });

    if (existing) {
      return c.json({ error: 'Term with this slug already exists in this taxonomy' }, 409);
    }

    const [newTerm] = await db.insert(taxonomyTerms).values({
      ...data,
      taxonomyId: id,
    }).returning();

    logger.info('taxonomy_term.created', 'Term created', { termId: newTerm.id, requestId });

    return c.json({ data: newTerm }, 201);
  })

  // PUT /api/v1/taxonomies/:id/terms/:termId - Update term
  .put('/:id/terms/:termId', requirePermission('taxonomies:write'), zValidator('json', termUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const termId = c.req.param('termId');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.taxonomyTerms.findFirst({
      where: and(eq(taxonomyTerms.id, termId), eq(taxonomyTerms.taxonomyId, id)),
    });

    if (!existing) {
      return c.json({ error: 'Term not found' }, 404);
    }

    if (data.slug && data.slug !== existing.slug) {
      const slugConflict = await db.query.taxonomyTerms.findFirst({
        where: and(eq(taxonomyTerms.taxonomyId, id), eq(taxonomyTerms.slug, data.slug)),
      });

      if (slugConflict) {
        return c.json({ error: 'Term with this slug already exists in this taxonomy' }, 409);
      }
    }

    const [updated] = await db.update(taxonomyTerms)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(taxonomyTerms.id, termId))
      .returning();

    logger.info('taxonomy_term.updated', 'Term updated', { termId, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/taxonomies/:id/terms/:termId - Delete term
  .delete('/:id/terms/:termId', requirePermission('taxonomies:delete'), async (c) => {
    const termId = c.req.param('termId');
    const requestId = c.get('requestId');

    const existing = await db.query.taxonomyTerms.findFirst({
      where: eq(taxonomyTerms.id, termId),
    });

    if (!existing) {
      return c.json({ error: 'Term not found' }, 404);
    }

    await db.delete(taxonomyTerms).where(eq(taxonomyTerms.id, termId));

    logger.info('taxonomy_term.deleted', 'Term deleted', { termId, requestId });

    return c.json({ success: true });
  });