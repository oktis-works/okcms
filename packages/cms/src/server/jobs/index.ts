import { PgBoss, type JobResult } from 'pg-boss';
import type { PoolClient } from 'pg';
import { SpanKind, SpanStatusCode } from '@opentelemetry/api';
import { logger } from '../utils/logger';
import { createNotification } from '../utils/notifications';
import { storageService } from '../services/storage';
import { db, pool } from '../db';
import { content, media, contentSchedules, webhooks, sessions, auditLogs, webhookLogs } from '../db/schema';
import { eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { extractTraceContext, injectTraceContext, tracedFetch, withSpan } from '../tracing';
import { recordJob } from '../utils/metrics';

// Reserved key that carries W3C trace context inside pg-boss job data.
const TRACE_CONTEXT_KEY = '__okcms_trace';

async function collectFiles(driver: string) {
  const files: Array<{ key: string; size: number; contentType: string }> = [];
  for await (const file of storageService.list('', driver)) {
    files.push({ key: file.key, size: file.size, contentType: file.contentType });
  }
  return files;
}

interface JobPayload {
  contentId?: string;
  scheduleId?: string;
  from?: string;
  toDriver?: string;
  batchSize?: number;
  dryRun?: boolean;
  keep?: number;
  mediaId?: string;
  theme?: string;
  plugin?: string;
  deploymentId?: string;
  webhookId?: string;
  event?: string;
  webhookPayload?: unknown;
  to?: string;
  subject?: string;
  html?: string;
  text?: string;
  [key: string]: unknown;
}

interface JobDefinition {
  schedule: string | null;
  handler: (payload: JobPayload) => Promise<unknown>;
}

export const jobs: Record<string, JobDefinition> = {
  // Content jobs
  'content.publish': {
    schedule: '* * * * *', // Every minute
    handler: async (payload: JobPayload) => {
      if (payload.contentId) {
        // Publish specific content
        await db.update(content)
          .set({ status: 'PUBLISHED', publishedAt: new Date(), updatedAt: new Date() })
          .where(eq(content.id, payload.contentId));
      } else {
        // Publish all scheduled content
        const now = new Date();
        await db.update(content)
          .set({ status: 'PUBLISHED', publishedAt: now, updatedAt: now })
          .where(sql`${content.status} = 'DRAFT' AND ${content.publishedAt} IS NOT NULL AND ${content.publishedAt} <= ${now}`);
      }
    },
  },

  'content.unpublish': {
    schedule: '* * * * *',
    handler: async (payload: JobPayload) => {
      if (payload.contentId) {
        await db.update(content)
          .set({ status: 'DRAFT', publishedAt: null, updatedAt: new Date() })
          .where(eq(content.id, payload.contentId));
      }
    },
  },

  'content.scheduled-action': {
    schedule: null, // Triggered by scheduling system
    handler: async (payload: JobPayload) => {
      const { scheduleId, contentId, action } = payload as { scheduleId: string; contentId: string; action: 'publish' | 'unpublish' };
      
      // Update schedule status to processing
      await db.update(contentSchedules)
        .set({ status: 'processing', lastAttemptAt: new Date(), attempts: sql`${contentSchedules.attempts} + 1` })
        .where(eq(contentSchedules.id, scheduleId));

      try {
        const contentItem = await db.query.content.findFirst({
          where: eq(content.id, contentId),
        });

        if (!contentItem) {
          throw new Error('Content not found');
        }

        if (action === 'publish') {
          if (contentItem.status === 'PUBLISHED') {
            throw new Error('Content already published');
          }
          await db.update(content)
            .set({ status: 'PUBLISHED', publishedAt: new Date(), updatedAt: new Date() })
            .where(eq(content.id, contentId));
        } else if (action === 'unpublish') {
          if (contentItem.status !== 'PUBLISHED') {
            throw new Error('Content is not published');
          }
          await db.update(content)
            .set({ status: 'DRAFT', publishedAt: null, updatedAt: new Date() })
            .where(eq(content.id, contentId));
        }

        // Mark schedule as completed
        await db.update(contentSchedules)
          .set({ status: 'completed', updatedAt: new Date() })
          .where(eq(contentSchedules.id, scheduleId));

        try {
          if (contentItem.authorId) {
            await createNotification({
              userId: contentItem.authorId,
              type: 'content.schedule_completed',
              title: 'notifications.scheduleCompleted',
              body: JSON.stringify({ title: contentItem.title, action }),
              entityType: 'content',
              entityId: contentId,
            });
          }
        } catch (notificationError) {
          logger.error('jobs.content.scheduled_action', 'Failed to create success notification', notificationError as Error, { scheduleId, contentId });
        }

        logger.info('jobs.content.scheduled_action', `Content ${action}ed via schedule`, { scheduleId, contentId, action });
      } catch (error) {
        const errorMessage = (error as Error).message;
        
        // Update schedule with error
        await db.update(contentSchedules)
          .set({ 
            status: 'failed', 
            errorMessage,
            updatedAt: new Date() 
          })
          .where(eq(contentSchedules.id, scheduleId));

        try {
          const failedContent = await db.query.content.findFirst({
            where: eq(content.id, contentId),
            columns: { authorId: true, title: true },
          });

          if (failedContent?.authorId) {
            await createNotification({
              userId: failedContent.authorId,
              type: 'content.schedule_failed',
              title: 'notifications.scheduleFailed',
              body: JSON.stringify({ title: failedContent.title, action, error: errorMessage }),
              entityType: 'content',
              entityId: contentId,
            });
          }
        } catch (notificationError) {
          logger.error('jobs.content.scheduled_action', 'Failed to create failure notification', notificationError as Error, { scheduleId, contentId });
        }

        logger.error('jobs.content.scheduled_action', `Failed to ${action} content`, error as Error, { scheduleId, contentId, action, errorMsg: errorMessage });
      }
    },
  },

  'content.cleanup-revisions': {
    schedule: '0 3 * * *', // Daily at 3 AM
    handler: async (payload: JobPayload) => {
      const keep = (payload.keep as number) ?? 100;
      const result = await db.execute(sql`
        DELETE FROM content_revisions
        WHERE id IN (
          SELECT id FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY content_id ORDER BY created_at DESC) AS rn
            FROM content_revisions
          ) ranked
          WHERE rn > ${keep}
        )
      `);
      logger.info('jobs.content.cleanup_revisions', 'Old revisions removed', { keep, rowCount: result.rowCount });
    },
  },

  // Media jobs
  'media.migrate': {
    schedule: null, // Manual only
    handler: async (payload: JobPayload) => {
      const { from, to, batchSize = 100, dryRun = false } = payload as { from: string; to: string; batchSize?: number; dryRun?: boolean };
      logger.info('jobs.media.migrate', 'Starting media migration', { from, to, batchSize, dryRun });

      if (!storageService.hasDriver(from) || !storageService.hasDriver(to)) {
        throw new Error(`Unknown storage driver(s): ${from} -> ${to}`);
      }

      let migrated = 0;
      let failed = 0;

      for (const file of await collectFiles(from)) {
        await withSpan('media.migrate.file', { attributes: { 'okcms.storage.from': from, 'okcms.storage.to': to } }, async (span) => {
          try {
            if (dryRun) {
              migrated++;
              span.setAttribute('okcms.media.dry_run', true);
              return;
            }

            const stream = await storageService.get(file.key, from);
            if (!stream) {
              failed++;
              span.setAttribute('okcms.media.result', 'missing_source');
              return;
            }

            const result = await storageService.put({
              key: file.key,
              stream,
              contentType: file.contentType,
            }, to);

            if (result.success) {
              migrated++;
              span.setAttribute('okcms.media.result', 'migrated');
            } else {
              failed++;
              span.setAttribute('okcms.media.result', 'failed');
            }
          } catch (error) {
            failed++;
            span.setAttribute('okcms.media.result', 'error');
            logger.warn('jobs.media.migrate', 'File migration failed', {
              key: file.key,
              error: (error as Error).message,
            });
          }
        });
      }

      logger.info('jobs.media.migrate', 'Media migration finished', { from, to, migrated, failed, dryRun });

      return { from, to, migrated, failed, total: migrated + failed, dryRun };
    },
  },

  'media.generate-thumbnails': {
    schedule: null,
    handler: async (payload: JobPayload) => {
      const mediaId = payload.mediaId;
      if (!mediaId) throw new Error('mediaId is required to generate thumbnails');

      const item = await db.query.media.findFirst({ where: eq(media.id, mediaId) });
      if (!item) throw new Error(`Media not found: ${mediaId}`);
      if (!item.mimeType.startsWith('image/')) return { mediaId, thumbnails: {} };

      const stream = await storageService.get(item.filename);
      if (!stream) throw new Error(`Media file not found in storage: ${item.filename}`);
      const input = Buffer.from(await new Response(stream as any).arrayBuffer());
      const variants = {
        thumbnail: { width: 320, height: 240 },
        medium: { width: 1024, height: 768 },
      };
      const thumbnails: Record<string, string> = {};

      for (const [name, size] of Object.entries(variants)) {
        const output = await sharp(input)
          .rotate()
          .resize(size.width, size.height, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();
        const key = `${item.filename}.${name}.webp`;
        const result = await storageService.put({ key, stream: output, contentType: 'image/webp' });
        if (!result.success) throw new Error(result.error || `Failed to store thumbnail: ${name}`);
        thumbnails[name] = result.url;
      }

      const metadata = {
        ...(item.metadata as Record<string, unknown>),
        thumbnails,
      };
      await db.update(media).set({ metadata, updatedAt: new Date() }).where(eq(media.id, mediaId));
      logger.info('jobs.media.generate_thumbnails', 'Media thumbnails generated', { mediaId, thumbnails });
      return { mediaId, thumbnails };
    },
  },

  'media.cleanup-orphans': {
    schedule: '0 4 * * 0', // Weekly on Sunday at 4 AM
    handler: async () => {
      const rows = await db.select({ id: media.id, filename: media.filename }).from(media);
      let removed = 0;

      for (const row of rows) {
        const exists = await storageService.exists(row.filename).catch(() => true);
        if (!exists) {
          await db.delete(media).where(eq(media.id, row.id));
          removed++;
        }
      }

      logger.info('jobs.media.cleanup_orphans', 'Orphaned media records removed', { removed, scanned: rows.length });
    },
  },

  // Build jobs
  'theme.build': {
    schedule: null,
    handler: async (payload: JobPayload) => {
      logger.info('jobs.theme.build', 'Building theme', { theme: (payload.theme as string) });
      // Trigger theme build
    },
  },

  'plugin.build': {
    schedule: null,
    handler: async (payload: JobPayload) => {
      logger.info('jobs.plugin.build', 'Building plugin', { plugin: (payload.plugin as string) });
    },
  },

  // Webhook jobs
  'webhook.send': {
    schedule: null,
    handler: async (payload: JobPayload) => {
      const { webhookId, event, webhookPayload = payload.payload } = payload as {
        webhookId: string;
        event: string;
        webhookPayload?: unknown;
        payload?: unknown;
      };
      
      const webhook = await db.query.webhooks.findFirst({
        where: eq(webhooks.id, webhookId),
      });

      if (!webhook || !webhook.active) return;

      const events = webhook.events as string[];
      if (!events.includes(event)) return;

      // Send webhook with retry logic
      await sendWebhook(webhook, event, webhookPayload);
    },
  },

  // System jobs
  'system.sitemap-generation': {
    schedule: '0 2 * * *', // Daily at 2 AM
    handler: async () => {
      const { generateSitemaps } = await import('../modules/seo');
      await generateSitemaps();
      logger.info('jobs.system.sitemap_generation', 'Sitemaps generated');
    },
  },

  'system.sitemap-regenerate': {
    schedule: null,
    handler: async () => {
      const { generateSitemaps } = await import('../modules/seo');
      await generateSitemaps();
      logger.info('jobs.system.sitemap_regenerate', 'Sitemaps regenerated on demand');
    },
  },

  'system.cleanup-sessions': {
    schedule: '0 * * * *', // Hourly
    handler: async () => {
      // Clean up expired sessions
      await db.delete(sessions).where(sql`${sessions.expiresAt} < NOW()`);
      logger.info('jobs.system.cleanup_sessions', 'Cleaned up expired sessions');
    },
  },

  'system.cleanup-audit-logs': {
    schedule: '0 5 * * 0', // Weekly on Sunday at 5 AM
    handler: async () => {
      // Keep audit logs for 90 days
      const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      await db.delete(auditLogs).where(sql`${auditLogs.createdAt} < ${cutoff}`);
      logger.info('jobs.system.cleanup_audit_logs', 'Cleaned up old audit logs');
    },
  },

  // Plugin jobs (empty by default, plugins register their own)
  // Mail jobs
  'mail.send': {
    schedule: null,
    handler: async (payload: JobPayload) => {
      const { to, subject, html, text } = payload as { to: string; subject: string; html: string; text?: string };
      const { sendMail } = await import('../services/mailer');
      await sendMail({ to, subject, html, text });
    },
  },

};

async function sendWebhook(webhook: typeof webhooks.$inferSelect, event: string, payload: unknown) {
  const maxRetries = 3;
  const retryDelay = 1000; // 1 second base delay

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      let headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'OkCMS-Webhook/1.0',
        'X-Webhook-Event': event,
        'X-Webhook-Delivery': crypto.randomUUID(),
      };

      // Apply authentication
      const authConfig = webhook.authConfig as Record<string, unknown> | undefined;
      switch (webhook.authType) {
        case 'bearer':
          if (authConfig?.['token']) {
            headers['Authorization'] = `Bearer ${authConfig['token'] as string}`;
          }
          break;
        case 'basic':
          if (authConfig?.['username'] && authConfig?.['password']) {
            const credentials = btoa(`${authConfig['username'] as string}:${authConfig['password'] as string}`);
            headers['Authorization'] = `Basic ${credentials}`;
          }
          break;
        case 'api_key':
          if (authConfig?.['key'] && authConfig?.['header']) {
            headers[authConfig['header'] as string] = authConfig['key'] as string;
          }
          break;
        case 'hmac_sha256':
          if (authConfig?.['secret']) {
            const encoder = new TextEncoder();
            const key = await crypto.subtle.importKey(
              'raw',
              encoder.encode(authConfig['secret'] as string),
              { name: 'HMAC', hash: 'SHA-256' },
              false,
              ['sign']
            );
            const signature = await crypto.subtle.sign(
              'HMAC',
              key,
              encoder.encode(JSON.stringify(payload))
            );
            headers['X-Webhook-Signature'] = 'sha256=' + btoa(String.fromCharCode(...new Uint8Array(signature)));
          }
          break;
      }

      const response = await withSpan(
        'webhook.attempt',
        { attributes: { 'okcms.webhook.attempt': attempt, 'okcms.webhook.max_attempts': maxRetries } },
        () =>
          tracedFetch(
            webhook.url,
            {
              method: 'POST',
              headers,
              body: JSON.stringify({ event, payload, timestamp: new Date().toISOString() }),
            },
            { system: 'webhook', operation: 'deliver', propagate: false }
          )
      );

      await db.insert(webhookLogs).values({
        webhookId: webhook.id,
        event,
        status: response.ok ? 'delivered' : attempt === maxRetries ? 'dead_letter' : 'failed',
        attempts: attempt,
        statusCode: response.status,
        responseBody: await response.text().catch(() => ''),
        errorMessage: response.ok ? null : `HTTP ${response.status}`,
        payload: payload && typeof payload === 'object' ? payload as Record<string, unknown> : { value: payload },
      });

      if (response.ok) {
        logger.info('webhook.sent', 'Webhook delivered successfully', { webhookId: webhook.id, event, attempt });
        return;
      }

      logger.warn('webhook.retry', 'Webhook delivery failed, retrying', { 
        webhookId: webhook.id, 
        event, 
        attempt, 
        status: response.status 
      });

      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
      }
    } catch (error) {
      logger.error('webhook.error', 'Webhook delivery error', error as Error, { webhookId: webhook.id, event, attempt });
      
      if (attempt === 3) {
        await db.insert(webhookLogs).values({
          webhookId: webhook.id,
          event,
          status: 'dead_letter',
          attempts: attempt,
          statusCode: 0,
          responseBody: '',
          errorMessage: (error as Error).message,
          payload: payload && typeof payload === 'object' ? payload as Record<string, unknown> : { value: payload },
        });
      }
    }
  }

  throw new Error('Webhook delivery failed after all retries');
}

