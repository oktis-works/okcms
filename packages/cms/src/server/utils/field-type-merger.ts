/**
 * Field Type Merger - Corte limpo: consome apenas as tabelas normalizadas
 * (field_group_fields, field_group_field_layouts, field_group_field_choices).
 *
 * Não lê mais o JSONB legado `config.subFields`, `config.layouts`,
 * `config.options.choices` de field_type_groups.
 */

export interface ResolvedFieldChoice {
  id: string;
  label: string;
  value: string;
  isDefault: boolean;
  sortOrder: number;
}

export interface ResolvedFieldLayout {
  id: string;
  name: string;
  label: string;
  display: string;
  min: number | null;
  max: number | null;
  sortOrder: number;
  fields: ResolvedFieldNode[];
}

export interface ResolvedFieldNode {
  id: string;
  fieldGroupId: string;
  parentFieldId: string | null;
  layoutId: string | null;
  name: string;
  fieldName: string;
  type: string;
  category: string | null;
  config: Record<string, unknown>;
  validation: Record<string, unknown>;
  conditionalLogic: Array<{ field: string; operator: string; value: unknown }>;
  sortOrder: number;
  isRequired: boolean;
  instructions: string | null;
  placeholder: string | null;
  wrapperWidth: string | null;
  wrapperClass: string | null;
  fieldVisibility: string;
  choices: ResolvedFieldChoice[];
  subfields: ResolvedFieldNode[];
  layouts: ResolvedFieldLayout[];
}

export interface ResolvedField {
  key: string;
  label: string;
  type: string;
  instructions?: string;
  required: boolean;
  config: Record<string, unknown>;
  validation: Record<string, unknown>;
  conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
  wrapper?: { width?: number };
  wrapperClass?: string;
  fieldClass?: string;
  value?: unknown;
  subFields?: ResolvedField[];
  choices?: Array<{ label: string; value: string }>;
}

export function mergeFieldTypeGroupsWithValues(
  groups: Array<{
    id: string;
    name: string;
    slug: string;
    key: string;
    position: string;
    style: string;
    active: boolean;
    locationRules: unknown;
    meta: unknown;
    fields: ResolvedFieldNode[];
  }>,
  meta: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const group of groups) {
    const groupKey = group.key;
    const groupMeta = (meta[groupKey] as Record<string, unknown>) || {};

    const resolvedFields: Record<string, unknown> = {};

    for (const field of group.fields) {
      const fieldValue = groupMeta[field.fieldName];
      const resolved = resolveFieldValue(field, fieldValue);
      resolvedFields[field.fieldName] = resolved;
    }

    result[groupKey] = resolvedFields;
  }

  return result;
}

function resolveFieldValue(field: ResolvedFieldNode, value: unknown): unknown {
  const config = field.config as Record<string, unknown> || {};
  const fieldType = field.type;

  // Handle container fields (group, repeater, flexible_content)
  // Usa as estruturas resolvidas pelo SSR (subfields, layouts), não config.* do JSONB.
  if (fieldType === 'group') {
    const groupValue = value as Record<string, unknown> || {};
    const result: Record<string, unknown> = {};

    for (const subField of field.subfields) {
      result[subField.fieldName] = resolveFieldValue(subField, groupValue[subField.fieldName]);
    }

    return result;
  }

  if (fieldType === 'repeater') {
    const repeaterValue = value as unknown[] || [];
    const minRows = (config.minRows as number) || 0;
    const maxRows = (config.maxRows as number) || 100;

    const rows = repeaterValue.map((item) => {
      const rowValue = item as Record<string, unknown> || {};
      const result: Record<string, unknown> = {};
      for (const subField of field.subfields) {
        result[subField.fieldName] = resolveFieldValue(subField, rowValue[subField.fieldName]);
      }
      return result;
    }).slice(0, maxRows);

    while (rows.length < Math.min(minRows, maxRows)) {
      rows.push(
        Object.fromEntries(
          field.subfields.map((subField) => [subField.fieldName, resolveFieldValue(subField, undefined)])
        )
      );
    }

    return rows;
  }

  if (fieldType === 'flexible_content') {
    const flexValue = value as Array<{ layout: string; [key: string]: unknown }> || [];

    return flexValue.map((item) => {
      const layoutName = item.layout;
      const layout = field.layouts.find((l) => l.name === layoutName);
      const layoutFields = layout ? layout.fields : [];
      const result: Record<string, unknown> = { layout: layoutName };

      for (const layoutField of layoutFields) {
        result[layoutField.fieldName] = resolveFieldValue(layoutField, item[layoutField.fieldName]);
      }

      return result;
    });
  }

  // Handle text/textarea/email/url/password fields - return default if empty
  if (['text', 'textarea', 'email', 'url', 'password'].includes(fieldType)) {
    if (value === undefined || value === null || value === '') {
      return getFieldDefaultValue(field);
    }
    return value;
  }

  // Handle media fields
  if (fieldType === 'image' || fieldType === 'gallery' || fieldType === 'file') {
    return value;
  }

  // Handle relationship fields
  if (fieldType === 'relationship' || fieldType === 'post_object' || fieldType === 'page_link') {
    return value;
  }

  // Handle taxonomy fields
  if (fieldType === 'taxonomy_term') {
    return value;
  }

  // Handle select/multiselect/radio/checkbox
  // Usa as choices resolvidas pelo SSR (array), não config.options.choices do JSONB.
  if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'true_false'].includes(fieldType)) {
    const choices = field.choices || [];
    const choicesMap: Record<string, string> = {};
    for (const ch of choices) {
      choicesMap[ch.value] = ch.label;
    }
    const multiple = fieldType === 'multiselect' || fieldType === 'checkbox_group';

    if (multiple && Array.isArray(value)) {
      return value.map((v) => ({ value: v, label: choicesMap[v as string] || v }));
    }

    if (!multiple && value !== undefined && value !== null && value !== '') {
      return { value, label: choicesMap[value as string] || value };
    }

    return value;
  }

  // Handle date/time fields
  if (['date_picker', 'date_time_picker', 'time_picker'].includes(fieldType)) {
    return value;
  }

  // Handle color picker
  if (fieldType === 'color_picker') {
    return value;
  }

  // Handle rich text
  if (fieldType === 'rich_text') {
    return value;
  }

  // Handle code editor
  if (fieldType === 'code') {
    return value;
  }

  // Handle link field
  if (fieldType === 'link') {
    return value;
  }

  // Default: return value as-is
  return value;
}

