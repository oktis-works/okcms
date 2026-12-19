import * as Y from 'yjs';
import { logger } from '../utils/logger';
import { db } from '../db';
import { eq } from 'drizzle-orm';
import { content, users } from '../db/schema';
import { verifyAccessToken } from '../utils/jwt';
import { encoding, decoding } from 'lib0';
import * as awarenessProtocol from 'y-protocols/awareness';
import type { ServerWebSocket } from 'bun';
import Redis from 'ioredis';
import { SpanKind } from '@opentelemetry/api';
import { contextFromTraceparent, withSpan } from '../tracing';
import { recordWs } from '../utils/metrics';

// ---------------------------------------------------------------------------
// Redis client (optional; falls back to in-memory only when unavailable)
// ---------------------------------------------------------------------------
let redis: Redis | null = null;
try {
  redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT || 6379),
    lazyConnect: true,
    maxRetriesPerRequest: 1,
  });
  void redis.connect().catch(() => {
    redis = null;
    logger.warn('collaboration.redis', 'Redis unavailable, collaboration will run in-memory only (single-instance)');
  });
} catch {
  redis = null;
  logger.warn('collaboration.redis', 'Redis not configured, collaboration will run in-memory only (single-instance)');
}

// ---------------------------------------------------------------------------
// In-memory stores (local cache / single-instance fallback)
// ---------------------------------------------------------------------------
const docStore = new Map<string, Y.Doc>();
const awarenessStore = new Map<string, awarenessProtocol.Awareness>();
const clientStore = new Map<string, Set<ServerWebSocket<CollaborationWSData>>>();

// Redis pub/sub channel for cross-instance sync
const REDIS_CHANNEL = 'okcms:collab:updates';
const REDIS_DOC_PREFIX = 'okcms:collab:doc:';
const DOC_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toUint8Array(message: string | Buffer | ArrayBuffer | Uint8Array): Uint8Array {
  if (message instanceof Uint8Array) return message;
  if (message instanceof ArrayBuffer) return new Uint8Array(message);
  if (Buffer.isBuffer(message)) return new Uint8Array(message.buffer, message.byteOffset, message.byteLength);
  if (typeof message === 'string') {
    try {
      return new TextEncoder().encode(message);
    } catch {
      return new Uint8Array();
    }
  }
  return new Uint8Array();
}

// Persist a Yjs update vector to Redis (and local doc)
async function persistToRedis(contentId: string, update: Uint8Array): Promise<void> {
  await withSpan(
    'redis.persist',
    { kind: SpanKind.CLIENT, attributes: { 'db.system': 'redis', 'okcms.redis.available': Boolean(redis) } },
    async () => {
      if (!redis) return;
      try {
        const key = `${REDIS_DOC_PREFIX}${contentId}`;
        await withSpan('redis SET', { kind: SpanKind.CLIENT, attributes: { 'db.system': 'redis', 'db.operation': 'SET' } }, () => redis!.set(key, Buffer.from(update)));
        await withSpan('redis EXPIRE', { kind: SpanKind.CLIENT, attributes: { 'db.system': 'redis', 'db.operation': 'EXPIRE' } }, () => redis!.expire(key, DOC_TTL_SECONDS));
        // Broadcast to other instances
        await withSpan('redis PUBLISH', { kind: SpanKind.CLIENT, attributes: { 'db.system': 'redis', 'db.operation': 'PUBLISH' } }, () =>
          redis!.publish(REDIS_CHANNEL, JSON.stringify({ contentId, update: Array.from(update) }))
        );
      } catch (error) {
        logger.warn('collaboration.redis.persist', 'Failed to persist to Redis', {
          meta: { contentId, errorMessage: (error as Error).message },
        });
      }
    }
  );
}

