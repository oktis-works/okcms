import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { media, users } from '../db/schema';
import { eq, desc, asc, like, or, and, count, inArray, gte, lte } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { fireWebhookEvent } from '../utils/webhook-events';
import { requirePermission } from '../middleware/auth';
import { getClientIp } from '../utils/rate-limit';

import { extname } from 'path';
import { randomUUID } from 'crypto';
import mime from 'mime-types';
import { storageService } from '../services/storage';

const mediaQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  mimeType: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'filename', 'sizeBytes']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const mediaUpdateSchema = z.object({
  title: z.string().optional(),
  altText: z.string().optional(),
  caption: z.string().optional(),
  description: z.string().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

const mediaMigrateSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  batchSize: z.number().min(1).max(1000).default(100),
  dryRun: z.boolean().default(false),
});

const mediaBulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
});

const MAX_FILE_SIZE = parseInt(process.env.MEDIA_MAX_FILE_SIZE || '52428800', 10); // 50MB

export const mediaRoutes = new Hono()

  // GET /api/v1/media - List media
  .get('/', requirePermission('media:read'), zValidator('query', mediaQuerySchema), async (c) => {
    const { page, limit, search, mimeType, dateFrom, dateTo, sortBy, sortOrder } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (search) {
      conditions.push(or(
        like(media.filename, `%${search}%`),
        like(media.originalFilename, `%${search}%`),
        like(media.title || '', `%${search}%`)
      ));
    }

    if (mimeType) {
      conditions.push(eq(media.mimeType, mimeType));
    }

    if (dateFrom) conditions.push(gte(media.createdAt, new Date(dateFrom)));
    if (dateTo) conditions.push(lte(media.createdAt, new Date(dateTo)));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalResult] = await Promise.all([
      db.select({
        id: media.id,
        uploadedBy: media.uploadedBy,
        filename: media.filename,
        originalFilename: media.originalFilename,
        mimeType: media.mimeType,
        sizeBytes: media.sizeBytes,
        url: media.url,
        title: media.title,
        altText: media.altText,
        caption: media.caption,
        description: media.description,
        metadata: media.metadata,
        createdAt: media.createdAt,
        updatedAt: media.updatedAt,
        uploader: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(media)
      .leftJoin(users, eq(media.uploadedBy, users.id))
      .where(whereClause)
      .orderBy(sortOrder === 'asc' ? asc(media[sortBy]) : desc(media[sortBy]))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(media).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/media/:id - Get single media
  .get('/:id', requirePermission('media:read'), async (c) => {
    const id = c.req.param('id');

    const item = await db.query.media.findFirst({
      where: eq(media.id, id),
      with: {
        uploadedBy: {
          columns: { id: true, name: true, email: true },
        },
        meta: true,
      },
    });

    if (!item) {
      return c.json({ error: 'Media not found' }, 404);
    }

    return c.json({ data: item });
  })

  // POST /api/v1/media/upload - Upload media
  .post('/upload', requirePermission('media:write'), async (c) => {
    const user = c.get('user');
    const requestId = c.get('requestId');
    const ip = getClientIp(c);

    try {
      const formData = await c.req.formData();
      const file = formData.get('file');

      if (!(file instanceof File)) {
        return c.json({ error: 'No file provided' }, 400);
      }

      // Validate file size
      if (file.size > MAX_FILE_SIZE) {
        return c.json({ error: `File size exceeds maximum allowed (${MAX_FILE_SIZE} bytes)` }, 413);
      }

      // Sanitize filename
      const originalName = file.name;
      const safeName = originalName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .substring(0, 200);

      const fileExt = extname(safeName).toLowerCase();
      const baseName = safeName.slice(0, -fileExt.length) || 'file';
      const filename = `${baseName}-${randomUUID()}${fileExt}`;

      // Determine mime type
      const mimeType = mime.lookup(filename) || file.type || 'application/octet-stream';

      // Convert file to buffer
      const buffer = Buffer.from(await file.arrayBuffer());

      // Upload using storage service
      const uploadResult = await storageService.put({
        key: filename,
        stream: buffer,
        contentType: mimeType,
        metadata: {
          originalMimeType: file.type,
          ip,
          userAgent: c.req.header('user-agent') || '',
        },
      });

      if (!uploadResult.success) {
        logger.error('media.upload', 'Storage upload failed', new Error(uploadResult.error || 'Unknown error'), { requestId });
        return c.json({ error: 'Upload failed' }, 500);
      }

      // Save to database
      const [newMedia] = await db.insert(media).values({
        uploadedBy: user.id,
        filename: uploadResult.key,
        originalFilename: originalName,
        mimeType,
        sizeBytes: file.size,
        url: uploadResult.url,
        title: baseName,
        metadata: {
          originalMimeType: file.type,
          ip,
          userAgent: c.req.header('user-agent'),
          storageDriver: uploadResult.driver,
        },
      }).returning();

      await fireWebhookEvent('media.uploaded', { mediaId: newMedia.id, filename, size: file.size });
      logger.info('media.uploaded', 'Media uploaded', { mediaId: newMedia.id, filename, size: file.size, requestId });

      return c.json({ data: newMedia }, 201);

    } catch (error) {
      logger.error('media.upload', 'Upload failed', error as Error, { requestId });
      return c.json({ error: 'Upload failed' }, 500);
    }
  })

  // PUT /api/v1/media/:id - Update media metadata
  .put('/:id', requirePermission('media:write'), zValidator('json', mediaUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.media.findFirst({
      where: eq(media.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Media not found' }, 404);
    }

    const [updated] = await db.update(media)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(media.id, id))
      .returning();

    logger.info('media.updated', 'Media metadata updated', { mediaId: id, requestId });

    return c.json({ data: updated });
  })

  // PUT /api/v1/media/:id/file - Replace media file
  .put('/:id/file', requirePermission('media:write'), async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const requestId = c.get('requestId');
    const ip = getClientIp(c);

    try {
      const existing = await db.query.media.findFirst({
        where: eq(media.id, id),
        columns: { filename: true, metadata: true },
      });

      if (!existing) {
        return c.json({ error: 'Media not found' }, 404);
      }

      const formData = await c.req.formData();
      const file = formData.get('file');

      if (!(file instanceof File)) {
        return c.json({ error: 'No file provided' }, 400);
      }

      if (file.size > MAX_FILE_SIZE) {
        return c.json({ error: `File size exceeds maximum allowed (${MAX_FILE_SIZE} bytes)` }, 413);
      }

      // Delete old file from storage
      try {
        await storageService.delete(existing.filename);
      } catch {
        // Ignore if file doesn't exist
      }

      // Sanitize filename
      const originalName = file.name;
      const safeName = originalName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .substring(0, 200);

      const fileExt = extname(safeName).toLowerCase();
      const baseName = safeName.slice(0, -fileExt.length) || 'file';
      const filename = `${baseName}-${randomUUID()}${fileExt}`;

      const mimeType = mime.lookup(filename) || file.type || 'application/octet-stream';

      // Upload new file using storage service
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploadResult = await storageService.put({
        key: filename,
        stream: buffer,
        contentType: mimeType,
        metadata: {
          originalMimeType: file.type,
          ip,
          userAgent: c.req.header('user-agent') || '',
        },
      });

      if (!uploadResult.success) {
        logger.error('media.replace', 'Storage upload failed', new Error(uploadResult.error || 'Unknown error'), { requestId });
        return c.json({ error: 'Upload failed' }, 500);
      }

      const [updated] = await db.update(media)
        .set({
          filename: uploadResult.key,
          originalFilename: originalName,
          mimeType,
          sizeBytes: file.size,
          url: uploadResult.url,
          title: baseName,
          metadata: {
            ...(existing.metadata as Record<string, unknown>),
            originalMimeType: file.type,
            ip,
            userAgent: c.req.header('user-agent') || '',
            replacedAt: new Date().toISOString(),
            replacedBy: user.id,
            storageDriver: uploadResult.driver,
          },
          updatedAt: new Date(),
        })
        .where(eq(media.id, id))
        .returning();

      logger.info('media.replaced', 'Media file replaced', { mediaId: id, requestId });

      return c.json({ data: updated });

    } catch (error) {
      logger.error('media.replace', 'Replace failed', error as Error, { requestId });
      return c.json({ error: 'Replace failed' }, 500);
    }
  })

  // DELETE /api/v1/media/:id - Delete media
  .delete('/:id', requirePermission('media:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.media.findFirst({
      where: eq(media.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Media not found' }, 404);
    }

    // Delete file from storage
    try {
      await storageService.delete(existing.filename);
    } catch {
      // Ignore if file doesn't exist
    }

    // Delete from database
    await db.delete(media).where(eq(media.id, id));

    await fireWebhookEvent('media.deleted', { mediaId: id });
    logger.info('media.deleted', 'Media deleted', { mediaId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/media/bulk-delete - Delete several media files safely
  .post('/bulk-delete', requirePermission('media:delete'), zValidator('json', mediaBulkDeleteSchema), async (c) => {
    const { ids } = c.req.valid('json');
    const items = await db.select({ id: media.id, filename: media.filename }).from(media).where(inArray(media.id, ids));
    for (const item of items) {
      try { await storageService.delete(item.filename); } catch { /* The database record is still removed. */ }
    }
    if (items.length > 0) await db.delete(media).where(inArray(media.id, items.map((item) => item.id)));
    for (const item of items) await fireWebhookEvent('media.deleted', { mediaId: item.id });
    return c.json({ success: true, deleted: items.length });
  })

  // POST /api/v1/media/migrate - Trigger media migration between storage drivers
  .post('/migrate', requirePermission('media:write'), zValidator('json', mediaMigrateSchema), async (c) => {
    const { from, to, batchSize, dryRun } = c.req.valid('json');
    const requestId = c.get('requestId');
    const user = c.get('user');

    if (!storageService.hasDriver(from) || !storageService.hasDriver(to)) {
      return c.json({ error: `Unknown storage driver(s): ${from} -> ${to}` }, 400);
    }

    // Queue the migration job
    const { queueJob } = await import('../jobs');
    const jobId = await queueJob('media.migrate', { from, to, batchSize, dryRun });

    logger.info('media.migrate.triggered', 'Media migration queued', { from, to, batchSize, dryRun, jobId, userId: user.id, requestId });

    return c.json({
      success: true,
      jobId,
      message: 'Migration queued. Track the progress below.',
    });
  })

  // GET /api/v1/media/migrate/:jobId - Status of a migration job
  .get('/migrate/:jobId', requirePermission('media:read'), async (c) => {
    const jobId = c.req.param('jobId');
    const { getJob } = await import('../jobs');
    const job = await getJob('media.migrate', jobId);

    if (!job) {
      return c.json({ error: 'Migration job not found' }, 404);
    }

    const output = (job.output ?? {}) as Record<string, unknown>;

    return c.json({
      data: {
        jobId: job.id,
        state: job.state,
        output,
        startedOn: job.startedOn,
        completedOn: job.completedOn,
      },
    });
  })

  // DELETE /api/v1/media/migrate/:jobId - Cancel a migration job
  .delete('/migrate/:jobId', requirePermission('media:write'), async (c) => {
    const jobId = c.req.param('jobId');
    const requestId = c.get('requestId');
    const { cancelJob } = await import('../jobs');

    await cancelJob('media.migrate', jobId);

    logger.info('media.migrate.cancelled', 'Media migration cancelled', { jobId, requestId });

    return c.json({ success: true });
  });
