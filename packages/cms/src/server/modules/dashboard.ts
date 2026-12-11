import { Hono } from 'hono';
import { db } from '../db';
import { content, media, comments, users, auditLogs, contentSchedules } from '../db/schema';
import { eq, desc, count, and, gte } from 'drizzle-orm';
import { requirePermission } from '../middleware/auth';

export const dashboardRoutes = new Hono()

  // GET /api/v1/dashboard/stats
  .get('/stats', requirePermission('content:read'), async (c) => {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      usersCount,
      contentCount,
      publishedCount,
      draftCount,
      mediaCount,
      commentsCount,
      pendingComments,
      schedulesCount,
      recentContent,
      recentMedia,
    ] = await Promise.all([
      db.select({ count: count() }).from(users),
      db.select({ count: count() }).from(content),
      db.select({ count: count() }).from(content).where(eq(content.status, 'PUBLISHED')),
      db.select({ count: count() }).from(content).where(eq(content.status, 'DRAFT')),
      db.select({ count: count() }).from(media),
      db.select({ count: count() }).from(comments),
      db.select({ count: count() }).from(comments).where(eq(comments.status, 'PENDING')),
      db.select({ count: count() }).from(contentSchedules).where(eq(contentSchedules.status, 'pending')),
      db.select({
        id: content.id,
        title: content.title,
        slug: content.slug,
        status: content.status,
        updatedAt: content.updatedAt,
      })
        .from(content)
        .orderBy(desc(content.updatedAt))
        .limit(5),
      db.select({
        id: media.id,
        originalFilename: media.originalFilename,
        url: media.url,
        createdAt: media.createdAt,
      })
        .from(media)
        .orderBy(desc(media.createdAt))
        .limit(5),
    ]);

    return c.json({
      users: usersCount[0]?.count ?? 0,
      posts: contentCount[0]?.count ?? 0,
      published: publishedCount[0]?.count ?? 0,
      drafts: draftCount[0]?.count ?? 0,
      media: mediaCount[0]?.count ?? 0,
      comments: commentsCount[0]?.count ?? 0,
      pendingComments: pendingComments[0]?.count ?? 0,
      scheduled: schedulesCount[0]?.count ?? 0,
      recentContent,
      recentMedia,
    });
  })

  // GET /api/v1/dashboard/activity
  .get('/activity', requirePermission('content:read'), async (c) => {
    const items = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        createdAt: auditLogs.createdAt,
        userName: users.name,
        userEmail: users.email,
        userAvatar: users.avatarUrl,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(20);

    return c.json({
      data: items.map((item) => ({
        id: item.id,
        action: item.action,
        entityType: item.entityType,
        entityId: item.entityId,
        createdAt: item.createdAt,
        user: item.userName || item.userEmail
          ? { name: item.userName, email: item.userEmail, avatarUrl: item.userAvatar }
          : null,
      })),
    });
  })

  // GET /api/v1/dashboard/published-this-month
  .get('/published', requirePermission('content:read'), async (c) => {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [published] = await db
      .select({ count: count() })
      .from(content)
      .where(and(eq(content.status, 'PUBLISHED'), gte(content.updatedAt, since)));

    return c.json({ data: { published: published?.count ?? 0 } });
  });