// Load a Yjs doc from Redis (if available)
async function loadFromRedis(contentId: string, doc: Y.Doc): Promise<void> {
  await withSpan(
    'redis.load',
    { kind: SpanKind.CLIENT, attributes: { 'db.system': 'redis', 'okcms.redis.available': Boolean(redis) } },
    async () => {
      if (!redis) return;
      try {
        const key = `${REDIS_DOC_PREFIX}${contentId}`;
        const data = await withSpan('redis GET', { kind: SpanKind.CLIENT, attributes: { 'db.system': 'redis', 'db.operation': 'GET' } }, () => redis!.get(key));
        if (data) {
          const update = new Uint8Array(Buffer.from(data, 'base64'));
          Y.applyUpdate(doc, update);
          logger.debug('collaboration.redis.load', 'Doc loaded from Redis', { meta: { contentId } });
        }
      } catch (error) {
        logger.warn('collaboration.redis.load', 'Failed to load from Redis', {
          meta: { contentId, errorMessage: (error as Error).message },
        });
      }
    }
  );
}

// Subscribe to Redis pub/sub for cross-instance sync
if (redis) {
  void redis.subscribe(REDIS_CHANNEL, (err) => {
    if (err) {
      logger.warn('collaboration.redis.subscribe', 'Failed to subscribe to Redis channel', { error: err.message });
    }
  });

  redis.on('message', (channel, message) => {
    if (channel !== REDIS_CHANNEL) return;
    try {
      const { contentId, update } = JSON.parse(message);
      const doc = docStore.get(contentId);
      if (doc) {
        const updateArray = new Uint8Array(update);
        Y.applyUpdate(doc, updateArray);
      }
    } catch {
      // Ignore malformed messages
    }
  });
}

// ---------------------------------------------------------------------------
// WebSocket data type for collaboration
// ---------------------------------------------------------------------------
interface CollaborationWSData {
  contentId: string;
  traceparent?: string;
}

// Message types for Yjs WebSocket protocol
const messageSync = 0;
const messageAwareness = 1;
const messageAuth = 2;

/**
 * Get or create a Yjs document for a content item
 */
export function getOrCreateDoc(contentId: string): Y.Doc {
  if (!docStore.has(contentId)) {
    const doc = new Y.Doc();
    docStore.set(contentId, doc);

    const awareness = new awarenessProtocol.Awareness(doc);
    awarenessStore.set(contentId, awareness);
    clientStore.set(contentId, new Set());

    // Load persisted content from database (local fallback)
    loadPersistedContent(contentId, doc);

    // Load from Redis if available (cross-instance sync)
    if (redis) {
      void loadFromRedis(contentId, doc);
    }

    logger.info('collaboration.doc.created', 'Yjs document created', { meta: { contentId } });
  }
  return docStore.get(contentId)!;
}

/**
 * Get awareness for a document
 */
export function getAwareness(contentId: string): awarenessProtocol.Awareness {
  if (!awarenessStore.has(contentId)) {
    const doc = getOrCreateDoc(contentId);
    const awareness = new awarenessProtocol.Awareness(doc);
    awarenessStore.set(contentId, awareness);
  }
  return awarenessStore.get(contentId)!;
}

/**
 * Load persisted content from database into Yjs document
 */
async function loadPersistedContent(contentId: string, doc: Y.Doc) {
  try {
    const contentItem = await db.query.content.findFirst({
      where: eq(content.id, contentId),
    });

    if (contentItem?.body) {
      const yBody = doc.getMap('body');
      const bodyData = contentItem.body as Record<string, any>;
      for (const [key, value] of Object.entries(bodyData)) {
        yBody.set(key, value);
      }
      logger.debug('collaboration.doc.loaded', 'Content loaded into Yjs doc', { meta: { contentId } });
    }
  } catch (error) {
    logger.warn('collaboration.doc.load_failed', 'Failed to load persisted content', {
      meta: { contentId, errorMessage: (error as Error).message },
    });
  }
}

/**
 * Persist Yjs document to database and Redis
 */
