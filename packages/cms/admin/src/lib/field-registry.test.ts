import { describe, expect, it } from 'vitest';
import {
  COMMON_SETTINGS_SECTIONS,
  FIELD_CATEGORIES,
  FIELD_REGISTRY,
  getAllFieldTypes,
  getFieldType,
  getMaxNestingDepth,
} from '@/lib/field-registry';

describe('field registry', () => {
  it('resolves every registered type through getFieldType', () => {
    const definitions = Object.values(FIELD_REGISTRY);
    expect(definitions.length).toBeGreaterThan(0);
    for (const definition of definitions) {
      expect(getFieldType(definition.type)?.type).toBe(definition.type);
    }
    expect(getAllFieldTypes().length).toBe(definitions.length);
  });

  it('contains the core field types used by the builder', () => {
    for (const type of [
      'text',
      'textarea',
      'number',
      'button_group',
      'accordion',
      'group',
      'repeater',
      'flexible_content',
    ]) {
      expect(getFieldType(type), `missing field type ${type}`).toBeDefined();
    }
  });

  it('declares valid categories and common settings sections', () => {
    const categoryIds = new Set(FIELD_CATEGORIES.map((category) => category.id));
    const sectionIds = new Set<string>(COMMON_SETTINGS_SECTIONS);
    for (const definition of getAllFieldTypes()) {
      expect(categoryIds.has(definition.category)).toBe(true);
      for (const section of definition.commonSections) {
        expect(sectionIds.has(section)).toBe(true);
      }
    }
  });

  it('exposes nesting limits only for container types', () => {
    expect(getFieldType('group')?.supportsChildren).toBe(true);
    expect(getFieldType('repeater')?.supportsChildren).toBe(true);
    expect(getFieldType('flexible_content')?.supportsChildren).toBe(true);
    expect(getFieldType('text')?.supportsChildren).toBe(false);
    expect(getMaxNestingDepth('group')).toBeGreaterThan(0);
  });
});
