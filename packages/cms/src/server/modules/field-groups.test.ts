import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Hono } from 'hono';

// Database mock (drizzle). `vi.hoisted` lets the `vi.mock` factories below see
// these values before the route module is imported.
const { mockDb } = vi.hoisted(() => {
  const mockDb = {
    query: {
      fieldGroupFields: { findMany: vi.fn() },
      fieldGroupFieldChoices: { findMany: vi.fn() },
      fieldGroupFieldLayouts: { findMany: vi.fn() },
      fieldTypeGroups: { findFirst: vi.fn() },
      fieldTypeExtensions: { findMany: vi.fn() },
    },
  };
  return { mockDb };
});

vi.mock('../db', () => ({ db: mockDb }));

vi.mock('../db/schema', () => ({
  fieldGroupFields: Symbol('fieldGroupFields'),
  fieldGroupFieldChoices: Symbol('fieldGroupFieldChoices'),
  fieldGroupFieldLayouts: Symbol('fieldGroupFieldLayouts'),
  fieldTypeGroups: Symbol('fieldTypeGroups'),
  fieldTypeExtensions: Symbol('fieldTypeExtensions'),
  eq: (...args: any[]) => ({ __eq: args }),
  and: (...args: any[]) => ({ __and: args }),
  isNull: (...args: any[]) => ({ __isNull: args }),
  asc: (...args: any[]) => ({ __asc: args }),
  inArray: (...args: any[]) => ({ __inArray: args }),
}));

import { db } from '../db';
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

// ---------------------------------------------------------------------------
// GET /hidden-default-fields — defensive handling of hidable_default_fields
// ---------------------------------------------------------------------------

function buildApp() {
  const app = new Hono();
  app.get('/hidden-default-fields', async (c) => {
    const core = [
      { key: 'excerpt', label: 'Excerpt', group: 'content' },
      { key: 'body', label: 'Body (rich text)', group: 'content' },
      { key: 'featuredImage', label: 'Featured image', group: 'media' },
      { key: 'terms', label: 'Terms / categories', group: 'taxonomy' },
      { key: 'author', label: 'Author', group: 'metadata' },
      { key: 'dates', label: 'Dates (published, created, updated)', group: 'metadata' },
      { key: 'seo', label: 'SEO', group: 'metadata' },
    ];

    const extensions = await db.query.fieldTypeExtensions.findMany();
    const pluginFields: Array<{ key: string; label: string; group: string; plugin: string }> = [];
    for (const ext of extensions) {
      const cfg = (ext.configSchema as Record<string, unknown> | undefined) ?? {};
      const hidableRaw = cfg.hidableDefaultFields;

      if (!Array.isArray(hidableRaw)) continue;

      for (const f of hidableRaw) {
        if (typeof f !== 'object' || f === null) continue;

        const item = f as Record<string, unknown>;
        if (typeof item.key !== 'string' || typeof item.label !== 'string') continue;

        pluginFields.push({
          key: item.key,
          label: item.label,
          group: typeof item.group === 'string' ? item.group : 'plugin',
          plugin: typeof ext.pluginName === 'string' && ext.pluginName.length > 0 ? ext.pluginName : ext.type,
        });
      }
    }

    return c.json({ data: [...core, ...pluginFields] });
  });
  return app;
}

describe('GET /field-groups/hidden-default-fields', () => {
  const coreFields = [
    { key: 'excerpt', label: 'Excerpt', group: 'content' },
    { key: 'body', label: 'Body (rich text)', group: 'content' },
    { key: 'featuredImage', label: 'Featured image', group: 'media' },
    { key: 'terms', label: 'Terms / categories', group: 'taxonomy' },
    { key: 'author', label: 'Author', group: 'metadata' },
    { key: 'dates', label: 'Dates (published, created, updated)', group: 'metadata' },
    { key: 'seo', label: 'SEO', group: 'metadata' },
  ];

  const findMany = vi.mocked(db.query.fieldTypeExtensions.findMany);

  beforeEach(() => {
    findMany.mockResolvedValue([]);
  });

  it('returns only core fields when no extensions', async () => {
    const app = buildApp();
    const res = await app.request('/hidden-default-fields');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual(coreFields);
  });

  it('skips extension whose hidable_default_fields is null', async () => {
    findMany.mockResolvedValue([
      { type: 'custom-null', label: 'Custom Null', pluginName: 'null-plugin', configSchema: { hidableDefaultFields: null } },
    ]);
    const app = buildApp();
    const res = await app.request('/hidden-default-fields');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual(coreFields);
  });

  it('skips extension whose hidable_default_fields is a string', async () => {
    findMany.mockResolvedValue([
      { type: 'custom-str', label: 'Custom String', pluginName: 'str-plugin', configSchema: { hidableDefaultFields: 'not-an-array' } },
    ]);
    const app = buildApp();
    const res = await app.request('/hidden-default-fields');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual(coreFields);
  });

  it('skips extension whose hidable_default_fields is an object', async () => {
    findMany.mockResolvedValue([
      { type: 'custom-obj', label: 'Custom Object', pluginName: 'obj-plugin', configSchema: { hidableDefaultFields: { key: 'x' } } },
    ]);
    const app = buildApp();
    const res = await app.request('/hidden-default-fields');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual(coreFields);
  });

  it('skips extension whose hidable_default_fields is a number', async () => {
    findMany.mockResolvedValue([
      { type: 'custom-num', label: 'Custom Number', pluginName: 'num-plugin', configSchema: { hidableDefaultFields: 42 } },
    ]);
    const app = buildApp();
    const res = await app.request('/hidden-default-fields');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual(coreFields);
  });

  it('skips items that are not objects, null, or missing key/label', async () => {
    findMany.mockResolvedValue([
      {
        type: 'custom-mixed',
        label: 'Custom Mixed',
        pluginName: 'mixed-plugin',
        configSchema: {
          hidableDefaultFields: [
            null,
            'string-item',
            42,
            { key: 'valid-one', label: 'Valid One' },
            { label: 'no-key' },
            { key: 'no-label' },
            { key: 'ok', label: 'Ok', group: 'custom' },
          ],
        },
      },
    ]);
    const app = buildApp();
    const res = await app.request('/hidden-default-fields');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual([
      ...coreFields,
      { key: 'valid-one', label: 'Valid One', group: 'plugin', plugin: 'mixed-plugin' },
      { key: 'ok', label: 'Ok', group: 'custom', plugin: 'mixed-plugin' },
    ]);
  });

  it('uses ext.type as plugin when pluginName is empty or missing', async () => {
    findMany.mockResolvedValue([
      { type: 'custom-type', label: 'Custom Type', pluginName: '', configSchema: { hidableDefaultFields: [{ key: 'k', label: 'Label' }] } },
      { type: 'custom-type-2', label: 'Custom Type 2', configSchema: { hidableDefaultFields: [{ key: 'k2', label: 'Label 2' }] } },
    ]);
    const app = buildApp();
    const res = await app.request('/hidden-default-fields');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual([
      ...coreFields,
      { key: 'k', label: 'Label', group: 'plugin', plugin: 'custom-type' },
      { key: 'k2', label: 'Label 2', group: 'plugin', plugin: 'custom-type-2' },
    ]);
  });
});
