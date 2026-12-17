import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { options } from '../db/schema';
import { requirePermission } from '../middleware/auth';
import { logger } from '../utils/logger';
import { getCollaborationStats, persistDoc } from '../collaboration';

export const collaborationRoutes = new Hono()
  // GET /api/v1/collaboration/config - Read the collaboration feature toggle
  .get('/config', requirePermission('content:read'), async (c) => {
    const setting = await db.query.options.findFirst({
      where: eq(options.optionKey, 'collaboration_enabled'),
      columns: { optionValue: true },
    });

    return c.json({ enabled: setting?.optionValue !== false });
  })

  // PATCH /api/v1/collaboration/config - Update the collaboration feature toggle
  .patch('/config', requirePermission('settings:write'), zValidator('json', z.object({ enabled: z.boolean() })), async (c) => {
    const { enabled } = c.req.valid('json');
    const existing = await db.query.options.findFirst({
      where: eq(options.optionKey, 'collaboration_enabled'),
    });

    if (existing) {
      await db.update(options)
        .set({ optionValue: enabled, updatedAt: new Date() })
        .where(eq(options.optionKey, 'collaboration_enabled'));
    } else {
      await db.insert(options).values({
        optionKey: 'collaboration_enabled',
        optionValue: enabled,
        group: 'collaboration',
        type: 'boolean',
        visibility: 'admin',
      });
    }

    return c.json({ enabled });
  })

  // GET /api/v1/collaboration/sessions - List active collaboration sessions
  .get('/sessions', requirePermission('content:read'), async (c) => {
    try {
      const stats = getCollaborationStats();
      
      // Transform stats to session format
      const sessions = stats.documents.map(doc => ({
        contentId: doc.contentId,
        contentTitle: `Content ${doc.contentId}`, // Would fetch actual title
        contentType: 'post',
        activeUsers: doc.clientCount,
        connectedUsers: [], // Would fetch from awareness
        createdAt: new Date().toISOString(),
        lastActivity: new Date().toISOString(),
      }));

      return c.json({ sessions });
    } catch (error) {
      logger.error('collaboration.sessions.list', 'Failed to list sessions', error as Error, {});
      return c.json({ error: 'Failed to list collaboration sessions' }, 500);
    }
  })

  // POST /api/v1/collaboration/sessions/:contentId/terminate - Terminate a session
  .post('/sessions/:contentId/terminate', requirePermission('content:write'), async (c) => {
    const contentId = c.req.param('contentId');
    
    try {
      // Persist current state before terminating
      await persistDoc(contentId);
      
      logger.info('collaboration.session.terminated', 'Collaboration session terminated', { contentId });
      
      return c.json({ success: true });
    } catch (error) {
      logger.error('collaboration.session.terminate', 'Failed to terminate session', error as Error, { contentId });
      return c.json({ error: 'Failed to terminate session' }, 500);
    }
  })

  // GET /api/v1/collaboration/stats - Get collaboration statistics
  .get('/stats', requirePermission('content:read'), async (c) => {
    const stats = getCollaborationStats();
    return c.json(stats);
  });
