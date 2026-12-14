import { db } from '../db';
import { webhooks } from '../db/schema';
import { eq } from 'drizzle-orm';
import { logger } from './logger';
import { queueJob } from '../jobs';

/**
 * Queues `webhook.send` for every active webhook subscribed to `event`.
 *
 * Every module that changes an entity calls this with the event name listed in
 * `GET /api/v1/webhooks/events/list`, so an event offered in the admin UI is
 * always delivered somewhere.
 */
export async function fireWebhookEvent(event: string, payload: unknown): Promise<void> {
  try {
    const activeWebhooks = await db.select().from(webhooks).where(eq(webhooks.active, true));
    for (const webhook of activeWebhooks) {
      const events = (webhook.events as string[]) ?? [];
      if (!events.includes(event)) continue;
      await queueJob('webhook.send', {
        webhookId: webhook.id,
        event,
        webhookPayload: payload,
      });
    }
  } catch (error) {
    // A webhook failure must never break the write that triggered it.
    logger.warn('webhook.dispatch_failed', 'Could not queue webhook event', {
      event,
      error: (error as Error).message,
    });
  }
}