let boss: PgBoss | null = null;
let schedulerLock: PoolClient | null = null;

export async function startJobs(): Promise<void> {
  if (boss) return;

  await withSpan('jobs.scheduler.start', { kind: SpanKind.INTERNAL }, async (span) => {
  try {
    // Try to acquire advisory lock to ensure only one scheduler instance runs
    const client = await pool.connect();
    try {
      const lockResult = await withSpan('jobs.scheduler.lock', {}, () =>
        client.query('SELECT pg_try_advisory_lock(123456789) as acquired')
      );
      if (!lockResult.rows[0]?.acquired) {
        span.setAttribute('okcms.jobs.scheduler_owner', false);
        logger.info('jobs.scheduler', 'Another instance holds the scheduler lock, skipping');
        return;
      }
      schedulerLock = client;
      span.setAttribute('okcms.jobs.scheduler_owner', true);
    } catch {
      client.release();
      throw new Error('Failed to acquire scheduler lock');
    }

    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) throw new Error('DATABASE_URL is required');
    boss = new PgBoss(dbUrl);

    await boss.start();

    // Register all jobs. pg-boss requires work() to process a queue and
    // schedule() only enqueues on a cron — handlers are no longer passed to
    // schedule() (rejected as payload since v9).
    for (const [name, definition] of Object.entries(jobs)) {
      // pg-boss v10+ requires the queue row to exist before work() or
      // schedule() reference it, otherwise schedule inserts fail the FK.
      await boss.createQueue(name);

      await boss.work(name, async (jobList) => {
        const results: JobResult[] = [];
        for (const job of jobList) {
          const rawData = (job.data ?? {}) as Record<string, unknown>;
          const traceCarrier = rawData[TRACE_CONTEXT_KEY] as Record<string, string> | undefined;
          const { [TRACE_CONTEXT_KEY]: _trace, ...payload } = rawData;
          const parentContext = traceCarrier?.traceparent
            ? extractTraceContext({ traceparent: traceCarrier.traceparent, tracestate: traceCarrier.tracestate })
            : undefined;
          const trigger = parentContext ? 'queue' : definition.schedule ? 'schedule' : 'manual';
          const attempt = Number((job as any).retryCount ?? (job as any).retrycount ?? 0) + 1;
          const started = Date.now();

          await withSpan(
            `job.process ${name}`,
            {
              kind: SpanKind.CONSUMER,
              context: parentContext,
              root: !parentContext,
              attributes: {
                'messaging.system': 'pg-boss',
                'messaging.operation.type': 'process',
                'messaging.destination.name': name,
                'messaging.message.id': String(job.id),
                'okcms.job.trigger': trigger,
                'okcms.job.attempt': attempt,
              },
            },
            async (span) => {
              try {
                logger.debug('jobs.execute', `Executing job: ${name}`);
                const output = await definition.handler(payload as JobPayload);
                results.push({ id: job.id, status: 'completed', output });
                span.setAttribute('okcms.job.status', 'completed');
                recordJob(name, 'completed', Date.now() - started);
              } catch (error) {
                logger.error('jobs.execute', `Job ${name} failed`, error as Error);
                results.push({ id: job.id, status: 'failed' });
                span.setAttribute('okcms.job.status', 'failed');
                recordJob(name, 'failed', Date.now() - started);
                const err = error as Error;
                span.recordException(err);
                span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
              }
            }
          );
        }
        return results;
      });

      if (definition.schedule) {
        await boss.schedule(name, definition.schedule);
      }
    }

    span.setAttribute('okcms.jobs.registered', Object.keys(jobs).length);
    logger.info('jobs.started', 'Job scheduler started', { jobCount: Object.keys(jobs).length });
  } catch (error) {
    logger.fatal('jobs.start', 'Failed to start job scheduler', error as Error);
    throw error;
  }
  });
}

