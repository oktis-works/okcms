/**
 * Tipos de dados do Field Group Editor.
 * Mantém a estrutura normalizada alinhada ao backend (field_group_fields,
 * field_group_field_layouts, field_group_field_choices).
 */

import type { FieldDefinition } from '@/lib/field-registry';

export interface FieldChoice {
  id: string;
  label: string;
  value: string;
  isDefault: boolean;
  sortOrder: number;
}

export interface FieldLayout {
  id: string;
  name: string;
  label: string;
  display: string;
  min?: number | null;
  max?: number | null;
  sortOrder: number;
  fields: FieldNode[];
}

export interface FieldNode {
  id: string;
  fieldGroupId: string;
  parentFieldId: string | null;
  layoutId: string | null;
  name: string;
  fieldName: string;
  type: string;
  category?: string | null;
  config: Record<string, unknown>;
  validation: Record<string, unknown>;
  conditionalLogic: Array<{ field: string; operator: string; value: unknown }>;
  sortOrder: number;
  isRequired: boolean;
  instructions?: string | null;
  placeholder?: string | null;
  wrapperWidth?: string | null;
  wrapperClass?: string | null;
  fieldVisibility: string;
  createdAt: string;
  updatedAt: string;
  // Runtime children (não persistidos diretamente, montados pelo backend)
  subfields: FieldNode[];
  layouts: FieldLayout[];
  choices: FieldChoice[];
}

export interface ReorderScope {
  fieldGroupId: string;
  parentFieldId?: string | null;
  layoutId?: string | null;
}

export interface FieldGroupEditorData {
  id: string;
  name: string;
  slug: string;
  key: string;
  position: 'normal' | 'side' | 'after_title';
  style: 'standard' | 'seamless' | 'grouped';
  active: boolean;
  description?: string;
  locationRules: Array<Array<{ param: string; operator: string; value: string }>>;
  fields: FieldNode[];
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface FieldEditorForm {
  id?: string;
  name: string;
  fieldName: string;
  type: string;
  category?: string | null;
  config: Record<string, unknown>;
  validation: Record<string, unknown>;
  conditionalLogic: Array<{ field: string; operator: string; value: unknown }>;
  sortOrder: number;
  isRequired: boolean;
  instructions?: string | null;
  placeholder?: string | null;
  wrapperWidth?: string | null;
  wrapperClass?: string | null;
  fieldVisibility: string;
  choices: FieldChoice[];
  subfields: FieldNode[];
  layouts: FieldLayout[];
}

export const emptyFieldEditorForm: FieldEditorForm = {
  name: '',
  fieldName: '',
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
  choices: [],
  subfields: [],
  layouts: [],
};

export function reorderList<T extends { id: string }>(
  list: T[],
  orderedIds: string[],
): T[] {
  const map = new Map(list.map((x) => [x.id, x]));
  return orderedIds.map((id) => map.get(id)!).filter(Boolean);
}
