import { it, expect } from 'vitest';
import { getFieldType, FIELD_REGISTRY } from '@/lib/field-registry';

it('direct keys', () => {
  console.log('button_group direct', FIELD_REGISTRY['button_group']?.type);
  console.log('button_group via getFieldType', getFieldType('button_group')?.type);
  console.log('accordion direct', FIELD_REGISTRY['accordion']?.type);
  console.log('accordion via getFieldType', getFieldType('accordion')?.type);
  expect(true).toBe(true);
});
