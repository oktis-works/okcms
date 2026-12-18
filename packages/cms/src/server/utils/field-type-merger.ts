/**
 * Field Type Merger - clean cut: consumes only the normalized tables
 * (field_group_fields, field_group_field_layouts, field_group_field_choices).
 *
 * No longer reads the legacy JSONB `config.subFields`, `config.layouts` or
 * `config.options.choices` from field_type_groups.
 */

import { db } from '../db';
import {
  content,
  media,
  taxonomyTerms,
  contentTerms,
  taxonomies,
  contentTypes,
} from '../db/schema';
import { eq, inArray, asc, count as sqlCount } from 'drizzle-orm';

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

  // Container fields (group, repeater, flexible_content)
  if (fieldType === 'group') {
    const groupValue = (value as Record<string, unknown>) || {};
    const result: Record<string, unknown> = {};

    for (const subField of field.subfields) {
      result[subField.fieldName] = resolveFieldValue(subField, groupValue[subField.fieldName]);
    }

    return result;
  }

  if (fieldType === 'repeater') {
    const repeaterValue = Array.isArray(value) ? value : [];
    const minRows = Number(config.minimumRows ?? config.minRows ?? 0) || 0;
    const maxRows = Number(config.maximumRows ?? config.maxRows ?? 100) || 100;

    const rows = repeaterValue.map((item) => {
      const rowValue = (item as Record<string, unknown>) || {};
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
    const flexValue = Array.isArray(value)
      ? (value as Array<{ layout: string; [key: string]: unknown }>)
      : [];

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

  // Text-like fields
  if (['text', 'textarea', 'email', 'url', 'password', 'wysiwyg', 'rich_text', 'code'].includes(fieldType)) {
    if (value === undefined || value === null || value === '') {
      return getFieldDefaultValue(field);
    }
    return value;
  }

  // Media fields
  if (fieldType === 'image' || fieldType === 'gallery' || fieldType === 'file') {
    return value;
  }

  // Relationship fields
  if (fieldType === 'relationship' || fieldType === 'post_object' || fieldType === 'page_link') {
    return value;
  }

  // Taxonomy fields
  if (fieldType === 'taxonomy_term' || fieldType === 'taxonomy') {
    return value;
  }

  // Choice fields
  if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'button_group'].includes(fieldType)) {
    const choices = field.choices || [];
    const choicesMap: Record<string, string> = {};
    for (const ch of choices) {
      choicesMap[ch.value] = ch.label;
    }
    const multiple =
      fieldType === 'multiselect' || fieldType === 'checkbox_group' || fieldType === 'checkbox';

    if (multiple && Array.isArray(value)) {
      return value.map((v) => ({ value: v, label: choicesMap[v as string] || v }));
    }

    if (!multiple && value !== undefined && value !== null && value !== '') {
      return { value, label: choicesMap[value as string] || value };
    }

    if (fieldType === 'select' || fieldType === 'radio' || fieldType === 'button_group') {
      const defaultChoice = choices.find((ch) => ch.isDefault);
      if (defaultChoice && (value === undefined || value === null || value === '')) {
        return { value: defaultChoice.value, label: defaultChoice.label };
      }
    }

    return value;
  }

  // Boolean fields
  if (fieldType === 'true_false' || fieldType === 'boolean') {
    return Boolean(value);
  }

  // Number / range
  if (fieldType === 'number' || fieldType === 'range') {
    if (value === undefined || value === null || value === '') {
      return getFieldDefaultValue(field);
    }
    return value;
  }

  // Date / time fields
  if (fieldType === 'date_picker' || fieldType === 'date_time_picker' || fieldType === 'time_picker') {
    if (value === undefined || value === null || value === '') {
      return getFieldDefaultValue(field);
    }
    // Validate it parses as a date/time; keep the stored string if valid.
    const parsed = new Date(String(value));
    if (isNaN(parsed.getTime())) {
      return getFieldDefaultValue(field);
    }
    return value;
  }

  // Color picker field
  if (fieldType === 'color_picker') {
    if (value === undefined || value === null || value === '') {
      return getFieldDefaultValue(field);
    }
    const str = String(value);
    // Accept hex (#rgb, #rgba, #rrggbb, #rrggbbaa) or named css colors.
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(str)) {
      return str;
    }
    return getFieldDefaultValue(field);
  }

  // Default: return value as-is (plugin types keep their stored value)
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
    case 'range':
      return 0;
    case 'select':
    case 'radio':
    case 'button_group':
      return '';
    case 'multiselect':
    case 'checkbox':
    case 'checkbox_group':
      return [];
    case 'true_false':
    case 'boolean':
      return false;
    case 'date_picker':
    case 'date_time_picker':
    case 'time_picker':
      return null;
    case 'color_picker':
      return '#000000';
    case 'rich_text':
    case 'wysiwyg':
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

  if (field.isRequired && (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0))) {
    errors.push(`${field.name} is required`);
  }

  if (value !== undefined && value !== null && value !== '') {
    if (fieldType === 'number' || fieldType === 'range') {
      const num = Number(value);
      if (isNaN(num)) {
        errors.push(`${field.name} must be a number`);
      } else {
        if (validation.min !== undefined && num < Number(validation.min)) {
          errors.push(`${field.name} must be at least ${validation.min}`);
        }
        if (validation.max !== undefined && num > Number(validation.max)) {
          errors.push(`${field.name} must be at most ${validation.max}`);
        }
      }
    }

    if (['text', 'textarea', 'email', 'url', 'password'].includes(fieldType)) {
      const str = String(value);
      if (validation.minLength !== undefined && str.length < Number(validation.minLength)) {
        errors.push(`${field.name} must be at least ${validation.minLength} characters`);
      }
      if (validation.maxLength !== undefined && str.length > Number(validation.maxLength)) {
        errors.push(`${field.name} must be at most ${validation.maxLength} characters`);
      }
      if (validation.pattern) {
        const regex = new RegExp(validation.pattern as string);
        if (!regex.test(str)) {
          errors.push(`${field.name} format is invalid`);
        }
      }
    }

    if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'button_group'].includes(fieldType)) {
      const choicesMap: Record<string, string> = {};
      for (const ch of field.choices) {
        choicesMap[ch.value] = ch.label;
      }

      if (Array.isArray(value)) {
        for (const v of value) {
          if (!choicesMap[v as string]) {
            errors.push(`${field.name} contains invalid choice: ${v}`);
          }
        }
      } else if (!choicesMap[value as string]) {
        errors.push(`${field.name} is not a valid choice`);
      }
    }

    if (fieldType === 'email' && typeof value === 'string') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        errors.push(`${field.name} must be a valid email`);
      }
    }

    if (fieldType === 'url' && typeof value === 'string') {
      try {
        new URL(value);
      } catch {
        errors.push(`${field.name} must be a valid URL`);
      }
    }

    if (['repeater', 'flexible_content'].includes(fieldType) && Array.isArray(value)) {
      if (validation.minItems !== undefined && value.length < Number(validation.minItems)) {
        errors.push(`${field.name} must have at least ${validation.minItems} items`);
      }
      if (validation.maxItems !== undefined && value.length > Number(validation.maxItems)) {
        errors.push(`${field.name} must have at most ${validation.maxItems} items`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

// ---------------------------------------------------------------------------
// Async resolution for field types that need server-side lookups
// (image, gallery, relationship, post_object, taxonomy, link).
// ---------------------------------------------------------------------------

export const MAX_RESOLVE_DEPTH = 5;

interface ContentCard {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  contentType: string;
  featuredImage: { id: string; url: string } | null;
  publishedAt: Date | null;
  author: { name: string | null } | null;
  terms: Array<{ id: string; name: string; slug: string; taxonomy: string }>;
  fields: Record<string, unknown>;
}

interface ResolveCtx {
  locale: string;
  depth: number;
  resolvedContentIds: Set<string>;
}

async function resolveMediaValue(value: unknown, config: Record<string, unknown>): Promise<unknown> {
  const returnFormat = (config.returnFormat ?? 'object') as string;
  if (typeof value !== 'string' || value === '') return null;

  // Raw URL: pass through
  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')) {
    return returnFormat === 'url' ? value : { id: '', url: value, altText: '' };
  }

  // Media ID lookup
  try {
    const [row] = await db
      .select({ id: media.id, url: media.url, altText: media.altText })
      .from(media)
      .where(eq(media.id, value))
      .limit(1);
    if (!row) return null;
    if (returnFormat === 'url') return row.url;
    return { id: row.id, url: row.url, altText: row.altText ?? '' };
  } catch {
    return null;
  }
}

async function resolveGalleryValue(value: unknown, config: Record<string, unknown>): Promise<unknown> {
  const returnFormat = (config.returnFormat ?? 'object') as string;
  const items = Array.isArray(value) ? value : [];
  const resolved: unknown[] = [];
  for (const item of items) {
    const r = await resolveMediaValue(item, config);
    if (r !== null) resolved.push(r);
  }
  return resolved;
}

async function resolveContentCard(contentId: string, locale: string, ctx: ResolveCtx): Promise<ContentCard | null> {
  if (ctx.resolvedContentIds.has(contentId)) return null;
  ctx.resolvedContentIds.add(contentId);

  try {
    const [row] = await db
      .select({
        id: content.id,
        title: content.title,
        slug: content.slug,
        excerpt: content.excerpt,
        contentTypeId: content.contentTypeId,
        featuredImageId: content.featuredImageId,
        publishedAt: content.publishedAt,
      })
      .from(content)
      .where(eq(content.id, contentId))
      .limit(1);

    if (!row) return null;

    let featuredImage: { id: string; url: string } | null = null;
    if (row.featuredImageId) {
      const [img] = await db
        .select({ id: media.id, url: media.url })
        .from(media)
        .where(eq(media.id, row.featuredImageId))
        .limit(1);
      if (img) featuredImage = { id: img.id, url: img.url };
    }

    const [ct] = await db
      .select({ slug: contentTypes.slug })
      .from(contentTypes)
      .where(eq(contentTypes.id, row.contentTypeId))
      .limit(1);
    const contentType = ct?.slug ?? 'content';

    const termRows = await db
      .select({
        termId: taxonomyTerms.id,
        name: taxonomyTerms.name,
        slug: taxonomyTerms.slug,
        taxonomySlug: taxonomies.slug,
      })
      .from(contentTerms)
      .innerJoin(taxonomyTerms, eq(contentTerms.taxonomyTermId, taxonomyTerms.id))
      .innerJoin(taxonomies, eq(taxonomyTerms.taxonomyId, taxonomies.id))
      .where(eq(contentTerms.contentId, contentId));

    const terms = termRows.map((t) => ({
      id: t.termId,
      name: t.name,
      slug: t.slug,
      taxonomy: t.taxonomySlug,
    }));

    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      excerpt: row.excerpt,
      contentType,
      featuredImage,
      publishedAt: row.publishedAt,
      author: { name: null },
      terms,
      fields: {},
    };
  } catch {
    return null;
  }
}

async function resolveRelationshipValue(
  value: unknown,
  config: Record<string, unknown>,
  locale: string,
  ctx: ResolveCtx,
): Promise<unknown> {
  const multiple = config.multiple === true || config.allowMultiple === true;
  const ids = multiple
    ? (Array.isArray(value) ? value : [])
    : (typeof value === 'string' ? [value] : []);

  const cards: ContentCard[] = [];
  for (const id of ids) {
    if (typeof id !== 'string') continue;
    if (ctx.depth >= MAX_RESOLVE_DEPTH) continue;
    const card = await resolveContentCard(id, locale, { ...ctx, depth: ctx.depth + 1 });
    if (card) cards.push(card);
  }

  if (!multiple) return cards[0] ?? null;
  return cards;
}

async function resolveTaxonomyValue(value: unknown, config: Record<string, unknown>): Promise<unknown> {
  const multiple = config.multiple === true || config.allowMultiple === true;
  const ids = multiple
    ? (Array.isArray(value) ? value : [])
    : (typeof value === 'string' ? [value] : []);

  const terms: Array<{
    id: string;
    name: string;
    slug: string;
    taxonomy: string;
    description: string | null;
    postCount: number;
  }> = [];

  for (const id of ids) {
    if (typeof id !== 'string') continue;
    try {
      const [row] = await db
        .select({
          id: taxonomyTerms.id,
          name: taxonomyTerms.name,
          slug: taxonomyTerms.slug,
          description: taxonomyTerms.description,
          taxonomySlug: taxonomies.slug,
        })
        .from(taxonomyTerms)
        .innerJoin(taxonomies, eq(taxonomyTerms.taxonomyId, taxonomies.id))
        .where(eq(taxonomyTerms.id, id))
        .limit(1);
      if (!row) continue;

      const [{ cnt }] = await db
        .select({ cnt: sqlCount(contentTerms.id) })
        .from(contentTerms)
        .where(eq(contentTerms.taxonomyTermId, row.id));

      terms.push({
        id: row.id,
        name: row.name,
        slug: row.slug,
        taxonomy: row.taxonomySlug,
        description: row.description,
        postCount: Number(cnt) || 0,
      });
    } catch {
      // ignore invalid term ids
    }
  }

  if (!multiple) return terms[0] ?? null;
  return terms;
}

async function resolveLinkValue(value: unknown, config: Record<string, unknown>): Promise<unknown> {
  const returnFormat = (config.returnFormat ?? 'object') as string;
  if (typeof value === 'string') {
    if (value === '') return null;
    if (returnFormat === 'url') return value;
    return { url: value, title: '', target: '_self' };
  }
  if (value && typeof value === 'object' && 'url' in value) {
    const link = value as { url?: string; title?: string; target?: string };
    if (returnFormat === 'url') return link.url ?? '';
    return { url: link.url ?? '', title: link.title ?? '', target: link.target ?? '_self' };
  }
  return null;
}

export async function resolveFieldValueAsync(
  field: ResolvedFieldNode,
  value: unknown,
  ctx: ResolveCtx,
): Promise<unknown> {
  const config = field.config as Record<string, unknown> || {};
  const fieldType = field.type;

  // Containers - recurse (async)
  if (fieldType === 'group') {
    const groupValue = (value as Record<string, unknown>) || {};
    const result: Record<string, unknown> = {};
    for (const subField of field.subfields) {
      result[subField.fieldName] = await resolveFieldValueAsync(subField, groupValue[subField.fieldName], ctx);
    }
    return result;
  }

  if (fieldType === 'repeater') {
    const repeaterValue = Array.isArray(value) ? value : [];
    const rows: unknown[] = [];
    for (const item of repeaterValue) {
      const rowValue = (item as Record<string, unknown>) || {};
      const result: Record<string, unknown> = {};
      for (const subField of field.subfields) {
        result[subField.fieldName] = await resolveFieldValueAsync(subField, rowValue[subField.fieldName], ctx);
      }
      rows.push(result);
    }
    return rows;
  }

  if (fieldType === 'flexible_content') {
    const flexValue = Array.isArray(value) ? value : [];
    return Promise.all(
      flexValue.map(async (item) => {
        const layoutName = (item as { layout?: string }).layout;
        const layout = field.layouts.find((l) => l.name === layoutName);
        const layoutFields = layout ? layout.fields : [];
        const result: Record<string, unknown> = { layout: layoutName };
        for (const layoutField of layoutFields) {
          result[layoutField.fieldName] = await resolveFieldValueAsync(
            layoutField,
            (item as Record<string, unknown>)[layoutField.fieldName],
            ctx,
          );
        }
        return result;
      }),
    );
  }

  // Media
  if (fieldType === 'image') return resolveMediaValue(value, config);
  if (fieldType === 'gallery') return resolveGalleryValue(value, config);

  // Relationships
  if (fieldType === 'relationship' || fieldType === 'post_object') {
    return resolveRelationshipValue(value, config, ctx.locale, ctx);
  }

  // Taxonomy
  if (fieldType === 'taxonomy_term' || fieldType === 'taxonomy') {
    return resolveTaxonomyValue(value, config);
  }

  // Link
  if (fieldType === 'link') return resolveLinkValue(value, config);

  // Text-like and scalar: keep existing sync behavior
  if (
    ['text', 'textarea', 'email', 'url', 'password', 'wysiwyg', 'rich_text', 'code'].includes(fieldType)
  ) {
    if (value === undefined || value === null || value === '') {
      return getFieldDefaultValue(field);
    }
    return value;
  }

  if (fieldType === 'true_false' || fieldType === 'boolean') return Boolean(value);
  if (fieldType === 'number' || fieldType === 'range') {
    if (value === undefined || value === null || value === '') return getFieldDefaultValue(field);
    return value;
  }

  // Choice fields: keep sync behavior
  if (
    ['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'button_group'].includes(fieldType)
  ) {
    const choices = field.choices || [];
    const choicesMap: Record<string, string> = {};
    for (const ch of choices) choicesMap[ch.value] = ch.label;
    const multiple =
      fieldType === 'multiselect' || fieldType === 'checkbox_group' || fieldType === 'checkbox';
    if (multiple && Array.isArray(value)) {
      return value.map((v) => ({ value: v, label: choicesMap[v as string] || v }));
    }
    if (!multiple && value !== undefined && value !== null && value !== '') {
      return { value, label: choicesMap[value as string] || value };
    }
    return value;
  }

  return value;
}

export async function mergeFieldTypeGroupsWithValuesAsync(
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
  meta: Record<string, unknown>,
  ctx: { locale: string },
): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {};
  const resolveCtx: ResolveCtx = { locale: ctx.locale, depth: 0, resolvedContentIds: new Set() };

  for (const group of groups) {
    const groupKey = group.key;
    const groupMeta = (meta[groupKey] as Record<string, unknown>) || {};
    const resolvedFields: Record<string, unknown> = {};

    for (const field of group.fields) {
      const fieldValue = groupMeta[field.fieldName];
      resolvedFields[field.fieldName] = await resolveFieldValueAsync(field, fieldValue, resolveCtx);
    }

    result[groupKey] = resolvedFields;
  }

  return result;
}