export async function persistDoc(contentId: string): Promise<void> {
  const doc = docStore.get(contentId);
  if (!doc) return;

  return withSpan('collaboration.persist', { attributes: { 'okcms.collab.content_id': contentId } }, async () => {
  try {
    const yBody = doc.getMap('body');
    const bodyObj: Record<string, any> = {};
    yBody.forEach((value, key) => {
      bodyObj[key] = value;
    });

    await db.update(content)
      .set({ body: bodyObj, updatedAt: new Date() })
      .where(eq(content.id, contentId));

    // Persist Yjs update vector to Redis for cross-instance sync
    const update = Y.encodeStateAsUpdate(doc);
    await persistToRedis(contentId, update);

    logger.debug('collaboration.doc.persisted', 'Yjs document persisted', { meta: { contentId } });
  } catch (error) {
    logger.error('collaboration.doc.persist_failed', 'Failed to persist Yjs document', error as Error, {
      meta: { contentId },
    });
  }
  });
}

/**
 * Auto-persist documents periodically
 */
export function startAutoPersist(intervalMs = 30000): void {
  setInterval(async () => {
    if (docStore.size === 0) return;
    await withSpan(
      'collaboration.auto_persist',
      { attributes: { 'okcms.collab.docs': docStore.size, 'okcms.collab.interval_ms': intervalMs } },
      async () => {
        for (const contentId of docStore.keys()) {
          await persistDoc(contentId);
        }
      }
    );
  }, intervalMs);
}

/**
 * Handle Yjs WebSocket messages for a specific document
 */
function handleCollaborationMessage(
  ws: ServerWebSocket<CollaborationWSData>,
  contentId: string,
  message: string | Buffer | ArrayBuffer | Uint8Array
) {
  const doc = getOrCreateDoc(contentId);
  const awareness = getAwareness(contentId);

  const messageBuffer = toUint8Array(message);
  if (messageBuffer.length === 0) return;

  try {
    const decoder = decoding.createDecoder(messageBuffer);
    if (!decoding.hasContent(decoder)) return;

    const messageType = decoding.readVarUint(decoder);

    switch (messageType) {
      case messageSync: {
        recordWs('message_sync');
        const update = Y.encodeStateAsUpdate(doc);
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, messageSync);
        encoding.writeVarUint8Array(encoder, update);
        ws.send(encoding.toUint8Array(encoder) as unknown as Uint8Array);
        break;
      }
      case messageAwareness: {
        recordWs('message_awareness');
        if (!decoding.hasContent(decoder)) return;
        const awarenessUpdate = decoding.readVarUint8Array(decoder);
        awarenessProtocol.applyAwarenessUpdate(awareness, awarenessUpdate, ws);
        broadcastAwareness(awareness, awarenessUpdate, ws, contentId);
        break;
      }
      case messageAuth: {
        break;
      }
    }
  } catch (error) {
    logger.warn('collaboration.message.error', 'Failed to handle collaboration message', {
      meta: { contentId, errorMessage: (error as Error).message },
    });
  }
}

/**
 * Broadcast awareness update to all other clients for a document
 */
function broadcastAwareness(
  awareness: awarenessProtocol.Awareness,
  update: Uint8Array,
  sender: ServerWebSocket<CollaborationWSData>,
  contentId: string
) {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, messageAwareness);
  encoding.writeVarUint8Array(encoder, update);
  const message = encoding.toUint8Array(encoder);

  const clients = clientStore.get(contentId);
  if (clients) {
    for (const client of clients) {
      if (client !== sender && client.readyState === 1) {
        client.send(message);
      }
    }
  }
}

/**
 * Register a WebSocket client for a document
 */
export function registerCollaborationClient(contentId: string, ws: ServerWebSocket<CollaborationWSData>) {
  const clients = clientStore.get(contentId);
  if (clients) {
    clients.add(ws);
  }
}

/**
 * Unregister a WebSocket client for a document
 */
