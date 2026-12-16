import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../db', () => ({
  db: {
    query: {
      fieldGroupFields: { findMany: vi.fn() },
      fieldGroupFieldChoices: { findMany: vi.fn() },
      fieldGroupFieldLayouts: { findMany: vi.fn() },
      fieldTypeGroups: { findFirst: vi.fn() },
    },
  },
}));

vi.mock('../db/schema', () => ({
  fieldGroupFields: Symbol('fieldGroupFields'),
  fieldGroupFieldChoices: Symbol('fieldGroupFieldChoices'),
  fieldGroupFieldLayouts: Symbol('fieldGroupFieldLayouts'),
  fieldTypeGroups: Symbol('fieldTypeGroups'),
  eq: (...args: any[]) => ({ __eq: args }),
  and: (...args: any[]) => ({ __and: args }),
  isNull: (...args: any[]) => ({ __isNull: args }),
  asc: (...args: any[]) => ({ __asc: args }),
  inArray: (...args: any[]) => ({ __inArray: args }),
}));

import { buildFieldTree } from './field-groups';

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
});

describe('buildFieldTree', () => {
  it('should return top-level fields ordered by sort_order', () => {
    const fields = [
      topLevelField({ id: 'field-2', fieldName: 'field_b', sortOrder: 1 }),
      topLevelField({ id: 'field-1', fieldName: 'field_a', sortOrder: 0 }),
    ];
    const layouts: any[] = [];
    const choices: any[] = [];

    const result = buildFieldTree(fields, layouts, choices);

    expect(result).toHaveLength(2);
    expect(result[0].fieldName).toBe('field_a');
    expect(result[1].fieldName).toBe('field_b');
  });

  it('should include choices for select fields', () => {
    const fields = [topLevelField({ id: 'field-1', fieldName: 'color', type: 'select' })];
    const layouts: any[] = [];
    const choices = [
      choice({ id: 'choice-1', label: 'Red', value: 'red', isDefault: true, sortOrder: 0 }),
      choice({ id: 'choice-2', label: 'Blue', value: 'blue', isDefault: false, sortOrder: 1 }),
    ];

    const result = buildFieldTree(fields, layouts, choices);

    expect(result).toHaveLength(1);
    expect(result[0].choices).toHaveLength(2);
    expect(result[0].choices[0].id).toBe('choice-1');
    expect(result[0].choices[0].label).toBe('Red');
    expect(result[0].choices[0].value).toBe('red');
    expect(result[0].choices[0].isDefault).toBe(true);
    expect(result[0].choices[0].sortOrder).toBe(0);
    expect(result[0].choices[1].id).toBe('choice-2');
    expect(result[0].choices[1].label).toBe('Blue');
    expect(result[0].choices[1].value).toBe('blue');
  });

  it('should include subfields for group fields', () => {
    const fields = [
      topLevelField({ id: 'field-1', fieldName: 'address', type: 'group' }),
      topLevelField({
        id: 'field-2',
        fieldName: 'street',
        type: 'text',
        parentFieldId: 'field-1',
        sortOrder: 0,
      }),
    ];
    const layouts: any[] = [];
    const choices: any[] = [];

    const result = buildFieldTree(fields, layouts, choices);

    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('group');
    expect(result[0].subfields).toHaveLength(1);
    expect(result[0].subfields![0].fieldName).toBe('street');
  });

  it('should include layouts for flexible_content fields', () => {
    const fields = [
      topLevelField({ id: 'field-1', fieldName: 'hero', type: 'flexible_content' }),
      topLevelField({
        id: 'field-2',
        fieldName: 'title',
        type: 'text',
        parentFieldId: 'field-1',
        layoutId: 'layout-1',
        sortOrder: 0,
      }),
    ];
    const layouts = [layout({ id: 'layout-1', name: 'hero_text', label: 'Hero Text' })];
    const choices: any[] = [];

    const result = buildFieldTree(fields, layouts, choices);

    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('flexible_content');
    expect(result[0].layouts).toHaveLength(1);
    expect(result[0].layouts![0].name).toBe('hero_text');
    expect(result[0].layouts![0].fields).toHaveLength(1);
    expect(result[0].layouts![0].fields[0].fieldName).toBe('title');
  });

  it('should return empty array when no fields', () => {
    const result = buildFieldTree([], [], []);
    expect(result).toEqual([]);
  });
});
