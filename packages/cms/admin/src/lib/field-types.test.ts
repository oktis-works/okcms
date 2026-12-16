import { describe, it, expect } from 'vitest';
import { reorderList } from '@/lib/field-types';

describe('reorderList', () => {
  const items = [
    { id: 'a', sortOrder: 0 },
    { id: 'b', sortOrder: 1 },
    { id: 'c', sortOrder: 2 },
    { id: 'd', sortOrder: 3 },
  ];

  it('reorders to the given sequence', () => {
    const result = reorderList(items, ['c', 'a', 'd', 'b']);
    expect(result.map((i) => i.id)).toEqual(['c', 'a', 'd', 'b']);
  });

  it('moves an element to the front', () => {
    const result = reorderList(items, ['d', 'a', 'b', 'c']);
    expect(result.map((i) => i.id)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('moves an element to the back', () => {
    const result = reorderList(items, ['a', 'b', 'c', 'd']);
    expect(result.map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('does not mutate the original list', () => {
    reorderList(items, ['c', 'b', 'a', 'd']);
    expect(items.map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('handles a single element', () => {
    expect(reorderList([items[0]], [items[0].id]).map((i) => i.id)).toEqual([
      'a',
    ]);
  });

  it('handles an empty list', () => {
    expect(reorderList([], [])).toEqual([]);
  });
});