export function unregisterCollaborationClient(contentId: string, ws: ServerWebSocket<CollaborationWSData>) {
  const clients = clientStore.get(contentId);
  if (clients) {
    clients.delete(ws);
  }
}

/**
 * Get document stats for monitoring
 */
export function getCollaborationStats() {
  const docs: Array<{ contentId: string; clientCount: number; awarenessCount: number; documentSize: number }> = [];

  for (const [contentId, doc] of docStore.entries()) {
    const clients = clientStore.get(contentId);
    const awareness = awarenessStore.get(contentId);
    docs.push({
      contentId,
      clientCount: clients?.size || 0,
      awarenessCount: awareness?.getStates().size || 0,
      documentSize: Y.encodeStateAsUpdate(doc).byteLength,
    });
  }

  return {
    totalDocuments: docStore.size,
    documents: docs,
  };
}

/**
 * Get the contentId from a WebSocket
 */
function getContentIdFromWs(ws: ServerWebSocket<CollaborationWSData>): string | null {
  return ws.data?.contentId || null;
}

/**
 * Create Bun WebSocket handler for collaboration
 */
export function createCollaborationWebSocketHandler() {
  return {
    open(ws: ServerWebSocket<CollaborationWSData>) {
      const contentId = getContentIdFromWs(ws);
      const parentContext = contextFromTraceparent(ws.data?.traceparent);

      if (!contentId) {
        ws.close(4001, 'Missing contentId');
        return;
      }

      void withSpan(
        'collaboration.ws.open',
        {
          kind: SpanKind.SERVER,
          context: parentContext,
          attributes: { 'okcms.collab.content_id': contentId },
        },
        async () => {
          registerCollaborationClient(contentId, ws);

          const doc = getOrCreateDoc(contentId);
          const update = Y.encodeStateAsUpdate(doc);
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, messageSync);
          encoding.writeVarUint8Array(encoder, update);
          ws.send(encoding.toUint8Array(encoder) as unknown as Uint8Array);

          logger.info('collaboration.client.connected', 'Client connected to collaboration', {
            meta: { contentId, clientCount: clientStore.get(contentId)?.size || 0 },
          });
        }
      );
    },
    message(ws: ServerWebSocket<CollaborationWSData>, message: string | Buffer | ArrayBuffer | Uint8Array) {
      const contentId = getContentIdFromWs(ws);
      if (!contentId) return;
      handleCollaborationMessage(ws, contentId, message);
    },
    close(ws: ServerWebSocket<CollaborationWSData>, _code: number, _reason: string) {
      const contentId = getContentIdFromWs(ws);
      if (!contentId) return;
      const parentContext = contextFromTraceparent(ws.data?.traceparent);
      void withSpan(
        'collaboration.ws.close',
        {
          kind: SpanKind.SERVER,
          context: parentContext,
          attributes: { 'okcms.collab.content_id': contentId, 'okcms.collab.close_code': _code },
        },
        async () => {
          unregisterCollaborationClient(contentId, ws);

          logger.info('collaboration.client.disconnected', 'Client disconnected from collaboration', {
            meta: { contentId, clientCount: clientStore.get(contentId)?.size || 0 },
          });
        }
      );
    },
  };
}

/**
 * Verify that a WebSocket client may edit collaboration documents.
 */
export async function authorizeCollaborationAccess(token: string): Promise<boolean> {
  const payload = await verifyAccessToken(token);
  if (!payload?.sub) return false;

  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.sub),
    with: {
      userRoles: {
        with: {
          role: {
            with: {
              rolePermissions: { with: { permission: true } },
            },
          },
        },
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') return false;

  return user.userRoles.some(
    (ur) =>
      ur.role.slug === 'admin' ||
      ur.role.rolePermissions.some(
        (rp) =>
          rp.permission.resource === 'content' &&
          ['write', 'update', 'create'].includes(rp.permission.action)
      )
  );
}
