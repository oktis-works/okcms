import { describe, it, expect, vi, beforeEach } from 'vitest';

// Database mock (drizzle). `vi.hoisted` lets the `vi.mock` factories below see
// these values before the route module is imported.
const { mockDb } = vi.hoisted(() => {
  const mockDb = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    query: {
      taxonomyTerms: {
        findMany: vi.fn(),
      },
    },
  };
  return { mockDb };
});

vi.mock('../db', () => ({ db: mockDb }));
vi.mock('../db/schema', () => {
  const actual = vi.importActual('../db/schema');
  return actual;
});
vi.mock('../utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { extractTermIds, validateTermIds } from './content';

describe('extractTermIds', () => {
  it('returns empty array for null/undefined', () => {
    expect(extractTermIds(null)).toEqual([]);
    expect(extractTermIds(undefined)).toEqual([]);
  });

  it('returns empty array for empty string', () => {
    expect(extractTermIds('')).toEqual([]);
  });

  it('returns single ID for a string', () => {
    expect(extractTermIds('abc-123')).toEqual(['abc-123']);
  });

  it('returns array of IDs for an array', () => {
    expect(extractTermIds(['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
  });

  it('filters empty strings from arrays', () => {
    expect(extractTermIds(['a', '', 'b', '', 'c'])).toEqual(['a', 'b', 'c']);
  });

  it('ignores non-string values in arrays', () => {
    expect(extractTermIds(['a', 123, null, 'b'])).toEqual(['a', 'b']);
  });
});

describe('validateTermIds', () => {
  beforeEach(() => {
    mockDb.query.taxonomyTerms.findMany.mockReset();
    vi.resetAllMocks();
  });

  it('resolves immediately when no term IDs', async () => {
    await expect(validateTermIds('tax-1', [])).resolves.toBeUndefined();
    expect(mockDb.query.taxonomyTerms.findMany).not.toHaveBeenCalled();
  });

  it('passes when all term IDs exist in the taxonomy', async () => {
    mockDb.query.taxonomyTerms.findMany.mockResolvedValue([
      { id: 't1' },
      { id: 't2' },
    ]);

    await expect(validateTermIds('tax-1', ['t1', 't2'])).resolves.toBeUndefined();
    expect(mockDb.query.taxonomyTerms.findMany).toHaveBeenCalledWith({
      where: expect.anything(),
      columns: { id: true },
    });
  });

  it('throws when a term ID does not exist', async () => {
    mockDb.query.taxonomyTerms.findMany.mockResolvedValue([
      { id: 't1' },
    ]);

    await expect(validateTermIds('tax-1', ['t1', 't99'])).rejects.toThrow(
      /Invalid term IDs/,
    );
  });

  it('throws when taxonomy ID is wrong (no terms match)', async () => {
    mockDb.query.taxonomyTerms.findMany.mockResolvedValue([]);

    await expect(validateTermIds('wrong-tax', ['t1'])).rejects.toThrow(
      /Invalid term IDs/,
    );
  });
});
