import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock db module
vi.mock('../db', () => ({
  db: {
    query: {
      fieldGroupFields: { findMany: vi.fn() },
      fieldGroupFieldChoices: { findMany: vi.fn() },
      fieldGroupFieldLayouts: { findMany: vi.fn() },
    },
  },
}));

// Mock schema module
vi.mock('../db/schema', () => ({
  fieldGroupFields: Symbol('fieldGroupFields'),
  fieldGroupFieldChoices: Symbol('fieldGroupFieldChoices'),
  fieldGroupFieldLayouts: Symbol('fieldGroupFieldLayouts'),
  eq: (...args: any[]) => ({ __eq: args }),
  and: (...args: any[]) => ({ __and: args }),
  isNull: (...args: any[]) => ({ __isNull: args }),
  asc: (...args: any[]) => ({ __asc: args }),
}));

import { buildFieldTree, buildSubfields, buildLayouts } from './field-groups';
import { db } from '../db';

const fieldGroupFieldsQuery = db.query.fieldGroupFields.findMany as any;
const fieldGroupFieldChoicesQuery = db.query.fieldGroupFieldChoices.findMany as any;
const fieldGroupFieldLayoutsQuery = db.query.fieldGroupFieldLayouts.findMany as any;

function topLevelField(overrides: Record<string, any> = {}): any {
  return {
    id: 'field-1',
    fieldGroupId: 'group-1',
    parentFieldId: null,
    layoutId: null,
    name: 'Field',
    fieldName: 'field',
    type: 'text',
    category: null,
    config: {},
    validation: {},
    conditionalLogic: [],
    sortOrder: 0,
    isRequired: false,
    instructions: null,
    placeholder: null,
    wrapperWidth: null,
    wrapperClass: null,
    fieldVisibility: 'visible',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function choice(overrides: Record<string, any> = {}): any {
  return {
    id: 'choice-1',
    fieldId: 'field-1',
    label: 'Red',
    value: 'red',
    isDefault: false,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function layout(overrides: Record<string, any> = {}): any {
  return {
    id: 'layout-1',
    fieldGroupId: 'group-1',
    parentFieldId: 'field-1',
    name: 'layout_a',
    label: 'Layout A',
    display: 'default',
    min: null,
    max: null,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  fieldGroupFieldsQuery.mockResolvedValue([]);
  fieldGroupFieldChoicesQuery.mockResolvedValue([]);
  fieldGroupFieldLayoutsQuery.mockResolvedValue([]);
});

describe('buildFieldTree', () => {
  it('should return top-level fields ordered by sort_order', async () => {
    fieldGroupFieldsQuery.mockResolvedValue([
      topLevelField({ id: 'field-1', fieldName: 'field_a', sortOrder: 0 }),
      topLevelField({ id: 'field-2', fieldName: 'field_b', sortOrder: 1 }),
    ]);
    fieldGroupFieldChoicesQuery.mockResolvedValue([]);
    fieldGroupFieldLayoutsQuery.mockResolvedValue([]);

    const result = await buildFieldTree('group-1');

    expect(result).toHaveLength(2);
    expect(result[0].fieldName).toBe('field_a');
    expect(result[1].fieldName).toBe('field_b');
    expect(result[0].sortOrder).toBe(0);
    expect(result[1].sortOrder).toBe(1);
  });

  it('should include choices for select fields', async () => {
    fieldGroupFieldsQuery.mockResolvedValue([
      topLevelField({ id: 'field-1', fieldName: 'color', type: 'select' }),
    ]);
    fieldGroupFieldChoicesQuery.mockResolvedValue([
      choice({ id: 'choice-1', label: 'Red', value: 'red', isDefault: true, sortOrder: 0 }),
      choice({ id: 'choice-2', label: 'Blue', value: 'blue', isDefault: false, sortOrder: 1 }),
    ]);
    fieldGroupFieldLayoutsQuery.mockResolvedValue([]);

    const result = await buildFieldTree('group-1');

    expect(result).toHaveLength(1);
    expect(result[0].choices).toHaveLength(2);
    expect(result[0].choices[0]).toEqual({
      id: 'choice-1',
      label: 'Red',
      value: 'red',
      isDefault: true,
      sortOrder: 0,
    });
    expect(result[0].choices[1]).toEqual({
      id: 'choice-2',
      label: 'Blue',
      value: 'blue',
      isDefault: false,
      sortOrder: 1,
    });
  });

  it('should include subfields for group fields', async () => {
    fieldGroupFieldsQuery
      .mockResolvedValueOnce([
        topLevelField({ id: 'field-1', fieldName: 'address', type: 'group' }),
      ])
      .mockResolvedValueOnce([
        topLevelField({
          id: 'field-2',
          fieldName: 'street',
          type: 'text',
          parentFieldId: 'field-1',
          sortOrder: 0,
        }),
      ]);
    fieldGroupFieldChoicesQuery.mockResolvedValue([]);
    fieldGroupFieldLayoutsQuery.mockResolvedValue([]);

    const result = await buildFieldTree('group-1');

    expect(result).toHaveLength(1);
    expect(result[0].fieldType).toBe('group');
    expect(result[0].subfields).toHaveLength(1);
    expect(result[0].subfields![0].fieldName).toBe('street');
    expect(result[0].subfields![0].fieldType).toBe('text');
  });

  it('should include layouts for flexible_content fields', async () => {
    fieldGroupFieldsQuery
      .mockResolvedValueOnce([
        topLevelField({ id: 'field-1', fieldName: 'hero', type: 'flexible_content' }),
      ])
      .mockResolvedValueOnce([
        topLevelField({
          id: 'field-2',
          fieldName: 'title',
          type: 'text',
          layoutId: 'layout-1',
          sortOrder: 0,
        }),
      ]);
    fieldGroupFieldLayoutsQuery.mockResolvedValueOnce([
      layout({ id: 'layout-1', name: 'hero_text', label: 'Hero Text' }),
    ]);
    fieldGroupFieldChoicesQuery.mockResolvedValue([]);

    const result = await buildFieldTree('group-1');

    expect(result).toHaveLength(1);
    expect(result[0].fieldType).toBe('flexible_content');
    expect(result[0].layouts).toHaveLength(1);
    expect(result[0].layouts![0].name).toBe('hero_text');
    expect(result[0].layouts![0].fields).toHaveLength(1);
    expect(result[0].layouts![0].fields[0].fieldName).toBe('title');
  });

  it('should return empty array when group has no fields', async () => {
    const result = await buildFieldTree('empty-group');
    expect(result).toEqual([]);
  });
});

describe('buildSubfields', () => {
  it('should return subfields for a parent field', async () => {
    fieldGroupFieldsQuery.mockResolvedValue([
      topLevelField({
        id: 'sub-1',
        fieldName: 'sub_field',
        type: 'text',
        parentFieldId: 'parent-1',
        sortOrder: 0,
      }),
    ]);
    fieldGroupFieldChoicesQuery.mockResolvedValue([]);
    fieldGroupFieldLayoutsQuery.mockResolvedValue([]);

    const result = await buildSubfields('parent-1');

    expect(result).toHaveLength(1);
    expect(result[0].fieldName).toBe('sub_field');
  });
});

describe('buildLayouts', () => {
  it('should return layouts with their fields', async () => {
    fieldGroupFieldLayoutsQuery.mockResolvedValueOnce([
      layout({ id: 'layout-1', name: 'layout_a', label: 'Layout A' }),
    ]);
    fieldGroupFieldsQuery.mockResolvedValueOnce([
      topLevelField({
        id: 'field-1',
        fieldName: 'field_in_layout',
        type: 'text',
        layoutId: 'layout-1',
        sortOrder: 0,
      }),
    ]);
    fieldGroupFieldChoicesQuery.mockResolvedValue([]);

    const result = await buildLayouts('parent-1');

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('layout_a');
    expect(result[0].label).toBe('Layout A');
    expect(result[0].fields).toHaveLength(1);
    expect(result[0].fields[0].fieldName).toBe('field_in_layout');
  });
});
