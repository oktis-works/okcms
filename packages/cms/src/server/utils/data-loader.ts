export type BatchLoadFn<K, V> = (keys: readonly K[]) => Promise<ReadonlyArray<V>>;

/**
 * Request-scoped batching and memoisation for repeated relation lookups.
 * Create one loader per request; it never shares data between requests.
 */
export function createDataLoader<K, V>(batchLoad: BatchLoadFn<K, V>): {
  load(key: K): Promise<V>;
  clear(): void;
} {
  const cache = new Map<K, Promise<V>>();
  let pending: Array<{ key: K; resolve: (value: V) => void; reject: (error: unknown) => void }> = [];
  let scheduled = false;

  const dispatch = () => {
    scheduled = false;
    const batch = pending;
    pending = [];
    void batchLoad(batch.map((entry) => entry.key)).then((values) => {
      batch.forEach((entry, index) => entry.resolve(values[index] as V));
    }).catch((error) => {
      batch.forEach((entry) => entry.reject(error));
    });
  };

  return {
    load(key) {
      const cached = cache.get(key);
      if (cached) return cached;
      const promise = new Promise<V>((resolve, reject) => {
        pending.push({ key, resolve, reject });
        if (!scheduled) {
          scheduled = true;
          queueMicrotask(dispatch);
        }
      });
      cache.set(key, promise);
      return promise;
    },
    clear() {
      cache.clear();
    },
  };
}
