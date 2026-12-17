import { describe, expect, it, vi } from 'vitest';
import { createDataLoader } from './data-loader';

describe('createDataLoader', () => {
  it('batches same-tick loads and memoizes keys', async () => {
    const batch = vi.fn(async (keys: readonly string[]) => keys.map((key) => key.toUpperCase()));
    const loader = createDataLoader(batch);

    const [first, second, repeated] = await Promise.all([
      loader.load('a'),
      loader.load('b'),
      loader.load('a'),
    ]);

    expect([first, second, repeated]).toEqual(['A', 'B', 'A']);
    expect(batch).toHaveBeenCalledOnce();
    expect(batch).toHaveBeenCalledWith(['a', 'b']);
  });
});
