import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { db } from '../db';
import { content, contentTypes, contentMeta, contentRevisions, contentTerms, contentTypeTaxonomy, taxonomies, taxonomyTerms, fieldTypeGroups, fieldGroupFields, users, previewTokens, themes, contentLocks } from '../db/schema';
import { eq, desc, asc, like, or, and, count, sql, inArray, gte, lte } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';

import { emitHook } from '../plugins/hooks';
import { createNotification } from '../utils/notifications';
import { fireWebhookEvent } from '../utils/webhook-events';

/** Mirror the `meta` object into `content_meta` rows (one row per key). */
async function syncContentMeta(
  contentId: string,
  contentTypeId: string,
  meta: Record<string, unknown> | null | undefined
) {
  await db.delete(contentMeta).where(eq(contentMeta.contentId, contentId));

  const entries = Object.entries(meta ?? {}).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return;

  await db.insert(contentMeta).values(
    entries.map(([metaKey, metaValue]) => ({
      contentId,
      contentTypeId,
      metaKey,
      metaValue: metaValue as any,
    }))
  );
}

/**
 * Queues a content webhook through the shared dispatcher.
 * See FUNCIONALIDADES.md §13 and diagramas/webhooks.mmd.
 */
async function fireContentWebhooks(event: string, content: unknown) {
  await fireWebhookEvent(event, { content });
}

const CONTENT_LOCK_TTL_MS = 15 * 60 * 1000;

async function getActiveContentLock(contentId: string) {
  const lock = await db.query.contentLocks.findFirst({
    where: eq(contentLocks.contentId, contentId),
    with: { user: { columns: { id: true, name: true, email: true } } },
  });
  return lock && lock.expiresAt > new Date() ? lock : null;
}

const contentQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional(),
  contentType: z.string().optional(),
  author: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'publishedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const contentCreateSchema = z.object({
  contentTypeId: z.string().uuid(),
  title: z.string().min(1).max(500),
  slug: z.string().min(1).max(500).optional(),
  excerpt: z.string().optional(),
  body: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).default('DRAFT'),
  seo: z.record(z.string(), z.unknown()).default({}),
  featuredImageId: z.string().uuid().optional(),
  parentId: z.string().uuid().optional(),
  locale: z.string().default('pt-BR'),
  meta: z.record(z.string(), z.unknown()).default({}),
  termIds: z.array(z.string().uuid()).optional(),
});

const contentUpdateSchema = contentCreateSchema.partial();

const contentBulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  action: z.enum(['publish', 'draft', 'trash']),
});

/** Replace the taxonomy terms linked to a content item. */
export async function syncContentTerms(contentId: string, termIds: string[] | undefined | null): Promise<void> {
  if (termIds == undefined) return;

  await db.delete(contentTerms).where(eq(contentTerms.contentId, contentId));
  if (termIds.length === 0) return;

  await db.insert(contentTerms)
    .values(termIds.map((taxonomyTermId) => ({ contentId, taxonomyTermId })))
    .onConflictDoNothing();
}

/**
 * Returns field builder fields of type `taxonomy` for the given content type.
 * These fields store their term selection in `content.meta[fieldName]` and
 * must also be persisted to `contentTerms` (the same single source of truth
 * used by the "Categories and Tags" section backed by `contentTypeTaxonomy`).
 * Every taxonomy field writes to contentTerms — there is no optional flag.
 */
export async function getTaxonomyFields(contentTypeId: string): Promise<Array<{ fieldName: string; config: Record<string, unknown> }>> {
  const groups = await db.query.fieldTypeGroups.findMany({
    where: eq(fieldTypeGroups.active, true),
  });

  const result: Array<{ fieldName: string; config: Record<string, unknown> }> = [];

  for (const group of groups) {
    const fields = await db.query.fieldGroupFields.findMany({
      where: eq(fieldGroupFields.fieldGroupId, group.id),
    });

    for (const field of fields) {
      if (field.type === 'taxonomy') {
        const config = field.config as Record<string, unknown>;
        result.push({
          fieldName: field.fieldName,
          config,
        });
      }
    }
  }

  return result;
}

/**
 * Extract term IDs from a field value. Accepts a single string ID, an array
 * of string IDs, or nothing. Empty strings are ignored.
 */
