import * as Y from 'yjs';
import { logger } from '../utils/logger';
import { db } from '../db';
import { eq } from 'drizzle-orm';
import { content, users } from '../db/schema';
import { verifyAccessToken } from '../utils/jwt';
import { encoding, decoding } from 'lib0';
import * as awarenessProtocol from 'y-protocols/awareness';
import type { ServerWebSocket } from 'bun';

// Safely convert WebSocket message to Uint8Array
function toUint8Array(message: string | Buffer | ArrayBuffer | Uint8Array): Uint8Array {
  if (message instanceof Uint8Array) return message;
  if (message instanceof ArrayBuffer) return new Uint8Array(message);
  if (Buffer.isBuffer(message)) return new Uint8Array(message.buffer, message.byteOffset, message.byteLength);
  if (typeof message === 'string') {
    // String messages are likely JSON or text, not binary Yjs data
    try {
      return new TextEncoder().encode(message);
    } catch {
      return new Uint8Array();
    }
  }
  return new Uint8Array();
}

// WebSocket data type for collaboration
interface CollaborationWSData {
  contentId: string;
}

// In-memory store for Yjs documents (in production, use Redis or database persistence)
const docStore = new Map<string, Y.Doc>();

// Awareness states per document - using proper Awareness type
const awarenessStore = new Map<string, awarenessProtocol.Awareness>();

// Track connected clients per document
const clientStore = new Map<string, Set<ServerWebSocket<CollaborationWSData>>>();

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
    
    // Create proper Awareness instance
    const awareness = new awarenessProtocol.Awareness(doc);
    awarenessStore.set(contentId, awareness);
    clientStore.set(contentId, new Set());
    
    // Load persisted content if exists
    loadPersistedContent(contentId, doc);
    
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
      
      // Convert TipTap JSON to Yjs Map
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
 * Persist Yjs document to database
 */
export async function persistDoc(contentId: string): Promise<void> {
  const doc = docStore.get(contentId);
  if (!doc) return;

  try {
    const yBody = doc.getMap('body');
    const bodyObj: Record<string, any> = {};
    
    yBody.forEach((value, key) => {
      bodyObj[key] = value;
    });

    await db.update(content)
      .set({ 
        body: bodyObj,
        updatedAt: new Date(),
      })
      .where(eq(content.id, contentId));

    logger.debug('collaboration.doc.persisted', 'Yjs document persisted', { meta: { contentId } });
  } catch (error) {
    logger.error('collaboration.doc.persist_failed', 'Failed to persist Yjs document', error as Error, { meta: { contentId } });
  }
}

/**
 * Auto-persist documents periodically
 */
export function startAutoPersist(intervalMs = 30000): void {
  setInterval(async () => {
    for (const contentId of docStore.keys()) {
      await persistDoc(contentId);
    }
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
  
  // Convert to Uint8Array safely
  const messageBuffer = toUint8Array(message);
  
  // Skip empty messages
  if (messageBuffer.length === 0) return;
  
  try {
    const decoder = decoding.createDecoder(messageBuffer);
    
    // Check if we have enough data for message type
    if (!decoding.hasContent(decoder)) return;
    
    const messageType = decoding.readVarUint(decoder);
    
    switch (messageType) {
      case messageSync: {
        // Handle sync message - send current document state
        const update = Y.encodeStateAsUpdate(doc);
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, messageSync);
        encoding.writeVarUint8Array(encoder, update);
        ws.send(encoding.toUint8Array(encoder) as unknown as Uint8Array);
        break;
      }
      case messageAwareness: {
        // Handle awareness updates (cursors, selections)
        if (!decoding.hasContent(decoder)) return;
        const awarenessUpdate = decoding.readVarUint8Array(decoder);
        // Apply awareness update
        awarenessProtocol.applyAwarenessUpdate(awareness, awarenessUpdate, ws);
        // Broadcast to other clients
        broadcastAwareness(awareness, awarenessUpdate, ws, contentId);
        break;
      }
      case messageAuth: {
        // Handle authentication - placeholder for future use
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
      if (client !== sender && client.readyState === 1) { // WebSocket.OPEN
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
      
      if (!contentId) {
        ws.close(4001, 'Missing contentId');
        return;
      }

      // Register client
      registerCollaborationClient(contentId, ws);
      
      // Send initial sync
      const doc = getOrCreateDoc(contentId);
      const update = Y.encodeStateAsUpdate(doc);
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, messageSync);
      encoding.writeVarUint8Array(encoder, update);
      ws.send(encoding.toUint8Array(encoder) as unknown as Uint8Array);

      logger.info('collaboration.client.connected', 'Client connected to collaboration', {
        meta: { contentId, clientCount: clientStore.get(contentId)?.size || 0 },
      });
    },
    message(ws: ServerWebSocket<CollaborationWSData>, message: string | Buffer | ArrayBuffer | Uint8Array) {
      const contentId = getContentIdFromWs(ws);
      if (!contentId) return;
      
      handleCollaborationMessage(ws, contentId, message);
    },
    close(ws: ServerWebSocket<CollaborationWSData>, _code: number, _reason: string) {
      const contentId = getContentIdFromWs(ws);
      if (!contentId) return;
      
      unregisterCollaborationClient(contentId, ws);
      
      logger.info('collaboration.client.disconnected', 'Client disconnected from collaboration', {
        meta: { contentId, clientCount: clientStore.get(contentId)?.size || 0 },
      });
    },
  };
}

/**
 * Verify that a WebSocket client may edit collaboration documents.
 * Requires a valid access token whose user is active and has content write access.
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