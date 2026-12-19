import { logger } from '../utils/logger';

/**
 * Two-level cache for translation catalogs.
 *
 * L1: in-process memory (Map) with TTL.
 * L2: Redis when REDIS_URL is configured, with invalidation broadcast through
 *     the `okcms:i18n:invalidated` pub/sub channel so every server instance
 *     drops stale entries at the same time.
 */

const CHANNEL = 'okcms:i18n:invalidated';
const KEY_PREFIX = 'okcms:i18n:';

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const memory = new Map<string, CacheEntry>();

let redisPublisher: any = null;
let redisSubscriber: any = null;
let redisInit: Promise<void> | null = null;
let redisRetryAfter = 0;
const REDIS_RETRY_DELAY_MS = 30000;

export function i18nCacheDisabled(): boolean {
  return process.env.OKCMS_I18N_DISABLE_CACHE === 'true';
}

export function i18nCacheTtlSeconds(): number {
  const parsed = Number(process.env.OKCMS_I18N_CACHE_TTL_SECONDS ?? 300);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 300;
}

function clearMemory(locale?: string): void {
  if (!locale) {
    memory.clear();
    return;
  }
  const marker = `:${locale}:`;
  for (const key of memory.keys()) {
    if (key.startsWith(KEY_PREFIX) && key.includes(marker)) {
      memory.delete(key);
    }
  }
}

async function ensureRedis(): Promise<void> {
  if (redisInit) return redisInit;
  if (Date.now() < redisRetryAfter) return;
  redisInit = (async () => {
    const url = process.env.REDIS_URL;
    if (!url) return;
    try {
      const mod = await import('ioredis');
      const RedisCtor = (mod as any).default ?? mod;
      redisSubscriber = new RedisCtor(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      });
      redisSubscriber.on('error', () => {});
      await redisSubscriber.connect();
      await redisSubscriber.subscribe(CHANNEL);
      redisSubscriber.on('message', (channel: string, message: string) => {
        if (channel !== CHANNEL) return;
        try {
          const payload = JSON.parse(message) as { locale?: string };
          clearMemory(payload.locale);
        } catch {
          clearMemory();
        }
      });

      redisPublisher = new RedisCtor(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      });
      redisPublisher.on('error', () => {});
      await redisPublisher.connect();
    } catch (error) {
      redisPublisher = null;
      redisSubscriber = null;
      redisInit = null;
      redisRetryAfter = Date.now() + REDIS_RETRY_DELAY_MS;
      logger.debug('i18n.cache.redis', 'Redis cache unavailable, using memory only', {
        error: (error as Error).message,
      });
    }
  })();
  await redisInit;
  if (!redisPublisher) redisInit = null;
}

async function deleteRedisKeys(locale?: string): Promise<void> {
  if (!redisPublisher) return;
  const pattern = locale ? `${KEY_PREFIX}${locale}:*` : `${KEY_PREFIX}*`;
  try {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redisPublisher.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) await redisPublisher.del(...keys);
    } while (cursor !== '0');
  } catch {
    // Best effort: TTL still bounds stale L2 entries.
  }
}

export async function cacheGet(key: string): Promise<unknown | null> {
  if (i18nCacheDisabled()) return null;

  const local = memory.get(key);
  if (local) {
    if (local.expiresAt > Date.now()) return local.value;
    memory.delete(key);
  }

  await ensureRedis();
  if (!redisPublisher) return null;
  try {
    const raw = await redisPublisher.get(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as unknown;
    memory.set(key, { value, expiresAt: Date.now() + i18nCacheTtlSeconds() * 1000 });
    return value;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, locale: string): Promise<void> {
  if (i18nCacheDisabled()) return;

  const ttl = i18nCacheTtlSeconds();
  memory.set(key, { value, expiresAt: Date.now() + ttl * 1000 });

  await ensureRedis();
  if (!redisPublisher) return;
  try {
    await redisPublisher.set(key, JSON.stringify(value), 'EX', ttl);
  } catch {
    // Cache write failure never blocks catalog loading.
  }
}

export async function invalidateI18nCache(locale?: string): Promise<void> {
  clearMemory(locale);
  await ensureRedis();
  if (!redisPublisher) return;
  try {
    await redisPublisher.publish(CHANNEL, JSON.stringify({ locale: locale ?? null }));
    await deleteRedisKeys(locale);
  } catch {
    // Invalidation is best effort; local memory is already cleared.
  }
}

export async function closeI18nCache(): Promise<void> {
  for (const client of [redisPublisher, redisSubscriber]) {
    try {
      if (client) await client.quit();
    } catch {
      // ignore
    }
  }
  redisPublisher = null;
  redisSubscriber = null;
  redisInit = null;
  redisRetryAfter = 0;
  memory.clear();
}

export function i18nCacheKey(locale: string, namespaces?: string[]): string {
  const scope = namespaces && namespaces.length > 0 ? [...namespaces].sort().join(',') : '*';
  return `${KEY_PREFIX}${locale}:${scope}`;
}