export function getFieldDefaultValue(field: ResolvedFieldNode): unknown {
  const config = field.config as Record<string, unknown> || {};

  if (config.defaultValue !== undefined) {
    return config.defaultValue;
  }

  const fieldType = field.type;

  switch (fieldType) {
    case 'text':
    case 'textarea':
    case 'email':
    case 'url':
    case 'password':
      return '';
    case 'number':
      return 0;
    case 'select':
    case 'radio':
      return '';
    case 'multiselect':
    case 'checkbox_group':
      return [];
    case 'checkbox':
    case 'true_false':
      return false;
    case 'date_picker':
    case 'date_time_picker':
    case 'time_picker':
      return null;
    case 'color_picker':
      return '#000000';
    case 'rich_text':
      return '';
    case 'code':
      return '';
    case 'group':
      return {};
    case 'repeater':
      return [];
    case 'flexible_content':
      return [];
    default:
      return null;
  }
}

export function validateFieldValue(field: ResolvedFieldNode, value: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const validation = field.validation as Record<string, unknown> || {};
  const fieldType = field.type;

  // Required validation
  if (field.isRequired && (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0))) {
    errors.push(`${field.label} is required`);
  }

  // Type-specific validation
  if (value !== undefined && value !== null && value !== '') {
    if (fieldType === 'number') {
      const num = Number(value);
      if (isNaN(num)) {
        errors.push(`${field.name} must be a number`);
      } else {
        if (validation.min !== undefined && num < Number(validation.min)) {
          errors.push(`${field.label} must be at least ${validation.min}`);
        }
        if (validation.max !== undefined && num > Number(validation.max)) {
          errors.push(`${field.label} must be at most ${validation.max}`);
        }
      }
    }

    if (['text', 'textarea', 'email', 'url', 'password'].includes(fieldType)) {
      const str = String(value);
      if (validation.minLength !== undefined && str.length < Number(validation.minLength)) {
        errors.push(`${field.label} must be at least ${validation.minLength} characters`);
      }
      if (validation.maxLength !== undefined && str.length > Number(validation.maxLength)) {
        errors.push(`${field.label} must be at most ${validation.maxLength} characters`);
      }
      if (validation.pattern) {
        const regex = new RegExp(validation.pattern as string);
        if (!regex.test(str)) {
          errors.push(`${field.label} format is invalid`);
        }
      }
    }

    if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group'].includes(fieldType)) {
      const choicesMap: Record<string, string> = {};
      for (const ch of field.choices) {
        choicesMap[ch.value] = ch.label;
      }

      if (Array.isArray(value)) {
        for (const v of value) {
          if (!choicesMap[v as string]) {
            errors.push(`${field.label} contains invalid choice: ${v}`);
          }
        }
      } else if (!choicesMap[value as string]) {
        errors.push(`${field.label} is not a valid choice`);
      }
    }

    if (fieldType === 'email' && typeof value === 'string') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        errors.push(`${field.label} must be a valid email`);
      }
    }

    if (fieldType === 'url' && typeof value === 'string') {
      try {
        new URL(value);
      } catch {
        errors.push(`${field.label} must be a valid URL`);
      }
    }

    if (['repeater', 'flexible_content'].includes(fieldType) && Array.isArray(value)) {
      if (validation.minItems !== undefined && value.length < Number(validation.minItems)) {
        errors.push(`${field.label} must have at least ${validation.minItems} items`);
      }
      if (validation.maxItems !== undefined && value.length > Number(validation.maxItems)) {
        errors.push(`${field.label} must have at most ${validation.maxItems} items`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