export async function stopJobs(): Promise<void> {
  if (schedulerLock) {
    try {
      await schedulerLock.query('SELECT pg_advisory_unlock(123456789)');
    } catch {
      // Ignore unlock errors
    }
    schedulerLock.release();
    schedulerLock = null;
  }

  if (boss) {
    await boss.stop();
    boss = null;
  }

  logger.info('jobs.stopped', 'Job scheduler stopped');
}

export async function queueJobLater(name: string, payload: JobPayload, delayMs: number): Promise<void> {
  await withSpan(
    `job.publish ${name}`,
    {
      kind: SpanKind.PRODUCER,
      attributes: {
        'messaging.system': 'pg-boss',
        'messaging.operation.type': 'send',
        'messaging.destination.name': name,
        'okcms.job.delay_ms': delayMs,
      },
    },
    async (span) => {
      if (!boss) {
        span.setAttribute('okcms.job.dropped', true);
        recordJob(name, 'dropped', 0);
        logger.warn('jobs.queue', 'Job scheduler not running, cannot queue job', { name });
        return;
      }

      const carrier = injectTraceContext({});
      const tracedPayload = carrier.traceparent ? { ...payload, [TRACE_CONTEXT_KEY]: carrier } : payload;
      const jobId = await boss.send(name, tracedPayload, { startAfter: delayMs, retryLimit: 3, retryDelay: 5000, retryBackoff: true });
      if (jobId) span.setAttribute('messaging.message.id', jobId);
      logger.debug('jobs.queued', `Job queued for later execution`, { name, delayMs });
    }
  );
}

