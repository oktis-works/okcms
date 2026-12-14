import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { contentRevisions, content, users } from '../db/schema';
import { eq, desc, count, and, sql } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';
import { diffLines } from 'diff';

const revisionQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

const restoreSchema = z.object({
  revisionId: z.string().uuid(),
});

export const revisionsRoutes = new Hono()

  // GET /api/v1/content/:id/revisions - List revisions for content
  .get('/content/:id/revisions', requirePermission('content:read'), zValidator('query', revisionQuerySchema), async (c) => {
    const contentId = c.req.param('id');
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const [items, totalResult] = await Promise.all([
      db.select({
        id: contentRevisions.id,
        contentId: contentRevisions.contentId,
        authorId: contentRevisions.authorId,
        title: contentRevisions.title,
        status: contentRevisions.status,
        changeSummary: contentRevisions.changeSummary,
        createdAt: contentRevisions.createdAt,
        author: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(contentRevisions)
      .leftJoin(users, eq(contentRevisions.authorId, users.id))
      .where(eq(contentRevisions.contentId, contentId))
      .orderBy(desc(contentRevisions.createdAt))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(contentRevisions).where(eq(contentRevisions.contentId, contentId)),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/content/revisions/:id - Get single revision with diff
  .get('/content/revisions/:id', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');

    const revision = await db.query.contentRevisions.findFirst({
      where: eq(contentRevisions.id, id),
      with: {
        author: { columns: { id: true, name: true, email: true, avatarUrl: true } },
        content: { columns: { id: true, title: true, body: true, meta: true, seo: true, status: true } },
      },
    });

    if (!revision) {
      return c.json({ error: 'Revision not found' }, 404);
    }

    // Generate diff against current content
    const currentContent = revision.content;
    const diff = generateDiff(currentContent, {
      title: revision.title,
      body: revision.body,
      meta: revision.meta,
      seo: revision.seo,
      status: revision.status,
    });

    return c.json({
      data: {
        ...revision,
        diff,
      },
    });
  })

  // GET /api/v1/revisions/content/revisions/:id/diff - Diff of a revision against current content
  .get('/content/revisions/:id/diff', requirePermission('content:read'), async (c) => {
    const id = c.req.param('id');

    const revision = await db.query.contentRevisions.findFirst({
      where: eq(contentRevisions.id, id),
      with: {
        content: { columns: { id: true, title: true, body: true, meta: true, seo: true, status: true } },
      },
    });

    if (!revision) {
      return c.json({ error: 'Revision not found' }, 404);
    }

    const diff = generateDiff(revision.content, {
      title: revision.title,
      body: revision.body,
      meta: revision.meta,
      seo: revision.seo,
      status: revision.status,
    });

    return c.json({
      data: {
        revisionId: revision.id,
        contentId: revision.contentId,
        diff,
      },
    });
  })

  // POST /api/v1/content/:id/revisions/:revisionId/restore - Restore revision
  .post('/content/:id/revisions/:revisionId/restore', requirePermission('content:write'), zValidator('json', restoreSchema), async (c) => {
    const contentId = c.req.param('id');
    const revisionId = c.req.param('revisionId');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const revision = await db.query.contentRevisions.findFirst({
      where: eq(contentRevisions.id, revisionId),
    });

    if (!revision) {
      return c.json({ error: 'Revision not found' }, 404);
    }

    if (revision.contentId !== contentId) {
      return c.json({ error: 'Revision does not belong to this content' }, 400);
    }

    // Get current content for creating a new revision before restore
    const currentContent = await db.query.content.findFirst({
      where: eq(content.id, contentId),
    });

    if (!currentContent) {
      return c.json({ error: 'Content not found' }, 404);
    }

    // Create a revision of current state before restore
    await db.insert(contentRevisions).values({
      contentId,
      authorId: user.id,
      title: currentContent.title,
      body: currentContent.body,
      meta: currentContent.meta,
      seo: currentContent.seo,
      status: currentContent.status,
      changeSummary: 'Pre-restore backup',
    });

    // Restore content from revision
    const [restored] = await db.update(content)
      .set({
        title: revision.title || '',
        body: revision.body,
        meta: revision.meta,
        seo: revision.seo,
        status: revision.status as 'DRAFT' | 'PUBLISHED' | 'TRASHED' | 'PENDING',
        updatedAt: new Date(),
      })
      .where(eq(content.id, contentId))
      .returning();

    // Create restore revision
    await db.insert(contentRevisions).values({
      contentId,
      authorId: user.id,
      title: restored.title,
      body: restored.body,
      meta: restored.meta,
      seo: restored.seo,
      status: restored.status,
      changeSummary: `Restored from revision ${revision.createdAt.toISOString()}`,
    });

    logger.info('content.revision.restored', 'Content restored from revision', { contentId, revisionId, userId: user.id, requestId });

    return c.json({ data: restored });
  })

  // DELETE /api/v1/content/:id/revisions/cleanup - Cleanup old revisions (keep last 100)
  .delete('/content/:id/revisions/cleanup', requirePermission('content:delete'), async (c) => {
    const contentId = c.req.param('id');
    const requestId = c.get('requestId');

    // Keep last 100 revisions, delete older ones
    const revisionsToKeep = await db.select({ id: contentRevisions.id })
      .from(contentRevisions)
      .where(eq(contentRevisions.contentId, contentId))
      .orderBy(desc(contentRevisions.createdAt))
      .limit(100);

    const keepIds = revisionsToKeep.map(r => r.id);

    if (keepIds.length > 0) {
      await db.delete(contentRevisions)
        .where(and(
          eq(contentRevisions.contentId, contentId),
          sql`${contentRevisions.id} NOT IN (${keepIds.join(',')})`
        ));
    }

    logger.info('content.revision.cleanup', 'Old revisions cleaned up', { contentId, kept: keepIds.length, requestId });

    return c.json({ success: true, kept: keepIds.length });
  });

interface RevisionData {
  title: string | null;
  status: string;
  body: unknown;
  meta: unknown;
  seo: unknown;
}

interface DiffResult {
  title?: string;
  status?: { old: string; new: string };
  body?: string;
  meta?: string;
  seo?: string;
}

function diffToString(diff: Array<{ value: string; added?: boolean; removed?: boolean }>): string {
  return diff.map(part => {
    if (part.added) return `+${part.value}`;
    if (part.removed) return `-${part.value}`;
    return ` ${part.value}`;
  }).join('');
}

function generateDiff(current: RevisionData, revision: RevisionData): DiffResult {
  const diff: DiffResult = {};

  // Title diff
  if (current.title !== revision.title) {
    diff.title = diffToString(diffLines(current.title || '', revision.title || ''));
  }

  // Status diff
  if (current.status !== revision.status) {
    diff.status = { old: current.status, new: revision.status };
  }

  // Body diff (JSON)
  const currentBody = current.body as Record<string, unknown>;
  const revisionBody = revision.body as Record<string, unknown>;
  diff.body = diffToString(diffLines(
    JSON.stringify(currentBody || {}, null, 2),
    JSON.stringify(revisionBody || {}, null, 2)
  ));

  // Meta diff
  const currentMeta = current.meta as Record<string, unknown>;
  const revisionMeta = revision.meta as Record<string, unknown>;
  diff.meta = diffToString(diffLines(
    JSON.stringify(currentMeta || {}, null, 2),
    JSON.stringify(revisionMeta || {}, null, 2)
  ));

  // SEO diff
  const currentSeo = current.seo as Record<string, unknown>;
  const revisionSeo = revision.seo as Record<string, unknown>;
  diff.seo = diffToString(diffLines(
    JSON.stringify(currentSeo || {}, null, 2),
    JSON.stringify(revisionSeo || {}, null, 2)
  ));

  return diff;
}