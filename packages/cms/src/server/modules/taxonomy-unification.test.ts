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
      fieldTypeGroups: {
        findMany: vi.fn(),
      },
      fieldGroupFields: {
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

import { extractTermIds, getTaxonomyFields, syncContentTerms, validateTermIds } from './content';
import { contentTerms } from '../db/schema';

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

  it('returns empty array for non-string non-array value', () => {
    expect(extractTermIds(123 as any)).toEqual([]);
    expect(extractTermIds({} as any)).toEqual([]);
    expect(extractTermIds(true as any)).toEqual([]);
  });

  it('returns empty array for array of only empty strings', () => {
    expect(extractTermIds(['', '', ''])).toEqual([]);
  });

  it('returns single-element array for whitespace-only string', () => {
    expect(extractTermIds('   ')).toEqual(['   ']);
  });
});

describe('validateTermIds', () => {
  beforeEach(() => {
    mockDb.query.taxonomyTerms.findMany.mockReset();
    mockDb.query.fieldTypeGroups.findMany.mockReset();
    mockDb.query.fieldGroupFields.findMany.mockReset();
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

  it('throws when some term IDs are missing', async () => {
    mockDb.query.taxonomyTerms.findMany.mockResolvedValue([
      { id: 't1' },
    ]);

    await expect(validateTermIds('tax-1', ['t1', 't2', 't3'])).rejects.toThrow(
      /Invalid term IDs/,
    );
  });
});

describe('getTaxonomyFields', () => {
  beforeEach(() => {
    mockDb.query.fieldTypeGroups.findMany.mockReset();
    mockDb.query.fieldGroupFields.findMany.mockReset();
    vi.resetAllMocks();
  });

  it('returns empty array when no field groups exist', async () => {
    mockDb.query.fieldTypeGroups.findMany.mockResolvedValue([]);

    const result = await getTaxonomyFields('type-1');
    expect(result).toEqual([]);
  });

  it('returns taxonomy fields with saveTerms from field groups', async () => {
    mockDb.query.fieldTypeGroups.findMany.mockResolvedValue([
      {
        id: 'group-1',
        active: true,
      },
    ]);
    mockDb.query.fieldGroupFields.findMany.mockResolvedValue([
      {
        id: 'field-1',
        fieldGroupId: 'group-1',
        type: 'taxonomy',
        fieldName: 'category',
        config: { taxonomy: 'tax-1', multiple: true },
      },
      {
        id: 'field-2',
        fieldGroupId: 'group-1',
        type: 'text',
        fieldName: 'title',
        config: {},
      },
    ]);

    const result = await getTaxonomyFields('type-1');

    expect(result).toHaveLength(1);
    expect(result[0].fieldName).toBe('category');
    expect(result[0].config).toEqual({ taxonomy: 'tax-1', multiple: true });
  });

  it('returns empty array when no active field groups exist', async () => {
    mockDb.query.fieldTypeGroups.findMany.mockResolvedValue([]);

    const result = await getTaxonomyFields('type-1');
    expect(result).toEqual([]);
  });

  it('returns empty array when no taxonomy fields exist in groups', async () => {
    mockDb.query.fieldTypeGroups.findMany.mockResolvedValue([
      {
        id: 'group-1',
        active: true,
      },
    ]);
    mockDb.query.fieldGroupFields.findMany.mockResolvedValue([
      {
        id: 'field-1',
        fieldGroupId: 'group-1',
        type: 'text',
        fieldName: 'title',
        config: {},
      },
    ]);

    const result = await getTaxonomyFields('type-1');
    expect(result).toEqual([]);
  });

  it('returns taxonomy fields from multiple field groups', async () => {
    mockDb.query.fieldTypeGroups.findMany.mockResolvedValue([
      { id: 'group-1', active: true },
      { id: 'group-2', active: true },
    ]);
    mockDb.query.fieldGroupFields.findMany
      .mockResolvedValueOnce([
        {
          id: 'field-1',
          fieldGroupId: 'group-1',
          type: 'taxonomy',
          fieldName: 'category',
          config: { taxonomy: 'tax-1', multiple: true },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'field-2',
          fieldGroupId: 'group-2',
          type: 'taxonomy',
          fieldName: 'tag',
          config: { taxonomy: 'tax-2', multiple: false },
        },
      ]);

    const result = await getTaxonomyFields('type-1');

    expect(result).toHaveLength(2);
    expect(result[0].fieldName).toBe('category');
    expect(result[1].fieldName).toBe('tag');
  });

  it('skips non-taxonomy fields within active groups', async () => {
    mockDb.query.fieldTypeGroups.findMany.mockResolvedValue([
      { id: 'group-1', active: true },
    ]);
    mockDb.query.fieldGroupFields.findMany.mockResolvedValue([
      {
        id: 'field-1',
        fieldGroupId: 'group-1',
        type: 'text',
        fieldName: 'title',
        config: {},
      },
      {
        id: 'field-2',
        fieldGroupId: 'group-1',
        type: 'number',
        fieldName: 'price',
        config: {},
      },
    ]);

    const result = await getTaxonomyFields('type-1');
    expect(result).toEqual([]);
  });
});

describe('syncContentTerms', () => {
  beforeEach(() => {
    mockDb.delete.mockReset();
    mockDb.insert.mockReset();
    vi.resetAllMocks();
  });

  it('does nothing when termIds is undefined', async () => {
    await syncContentTerms('content-1', undefined);
    expect(mockDb.delete).not.toHaveBeenCalled();
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it('does nothing when termIds is null', async () => {
    await syncContentTerms('content-1', null as any);
    expect(mockDb.delete).not.toHaveBeenCalled();
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it('deletes existing terms and returns early when termIds is empty array', async () => {
    const deleteChain = { where: vi.fn().mockResolvedValue({}) };
    const insertChain = { values: vi.fn().mockReturnValue({ onConflictDoNothing: vi.fn().mockResolvedValue([]) }) };
    mockDb.delete.mockReturnValue(deleteChain);
    mockDb.insert.mockReturnValue(insertChain);

    await syncContentTerms('content-1', []);
    expect(mockDb.delete).toHaveBeenCalledWith(contentTerms);
    expect(deleteChain.where).toHaveBeenCalledWith(expect.anything());
    expect(insertChain.values).not.toHaveBeenCalled();
  });

  it('deletes existing terms and inserts new ones', async () => {
    const deleteChain = { where: vi.fn().mockResolvedValue({}) };
    const insertChain = { values: vi.fn().mockReturnValue({ onConflictDoNothing: vi.fn().mockResolvedValue([]) }) };
    mockDb.delete.mockReturnValue(deleteChain);
    mockDb.insert.mockReturnValue(insertChain);

    await syncContentTerms('content-1', ['t1', 't2']);
    expect(mockDb.delete).toHaveBeenCalledTimes(1);
    expect(deleteChain.where).toHaveBeenCalledTimes(1);
    expect(insertChain.values).toHaveBeenCalledWith([
      { contentId: 'content-1', taxonomyTermId: 't1' },
      { contentId: 'content-1', taxonomyTermId: 't2' },
    ]);
  });

  it('inserts term IDs in order received', async () => {
    const deleteChain = { where: vi.fn().mockResolvedValue({}) };
    const insertChain = { values: vi.fn().mockReturnValue({ onConflictDoNothing: vi.fn().mockResolvedValue([]) }) };
    mockDb.delete.mockReturnValue(deleteChain);
    mockDb.insert.mockReturnValue(insertChain);

    await syncContentTerms('content-1', ['t1', 't2']);
    expect(insertChain.values).toHaveBeenCalledWith([
      { contentId: 'content-1', taxonomyTermId: 't1' },
      { contentId: 'content-1', taxonomyTermId: 't2' },
    ]);
  });

  it('skips fields without multiple config (multiple stays undefined)', async () => {
    mockDb.query.fieldTypeGroups.findMany.mockResolvedValue([
      { id: 'group-1', active: true },
    ]);
    mockDb.query.fieldGroupFields.findMany.mockResolvedValue([
      {
        id: 'field-1',
        fieldGroupId: 'group-1',
        type: 'taxonomy',
        fieldName: 'category',
        config: { taxonomy: 'tax-1' }, // multiple não definido
      },
    ]);

    const result = await getTaxonomyFields('type-1');
    expect(result).toHaveLength(1);
    expect(result[0].config.multiple).toBeUndefined();
  });

  it('validateTermIds passes with single valid term', async () => {
    mockDb.query.taxonomyTerms.findMany.mockResolvedValue([
      { id: 't1' },
    ]);

    await expect(validateTermIds('tax-1', ['t1'])).resolves.toBeUndefined();
  });
});
