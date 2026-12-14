import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { comments, users, content, userRoles, rolePermissions, permissions } from '../db/schema';
import { eq, desc, count, like, or, and } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { fireWebhookEvent } from '../utils/webhook-events';
import { requirePermission } from '../middleware/auth';
import { createNotification } from '../utils/notifications';

const commentQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  status: z.enum(['PENDING', 'APPROVED', 'SPAM', 'TRASHED']).optional(),
  contentId: z.string().uuid().optional(),
  search: z.string().optional(),
});

const commentUpdateSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'SPAM', 'TRASHED']).optional(),
  content: z.string().optional(),
});

const commentCreateSchema = z.object({
  contentId: z.string().uuid(),
  content: z.string().min(1).max(10000),
  authorName: z.string().min(1).max(255).optional(),
  authorEmail: z.string().email().optional(),
});

export const commentsRoutes = new Hono()

  // GET /api/v1/comments - List comments
  .get('/', requirePermission('comments:read'), zValidator('query', commentQuerySchema), async (c) => {
    const { page, limit, status, contentId, search } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (status) {
      conditions.push(eq(comments.status, status));
    }

    if (contentId) {
      conditions.push(eq(comments.contentId, contentId));
    }

    if (search) {
      conditions.push(or(
        like(comments.content, `%${search}%`),
        like(comments.authorName, `%${search}%`),
        like(comments.authorEmail, `%${search}%`)
      ));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalResult] = await Promise.all([
      db.select({
        id: comments.id,
        contentId: comments.contentId,
        authorId: comments.authorId,
        authorName: comments.authorName,
        authorEmail: comments.authorEmail,
        commentContent: comments.content,
        status: comments.status,
        createdAt: comments.createdAt,
        updatedAt: comments.updatedAt,
        content: {
          id: content.id,
          title: content.title,
          slug: content.slug,
        },
        author: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(comments)
      .leftJoin(content, eq(comments.contentId, content.id))
      .leftJoin(users, eq(comments.authorId, users.id))
      .where(whereClause)
      .orderBy(desc(comments.createdAt))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(comments).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // POST /api/v1/comments - Create a pending comment
  .post('/', zValidator('json', commentCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const contentItem = await db.query.content.findFirst({
      where: eq(content.id, data.contentId),
      columns: { id: true, title: true },
    });

    if (!contentItem) {
      return c.json({ error: 'Content not found' }, 404);
    }

    const [created] = await db.insert(comments).values({
      contentId: data.contentId,
      authorId: user.id,
      authorName: data.authorName ?? user.name ?? 'Anonymous',
      authorEmail: data.authorEmail ?? user.email,
      content: data.content,
      status: 'PENDING',
    }).returning();

    try {
      const moderators = await db
        .selectDistinct({ id: users.id })
        .from(users)
        .innerJoin(userRoles, eq(users.id, userRoles.userId))
        .innerJoin(rolePermissions, eq(userRoles.roleId, rolePermissions.roleId))
        .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(and(eq(permissions.slug, 'comments:write'), eq(users.status, 'ACTIVE')));

      await Promise.all(
        moderators
          .filter((moderator) => moderator.id !== user.id)
          .map((moderator) => createNotification({
            userId: moderator.id,
            type: 'comment.pending',
            title: 'notifications.commentPending',
            body: JSON.stringify({ title: contentItem.title, author: created.authorName, excerpt: created.content.slice(0, 140) }),
            entityType: 'comment',
            entityId: created.id,
          }))
      );
    } catch (notificationError) {
      logger.error('comment.notify_moderators', 'Failed to notify moderators', notificationError as Error, { commentId: created.id, requestId });
    }

    await fireWebhookEvent('comment.created', { commentId: created.id, contentId: data.contentId });
    logger.info('comment.created', 'Comment created', { commentId: created.id, contentId: data.contentId, requestId });

    return c.json({ data: created }, 201);
  })

  // GET /api/v1/comments/:id - Get comment
  .get('/:id', requirePermission('comments:read'), async (c) => {
    const id = c.req.param('id');

    const comment = await db.query.comments.findFirst({
      where: eq(comments.id, id),
      with: {
        content: { columns: { id: true, title: true, slug: true } },
        author: { columns: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    if (!comment) {
      return c.json({ error: 'Comment not found' }, 404);
    }

    return c.json({ data: comment });
  })

  // PUT /api/v1/comments/:id - Update comment
  .put('/:id', requirePermission('comments:write'), zValidator('json', commentUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.comments.findFirst({
      where: eq(comments.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Comment not found' }, 404);
    }

    const [updated] = await db.update(comments)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(comments.id, id))
      .returning();

    logger.info('comment.updated', 'Comment updated', { commentId: id, requestId });

    return c.json({ data: updated });
  })

  // POST /api/v1/comments/:id/approve - Approve comment
  .post('/:id/approve', requirePermission('comments:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');
    const user = c.get('user');

    const existing = await db.query.comments.findFirst({
      where: eq(comments.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Comment not found' }, 404);
    }

    const [updated] = await db.update(comments)
      .set({ status: 'APPROVED', updatedAt: new Date() })
      .where(eq(comments.id, id))
      .returning();

    const contentItem = await db.query.content.findFirst({
      where: eq(content.id, existing.contentId),
      columns: { authorId: true, title: true },
    });

    if (contentItem?.authorId && contentItem.authorId !== user.id) {
      await createNotification({
        userId: contentItem.authorId,
        type: 'comment.approved',
        title: 'notifications.commentApproved',
        body: JSON.stringify({ title: contentItem.title, author: existing.authorName }),
        entityType: 'comment',
        entityId: id,
      });
    }

    await fireWebhookEvent('comment.approved', { commentId: id });
    logger.info('comment.approved', 'Comment approved', { commentId: id, requestId });

    return c.json({ data: updated });
  })

  // POST /api/v1/comments/:id/spam - Mark as spam
  .post('/:id/spam', requirePermission('comments:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.comments.findFirst({
      where: eq(comments.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Comment not found' }, 404);
    }

    const [updated] = await db.update(comments)
      .set({ status: 'SPAM', updatedAt: new Date() })
      .where(eq(comments.id, id))
      .returning();

    await fireWebhookEvent('comment.spam', { commentId: id });
    logger.info('comment.spam', 'Comment marked as spam', { commentId: id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/comments/:id - Delete comment
  .delete('/:id', requirePermission('comments:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.comments.findFirst({
      where: eq(comments.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Comment not found' }, 404);
    }

    if (existing.status === 'TRASHED') {
      await db.delete(comments).where(eq(comments.id, id));
      logger.info('comment.deleted_permanent', 'Comment permanently deleted', { commentId: id, requestId });
      return c.json({ success: true });
    }

    await db.update(comments)
      .set({ status: 'TRASHED', updatedAt: new Date() })
      .where(eq(comments.id, id));

    await fireWebhookEvent('comment.trashed', { commentId: id });
    logger.info('comment.trashed', 'Comment moved to trash', { commentId: id, requestId });

    return c.json({ success: true });
  });