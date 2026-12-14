import { Hono } from 'hono';
import { db } from '../db';
import { content, media, comments, users, auditLogs, contentSchedules } from '../db/schema';
import { eq, desc, count, and, gte, lt } from 'drizzle-orm';
import { requirePermission } from '../middleware/auth';

function getPreviousMonthRange() {
  const now = new Date();
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  return { currentMonthStart, previousMonthStart, previousMonthEnd };
}

export const dashboardRoutes = new Hono()

  // GET /api/v1/dashboard/stats
  .get('/stats', requirePermission('content:read'), async (c) => {
    const { currentMonthStart, previousMonthStart, previousMonthEnd } = getPreviousMonthRange();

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
      // Previous period counts for percentage calculation
      usersCountPrev,
      contentCountPrev,
      publishedCountPrev,
      draftCountPrev,
      mediaCountPrev,
      commentsCountPrev,
      pendingCommentsPrev,
      schedulesCountPrev,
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
      // Previous period queries
      db.select({ count: count() }).from(users).where(lt(users.createdAt, currentMonthStart)),
      db.select({ count: count() }).from(content).where(lt(content.createdAt, currentMonthStart)),
      db.select({ count: count() }).from(content).where(and(eq(content.status, 'PUBLISHED'), lt(content.updatedAt, currentMonthStart))),
      db.select({ count: count() }).from(content).where(and(eq(content.status, 'DRAFT'), lt(content.updatedAt, currentMonthStart))),
      db.select({ count: count() }).from(media).where(lt(media.createdAt, currentMonthStart)),
      db.select({ count: count() }).from(comments).where(lt(comments.createdAt, currentMonthStart)),
      db.select({ count: count() }).from(comments).where(and(eq(comments.status, 'PENDING'), lt(comments.createdAt, currentMonthStart))),
      db.select({ count: count() }).from(contentSchedules).where(and(eq(contentSchedules.status, 'pending'), lt(contentSchedules.createdAt, currentMonthStart))),
    ]);

    const calculateChange = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? '+100%' : '0%';
      const change = ((current - previous) / previous) * 100;
      const sign = change >= 0 ? '+' : '';
      return `${sign}${change.toFixed(0)}%`;
    };

    const calculateChangeType = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 'up' : 'neutral';
      return current >= previous ? 'up' : 'down';
    };

    const currentUsers = usersCount[0]?.count ?? 0;
    const currentPosts = contentCount[0]?.count ?? 0;
    const currentPublished = publishedCount[0]?.count ?? 0;
    const currentDrafts = draftCount[0]?.count ?? 0;
    const currentMedia = mediaCount[0]?.count ?? 0;
    const currentComments = commentsCount[0]?.count ?? 0;
    const currentPending = pendingComments[0]?.count ?? 0;
    const currentScheduled = schedulesCount[0]?.count ?? 0;

    const prevUsers = usersCountPrev[0]?.count ?? 0;
    const prevPosts = contentCountPrev[0]?.count ?? 0;
    const prevPublished = publishedCountPrev[0]?.count ?? 0;
    const prevDrafts = draftCountPrev[0]?.count ?? 0;
    const prevMedia = mediaCountPrev[0]?.count ?? 0;
    const prevComments = commentsCountPrev[0]?.count ?? 0;
    const prevPending = pendingCommentsPrev[0]?.count ?? 0;
    const prevScheduled = schedulesCountPrev[0]?.count ?? 0;

    return c.json({
      users: currentUsers,
      posts: currentPosts,
      published: currentPublished,
      drafts: currentDrafts,
      media: currentMedia,
      comments: currentComments,
      pendingComments: currentPending,
      scheduled: currentScheduled,
      recentContent,
      recentMedia,
      // Percentage changes
      changes: {
        users: calculateChange(currentUsers, prevUsers),
        posts: calculateChange(currentPosts, prevPosts),
        published: calculateChange(currentPublished, prevPublished),
        drafts: calculateChange(currentDrafts, prevDrafts),
        media: calculateChange(currentMedia, prevMedia),
        comments: calculateChange(currentComments, prevComments),
        pending: calculateChange(currentPending, prevPending),
        scheduled: calculateChange(currentScheduled, prevScheduled),
      },
      changeTypes: {
        users: calculateChangeType(currentUsers, prevUsers),
        posts: calculateChangeType(currentPosts, prevPosts),
        published: calculateChangeType(currentPublished, prevPublished),
        drafts: calculateChangeType(currentDrafts, prevDrafts),
        media: calculateChangeType(currentMedia, prevMedia),
        comments: calculateChangeType(currentComments, prevComments),
        pending: calculateChangeType(currentPending, prevPending),
        scheduled: calculateChangeType(currentScheduled, prevScheduled),
      },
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