export async function queueJob(name: string, payload: JobPayload): Promise<string | null> {
  return withSpan(
    `job.publish ${name}`,
    {
      kind: SpanKind.PRODUCER,
      attributes: {
        'messaging.system': 'pg-boss',
        'messaging.operation.type': 'send',
        'messaging.destination.name': name,
      },
    },
    async (span) => {
      if (!boss) {
        span.setAttribute('okcms.job.dropped', true);
        recordJob(name, 'dropped', 0);
        logger.warn('jobs.queue', 'Job scheduler not running, cannot queue job', { name });
        return null;
      }

      const carrier = injectTraceContext({});
      const tracedPayload = carrier.traceparent ? { ...payload, [TRACE_CONTEXT_KEY]: carrier } : payload;
      const jobId = await boss.send(name, tracedPayload, { retryLimit: 3, retryDelay: 5000, retryBackoff: true });
      if (jobId) span.setAttribute('messaging.message.id', jobId);
      logger.debug('jobs.queued', `Job queued for immediate execution`, { name, jobId });
      return jobId;
    }
  );
}

export async function getJob(name: string, jobId: string) {
  if (!boss) {
    logger.warn('jobs.get', 'Job scheduler not running, cannot read job', { name, jobId });
    return null;
  }

  return boss.getJobById(name, jobId);
}

export async function cancelJob(name: string, jobId: string): Promise<void> {
  if (!boss) {
    logger.warn('jobs.cancel', 'Job scheduler not running, cannot cancel job', { name, jobId });
    return;
  }

  try {
    await boss.cancel(name, jobId);
    logger.debug('jobs.cancelled', `Job cancelled`, { name, jobId });
  } catch (error) {
    logger.error('jobs.cancel_failed', `Failed to cancel job`, error as Error, { name, jobId });
  }
}