export function extractTermIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v) => typeof v === 'string' && v !== '').map(String);
  }
  if (typeof value === 'string' && value !== '') {
    return [value];
  }
  return [];
}

/**
 * Validates that every term ID exists and belongs to the given taxonomy.
 * Throws a plain Error (caught by Hono's error handler) if any ID is invalid.
 */
export async function validateTermIds(taxonomyId: string, termIds: string[]): Promise<void> {
  if (termIds.length === 0) return;

  const terms = await db.query.taxonomyTerms.findMany({
    where: and(
      eq(taxonomyTerms.taxonomyId, taxonomyId),
      inArray(taxonomyTerms.id, termIds),
    ),
    columns: { id: true },
  });

  const foundIds = new Set(terms.map((t) => t.id));
  const invalid = termIds.filter((id) => !foundIds.has(id));

  if (invalid.length > 0) {
    throw new Error(`Invalid term IDs for taxonomy ${taxonomyId}: ${invalid.join(', ')}`);
  }
}

export const contentRoutes = new Hono()

  // GET /api/v1/content - List content
  .get('/', requirePermission('content:read'), zValidator('query', contentQuerySchema), async (c) => {
    const { page, limit, search, status, contentType, author, dateFrom, dateTo, sortBy, sortOrder } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (search) {
      conditions.push(or(
        like(content.title, `%${search}%`),
        like(content.excerpt || '', `%${search}%`),
        like(content.slug, `%${search}%`)
      ));
    }

    if (status) {
      conditions.push(eq(content.status, status));
    }

    if (contentType) {
      // Accept either the content type id (UUID) or its slug.
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contentType);
      if (isUuid) {
        conditions.push(eq(content.contentTypeId, contentType));
      } else {
        const type = await db.query.contentTypes.findFirst({
          where: eq(contentTypes.slug, contentType),
        });
        if (!type) {
          return c.json({ data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
        }
        conditions.push(eq(content.contentTypeId, type.id));
      }
    }

    if (author) {
      conditions.push(eq(content.authorId, author));
    }

    if (dateFrom) conditions.push(gte(content.createdAt, new Date(dateFrom)));
    if (dateTo) conditions.push(lte(content.createdAt, new Date(dateTo)));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalResult] = await Promise.all([
      db.select({
        id: content.id,
        contentTypeId: content.contentTypeId,
        authorId: content.authorId,
        parentId: content.parentId,
        translationOf: content.translationOf,
        locale: content.locale,
        title: content.title,
        slug: content.slug,
        excerpt: content.excerpt,
        status: content.status,
        seo: content.seo,
        featuredImageId: content.featuredImageId,
        publishedAt: content.publishedAt,
        createdAt: content.createdAt,
        updatedAt: content.updatedAt,
        contentType: {
          id: contentTypes.id,
          name: contentTypes.name,
          slug: contentTypes.slug,
        },
        author: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(content)
      .leftJoin(contentTypes, eq(content.contentTypeId, contentTypes.id))
      .leftJoin(users, eq(content.authorId, users.id))
      .where(whereClause)
      .orderBy(sortOrder === 'asc' ? asc(content[sortBy]) : desc(content[sortBy]))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(content).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  })

  // GET /api/v1/content/:id - Get single content
  .get('/:id', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');

    const item = await db.query.content.findFirst({
      where: eq(content.id, id),
      with: {
        contentType: true,
        author: {
          columns: { id: true, name: true, email: true, avatarUrl: true },
        },
        featuredImage: true,
        meta: true,
        terms: {
          with: {
            term: {
              with: { taxonomy: true },
            },
          },
        },
      },
    });

    if (!item) {
      return c.json({ error: 'Content not found' }, 404);
    }

    return c.json({
      data: {
        ...item,
        fields: Object.fromEntries((item.meta ?? []).map((row) => [row.metaKey, row.metaValue])),
      },
    });
  })

  // PATCH /api/v1/content/bulk - Apply one safe state transition to many items
  .patch('/bulk', requirePermission('content:write'), zValidator('json', contentBulkSchema), async (c) => {
    const { ids, action } = c.req.valid('json');
    const now = new Date();
    const update = action === 'publish'
      ? { status: 'PUBLISHED' as const, publishedAt: now, updatedAt: now }
      : action === 'draft'
        ? { status: 'DRAFT' as const, publishedAt: null, updatedAt: now }
        : { status: 'TRASHED' as const, updatedAt: now };

    const updated = await db.update(content)
      .set(update)
      .where(inArray(content.id, ids))
      .returning({ id: content.id });
    return c.json({ success: true, updated: updated.length });
  })

  // POST /api/v1/content - Create content
  .post('/', requirePermission('content:write'), zValidator('json', contentCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const { termIds, ...contentData } = data;
    const user = c.get('user');
    const requestId = c.get('requestId');

    // Generate slug if not provided
    let slug = data.slug;
    if (!slug) {
      slug = data.title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }

    await emitHook('content.beforeCreate', { data, userId: user.id });

    // Check slug uniqueness within content type
    const existing = await db.query.content.findFirst({
      where: and(eq(content.contentTypeId, data.contentTypeId), eq(content.slug, slug)),
    });

    if (existing) {
      return c.json({ error: 'Slug already exists for this content type' }, 409);
    }

    const [newContent] = await db.insert(content).values({
      ...contentData,
      slug,
      authorId: user.id,
      body: data.body,
      seo: data.seo,
      meta: data.meta,
      status: data.status,
    }).returning();

    // Create initial revision
    await db.insert(contentRevisions).values({
      contentId: newContent.id,
      authorId: user.id,
      title: newContent.title,
      body: newContent.body,
      meta: newContent.meta,
      seo: newContent.seo,
      status: newContent.status,
      changeSummary: 'Initial creation',
    });

    await syncContentMeta(newContent.id, newContent.contentTypeId, data.meta);

    // Collect all term IDs: from the payload `termIds` (Categories & Tags
    // section backed by contentTypeTaxonomy) AND from taxonomy-type field
    // builder fields (stored in meta). Both write to the same single source
    // of truth: contentTerms. Every taxonomy field writes to contentTerms.
    const taxonomyFields = await getTaxonomyFields(newContent.contentTypeId);
    const metaTermIds: string[] = [];
    for (const tf of taxonomyFields) {
      const ids = extractTermIds((data.meta as Record<string, unknown>)?.[tf.fieldName]);
      await validateTermIds(String(tf.config.taxonomy ?? ''), ids);
      metaTermIds.push(...ids);
    }

    const allTermIds = Array.from(new Set([...(termIds ?? []), ...metaTermIds]));
    await syncContentTerms(newContent.id, allTermIds);
    await emitHook('content.afterCreate', { content: newContent, userId: user.id });
    await fireContentWebhooks('content.created', newContent);

    logger.info('content.created', 'Content created', { contentId: newContent.id, requestId });

    return c.json({ data: newContent }, 201);
  })

  // PUT /api/v1/content/:id - Update content
  .put('/:id', requirePermission('content:write'), zValidator('json', contentUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const { termIds, ...updateFields } = data;
    const user = c.get('user');
    const requestId = c.get('requestId');

    const activeLock = await getActiveContentLock(id);
    if (activeLock && activeLock.userId !== user.id) {
      return c.json({
        error: 'Content is locked by another user',
        lock: { user: activeLock.user, expiresAt: activeLock.expiresAt },
      }, 409);
    }

    const existing = await db.query.content.findFirst({
      where: eq(content.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Content not found' }, 404);
    }

    // Check slug uniqueness if changed
    if (data.slug && data.slug !== existing.slug) {
      const slugConflict = await db.query.content.findFirst({
        where: and(
          eq(content.contentTypeId, existing.contentTypeId),
          eq(content.slug, data.slug)
        ),
      });

      if (slugConflict) {
        return c.json({ error: 'Slug already exists for this content type' }, 409);
      }
    }

    const updateData: Record<string, unknown> = { ...updateFields, updatedAt: new Date() };

    // Handle status changes
    if (data.status === 'PUBLISHED' && existing.status !== 'PUBLISHED') {
      updateData.publishedAt = new Date();
      await emitHook('content.beforePublish', { content: existing, userId: user.id });
    }

    await emitHook('content.beforeUpdate', { content: existing, data, userId: user.id });

    const [updated] = await db.update(content)
      .set(updateData)
      .where(eq(content.id, id))
      .returning();

    // Create revision
    await db.insert(contentRevisions).values({
      contentId: id,
      authorId: user.id,
      title: updated.title,
      body: updated.body,
      meta: updated.meta,
      seo: updated.seo,
      status: updated.status,
      changeSummary: 'Content updated',
    });

    if (data.meta !== undefined) {
      await syncContentMeta(id, updated.contentTypeId, data.meta);
    }

    // Collect all term IDs: from the payload `termIds` (Categories & Tags
    // section backed by contentTypeTaxonomy) AND from taxonomy-type field
    // builder fields (stored in meta). Both write to the same single source
    // of truth: contentTerms. Every taxonomy field writes to contentTerms.
    const taxonomyFields = await getTaxonomyFields(updated.contentTypeId);
    const metaTermIds: string[] = [];
    for (const tf of taxonomyFields) {
      const ids = extractTermIds((data.meta as Record<string, unknown>)?.[tf.fieldName]);
      await validateTermIds(String(tf.config.taxonomy ?? ''), ids);
      metaTermIds.push(...ids);
    }

    const allTermIds = Array.from(new Set([...(termIds ?? []), ...metaTermIds]));
    await syncContentTerms(id, allTermIds);

    await emitHook('content.afterUpdate', { content: updated, userId: user.id });
    await fireContentWebhooks('content.updated', updated);
    if (data.status === 'PUBLISHED' && existing.status !== 'PUBLISHED') {
      await emitHook('content.afterPublish', { content: updated, userId: user.id });
      await fireContentWebhooks('content.published', updated);
    }

    logger.info('content.updated', 'Content updated', { contentId: id, requestId });

    return c.json({ data: updated });
  })

  // GET /api/v1/content/:id/lock - Inspect the current edit lock
  .get('/:id/lock', requirePermission('content:read'), async (c) => {
    const lock = await getActiveContentLock(c.req.param('id'));
    return c.json({ data: lock });
  })

  // POST /api/v1/content/:id/lock - Acquire or renew an edit lock
  .post('/:id/lock', requirePermission('content:write'), async (c) => {
    const contentId = c.req.param('id');
    const user = c.get('user');
    const existing = await db.query.contentLocks.findFirst({ where: eq(contentLocks.contentId, contentId) });
    const now = new Date();

    if (existing && existing.expiresAt > now && existing.userId !== user.id) {
      return c.json({ error: 'Content is locked by another user', expiresAt: existing.expiresAt }, 409);
    }

    const expiresAt = new Date(now.getTime() + CONTENT_LOCK_TTL_MS);
    const [lock] = existing
      ? await db.update(contentLocks)
        .set({ userId: user.id, acquiredAt: existing.userId === user.id ? existing.acquiredAt : now, expiresAt, updatedAt: now })
        .where(eq(contentLocks.contentId, contentId))
        .returning()
      : await db.insert(contentLocks)
        .values({ contentId, userId: user.id, acquiredAt: now, expiresAt, updatedAt: now })
        .returning();

    return c.json({ data: lock });
  })

  // DELETE /api/v1/content/:id/lock - Release an edit lock
  .delete('/:id/lock', requirePermission('content:write'), async (c) => {
    const contentId = c.req.param('id');
    const user = c.get('user');
    await db.delete(contentLocks).where(and(eq(contentLocks.contentId, contentId), eq(contentLocks.userId, user.id)));
    return c.json({ success: true });
  })

  // GET /api/v1/content/:id/translations - List translations of a content item
  .get('/:id/translations', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');

    const item = await db.query.content.findFirst({ where: eq(content.id, id) });
    if (!item) {
      return c.json({ error: 'Content not found' }, 404);
    }

    const rootId = item.translationOf ?? item.id;

    const translations = await db
      .select({
        id: content.id,
        locale: content.locale,
        title: content.title,
        slug: content.slug,
        status: content.status,
        translationOf: content.translationOf,
        updatedAt: content.updatedAt,
      })
      .from(content)
      .where(or(eq(content.id, rootId), eq(content.translationOf, rootId)));

    return c.json({ data: translations, rootId });
  })

  // POST /api/v1/content/:id/translate - Create a translation for this content
  .post('/:id/translate', requirePermission('content:write'), zValidator('json', z.object({
    locale: z.string().min(2).max(10),
    title: z.string().optional(),
    slug: z.string().optional(),
  })), async (c) => {
    const id = c.req.param('id');
    const { locale, title, slug } = c.req.valid('json');
    const user = c.get('user');

    const source = await db.query.content.findFirst({ where: eq(content.id, id) });
    if (!source) {
      return c.json({ error: 'Content not found' }, 404);
    }

    if (source.locale === locale) {
      return c.json({ error: 'Source content already uses this locale' }, 400);
    }

    const rootId = source.translationOf ?? source.id;

    const existing = await db.query.content.findFirst({
      where: and(eq(content.translationOf, rootId), eq(content.locale, locale)),
    });

    if (existing) {
      return c.json({ error: 'Translation for this locale already exists' }, 409);
    }

    const [translation] = await db.insert(content).values({
      contentTypeId: source.contentTypeId,
      authorId: user.id,
      translationOf: rootId,
      locale,
      title: title || source.title,
      slug: slug || `${source.slug}-${locale.toLowerCase()}`,
      excerpt: source.excerpt,
      body: source.body,
      status: 'DRAFT',
      seo: source.seo,
      featuredImageId: source.featuredImageId,
      meta: source.meta,
    }).returning();

    await syncContentMeta(translation.id, translation.contentTypeId, source.meta as Record<string, unknown>);
    await emitHook('content.afterTranslate', {
      source,
      translation,
      userId: user.id,
    });
    await fireContentWebhooks('content.translated', translation);

    return c.json({ data: translation }, 201);
  })

  // POST /api/v1/content/:id/publish - Publish content
  .post('/:id/publish', requirePermission('content:publish'), async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const existing = await db.query.content.findFirst({
      where: eq(content.id, id),
      with: {
        contentType: true,
      },
    });

    if (!existing) {
      return c.json({ error: 'Content not found' }, 404);
    }

    // Check if content type supports publishing
    const supports = existing.contentType?.supports as Record<string, any> | undefined;
    if (supports?.publish === false) {
      return c.json({ error: 'Publishing is not supported for this content type' }, 400);
    }

    if (existing.status === 'PUBLISHED') {
      return c.json({ error: 'Content already published' }, 400);
    }

    const [updated] = await db.update(content)
      .set({ status: 'PUBLISHED', publishedAt: new Date(), updatedAt: new Date() })
      .where(eq(content.id, id))
      .returning();

    // Create revision
    await db.insert(contentRevisions).values({
      contentId: id,
      authorId: user.id,
      title: updated.title,
      body: updated.body,
      meta: updated.meta,
      seo: updated.seo,
      status: 'PUBLISHED',
      changeSummary: 'Content published',
    });

    await emitHook('content.afterPublish', { content: updated, userId: user.id });
    await fireContentWebhooks('content.published', updated);

    if (updated.authorId && updated.authorId !== user.id) {
      await createNotification({
        userId: updated.authorId,
        type: 'content.published',
        title: 'notifications.contentPublished',
        body: JSON.stringify({ title: updated.title }),
        entityType: 'content',
        entityId: updated.id,
      });
    }

    logger.info('content.published', 'Content published', { contentId: id, requestId });

    return c.json({ data: updated });
  })

  // POST /api/v1/content/:id/unpublish - Unpublish content
  .post('/:id/unpublish', requirePermission('content:publish'), async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const existing = await db.query.content.findFirst({
      where: eq(content.id, id),
      with: {
        contentType: true,
      },
    });

    if (!existing) {
      return c.json({ error: 'Content not found' }, 404);
    }

    // Check if content type supports unpublishing
    const supports = existing.contentType?.supports as Record<string, any> | undefined;
    if (supports?.publish === false) {
      return c.json({ error: 'Unpublishing is not supported for this content type' }, 400);
    }

    if (existing.status !== 'PUBLISHED') {
      return c.json({ error: 'Content is not published' }, 400);
    }

    const [updated] = await db.update(content)
      .set({ status: 'DRAFT', publishedAt: null, updatedAt: new Date() })
      .where(eq(content.id, id))
      .returning();

    // Create revision
    await db.insert(contentRevisions).values({
      contentId: id,
      authorId: user.id,
      title: updated.title,
      body: updated.body,
      meta: updated.meta,
      seo: updated.seo,
      status: 'DRAFT',
      changeSummary: 'Content unpublished',
    });

    await emitHook('content.afterUnpublish', { content: updated, userId: user.id });
    await fireContentWebhooks('content.unpublished', updated);

    logger.info('content.unpublished', 'Content unpublished', { contentId: id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/content/:id - Move to trash
  .delete('/:id', requirePermission('content:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.content.findFirst({
      where: eq(content.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Content not found' }, 404);
    }

    await emitHook('content.beforeDelete', { content: existing });

    if (existing.status === 'TRASHED') {
      // Permanent delete
      await db.delete(content).where(eq(content.id, id));
      await emitHook('content.afterDelete', { content: existing });
      await fireContentWebhooks('content.deleted', existing);
      logger.info('content.deleted_permanent', 'Content permanently deleted', { contentId: id, requestId });
      return c.json({ success: true });
    }

    // Soft delete - move to trash
    await db.update(content)
      .set({ status: 'TRASHED', updatedAt: new Date() })
      .where(eq(content.id, id));

    await fireContentWebhooks('content.trashed', existing);
    logger.info('content.trashed', 'Content moved to trash', { contentId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/content-types - List content types
  // Each type carries its attached taxonomies, so the admin sidebar can build
  // one menu per type without a request per type.
  .get('/types/list', requirePermission('content:read'), async (c) => {
    const types = await db.select().from(contentTypes).orderBy(asc(contentTypes.name));

    const links = await db
      .select({
        contentTypeId: contentTypeTaxonomy.contentTypeId,
        id: taxonomies.id,
        name: taxonomies.name,
        slug: taxonomies.slug,
        hierarchical: taxonomies.hierarchical,
        labels: taxonomies.labels,
      })
      .from(contentTypeTaxonomy)
      .innerJoin(taxonomies, eq(contentTypeTaxonomy.taxonomyId, taxonomies.id))
      .orderBy(asc(taxonomies.name));

    const byType = new Map<string, typeof links>();
    for (const link of links) {
      const list = byType.get(link.contentTypeId) ?? [];
      list.push(link);
      byType.set(link.contentTypeId, list);
    }

    return c.json({
      data: types.map((type) => ({
        ...type,
        taxonomies: (byType.get(type.id) ?? []).map(({ contentTypeId: _contentTypeId, ...tax }) => tax),
      })),
    });
  })

  // GET /api/v1/content/types/:id/taxonomies - Taxonomies attached to a content type
  .get('/types/:id/taxonomies', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');

    const items = await db
      .select({
        id: taxonomies.id,
        name: taxonomies.name,
        slug: taxonomies.slug,
        hierarchical: taxonomies.hierarchical,
        labels: taxonomies.labels,
      })
      .from(contentTypeTaxonomy)
      .innerJoin(taxonomies, eq(contentTypeTaxonomy.taxonomyId, taxonomies.id))
      .where(eq(contentTypeTaxonomy.contentTypeId, id))
      .orderBy(asc(taxonomies.name));

    return c.json({ data: items });
  })

  // GET /api/v1/content-types/:id - Get content type
  .get('/types/:id', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');
    const type = await db.query.contentTypes.findFirst({
      where: eq(contentTypes.id, id),
    });

    if (!type) {
      return c.json({ error: 'Content type not found' }, 404);
    }

    return c.json({ data: type });
  })

  // POST /api/v1/content-types - Create content type
  .post('/types', requirePermission('content:write'), zValidator('json', z.object({
    name: z.string().min(1).max(100),
    slug: z.string().min(1).max(100),
    pluralLabel: z.string().optional(),
    singularLabel: z.string().optional(),
    hasArchive: z.boolean().default(false),
    singleton: z.boolean().default(false),
    supports: z.record(z.string(), z.unknown()).default({}),
    defaultFields: z.record(z.string(), z.unknown()).default({}),
    meta: z.record(z.string(), z.unknown()).default({}),
  })), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.contentTypes.findFirst({
      where: or(eq(contentTypes.name, data.name), eq(contentTypes.slug, data.slug)),
    });

    if (existing) {
      return c.json({ error: 'Content type with this name or slug already exists' }, 409);
    }

    const [newType] = await db.insert(contentTypes).values(data).returning();

    logger.info('content_type.created', 'Content type created', { typeId: newType.id, requestId });

    return c.json({ data: newType }, 201);
  })

  // PUT /api/v1/content-types/:id - Update content type
  .put('/types/:id', requirePermission('content:write'), zValidator('json', z.object({
    name: z.string().min(1).max(100).optional(),
    slug: z.string().min(1).max(100).optional(),
    pluralLabel: z.string().optional(),
    singularLabel: z.string().optional(),
    hasArchive: z.boolean().optional(),
    singleton: z.boolean().optional(),
    supports: z.record(z.string(), z.unknown()).optional(),
    defaultFields: z.record(z.string(), z.unknown()).optional(),
    meta: z.record(z.string(), z.unknown()).optional(),
  })), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.contentTypes.findFirst({
      where: eq(contentTypes.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Content type not found' }, 404);
    }

    // Check uniqueness
    if (data.name || data.slug) {
      const conflict = await db.query.contentTypes.findFirst({
        where: and(
          or(
            data.name ? eq(contentTypes.name, data.name) : sql`false`,
            data.slug ? eq(contentTypes.slug, data.slug) : sql`false`
          ),
          sql`${contentTypes.id} != ${id}`
        ),
      });

      if (conflict) {
        return c.json({ error: 'Content type with this name or slug already exists' }, 409);
      }
    }

    const [updated] = await db.update(contentTypes)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(contentTypes.id, id))
      .returning();

    logger.info('content_type.updated', 'Content type updated', { typeId: id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/content-types/:id - Delete content type
  .delete('/types/:id', requirePermission('content:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.contentTypes.findFirst({
      where: eq(contentTypes.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Content type not found' }, 404);
    }

    // Check if content type has content
    const contentCount = await db.select({ count: count() })
      .from(content)
      .where(eq(content.contentTypeId, id));

    if (contentCount[0].count > 0) {
      return c.json({ error: 'Cannot delete content type with existing content' }, 400);
    }

    await db.delete(contentTypes).where(eq(contentTypes.id, id));

    logger.info('content_type.deleted', 'Content type deleted', { typeId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/content/:id/preview-tokens - List preview tokens for content
  .get('/:id/preview-tokens', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');
    const tokens = await db.query.previewTokens.findMany({
      where: eq(previewTokens.contentId, id),
      orderBy: desc(previewTokens.createdAt),
    });
    return c.json({ data: tokens });
  })

  // POST /api/v1/content/:id/preview-token - Generate preview token for content
  .post('/:id/preview-token', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const existing = await db.query.content.findFirst({
      where: eq(content.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Content not found' }, 404);
    }

    // Get active theme for preview
    const activeTheme = await db.query.themes.findFirst({
      where: eq(themes.status, 'ACTIVE'),
    });

    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const ttlMinutes = body.ttlMinutes as number | undefined;
    const isMultiUse = body.isMultiUse as boolean | undefined;

    const token = randomUUID();
    const expiresAt = new Date(Date.now() + (ttlMinutes || 30) * 60 * 1000);

    await db.insert(previewTokens).values({
      token,
      contentId: id,
      themeId: activeTheme?.id || null,
      userId: user.id,
      type: 'preview',
      expiresAt,
      isMultiUse: isMultiUse || false,
    });

    logger.info('content.preview_token', 'Preview token generated', { contentId: id, token, expiresAt, requestId });

    const frontendUrl = (c.env as { FRONTEND_URL?: string }).FRONTEND_URL || '';
    const previewUrl = `${frontendUrl}/preview/${token}`;

    return c.json({
      token,
      url: previewUrl,
      expiresAt: expiresAt.toISOString(),
      isMultiUse: isMultiUse || false,
    });
  })

  // DELETE /api/v1/preview-tokens/:id - Revoke preview token
  .delete('/preview-tokens/:id', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    await db.delete(previewTokens).where(eq(previewTokens.id, id));

    logger.info('preview_token.revoked', 'Preview token revoked', { tokenId: id, requestId });

    return c.json({ success: true });
  });
