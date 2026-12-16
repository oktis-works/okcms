import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import {
  fieldTypeGroups,
  fieldTypeExtensions,
  taxonomies,
  taxonomyTerms,
  content,
  contentTerms,
  blocks,
  fieldGroupFields,
  fieldGroupFieldLayouts,
  fieldGroupFieldChoices,
} from '../db/schema';
import { eq, ne, asc, count, like, or, and, inArray, sql, isNull } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';

const fieldGroupQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  active: z.boolean().optional(),
});

const fieldGroupCreateSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(100),
  key: z.string().min(1).max(100).regex(/^[a-z_][a-z0-9_]*$/),
  position: z.enum(['normal', 'side', 'after_title']).default('normal'),
  style: z.enum(['standard', 'seamless', 'grouped']).default('standard'),
  active: z.boolean().default(true),
  locationRules: z.array(z.array(z.object({
    param: z.enum(['content_type', 'content_slug', 'taxonomy', 'term', 'user_role', 'template', 'post_status', 'block']),
    operator: z.enum(['eq', 'neq']),
    value: z.string(),
  }))).default([]),
  fields: z.array(z.object({
    fieldKey: z.string(),
    fieldName: z.string(),
    fieldType: z.string(),
    label: z.string(),
    instructions: z.string().optional(),
    required: z.boolean().default(false),
    config: z.record(z.string(), z.unknown()).default({}),
    validation: z.record(z.string(), z.unknown()).default({}),
    conditionalLogic: z.array(z.object({
      field: z.string(),
      operator: z.string(),
      value: z.unknown(),
    })).optional(),
    sortOrder: z.number().default(0),
  })).default([]),
  meta: z.record(z.string(), z.unknown()).default({}),
});

const fieldGroupUpdateSchema = fieldGroupCreateSchema.partial();

const fieldTypeCreateSchema = z.object({
  type: z.string().min(1).max(100).regex(/^[a-z-]+(:[a-z-]+)?$/),
  label: z.string().min(1).max(100),
  category: z.string().min(1).max(50),
  icon: z.string().optional(),
  adminComponentPath: z.string().optional(),
  adminRendererPath: z.string().optional(),
  configSchema: z.record(z.string(), z.unknown()).default({}),
  supportsConditions: z.boolean().default(false),
  isPluginType: z.boolean().default(false),
  pluginName: z.string().optional(),
});

export const fieldGroupsRoutes = new Hono()

  // GET /api/v1/field-groups - List field groups
  .get('/', requirePermission('field-types:read'), zValidator('query', fieldGroupQuerySchema), async (c) => {
    const { page, limit, search, active } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (search) {
      conditions.push(or(
        like(fieldTypeGroups.name, `%${search}%`),
        like(fieldTypeGroups.slug, `%${search}%`),
        like(fieldTypeGroups.key, `%${search}%`)
      ));
    }

    if (active !== undefined) {
      conditions.push(eq(fieldTypeGroups.active, active));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalResult] = await Promise.all([
      db.select().from(fieldTypeGroups)
        .where(whereClause)
        .orderBy(asc(fieldTypeGroups.name))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(fieldTypeGroups).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/field-groups/:id - Get field group with resolved field tree
  .get('/:id', requirePermission('field-types:read'), async (c) => {
    const id = c.req.param('id');

    const group = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });

    if (!group) {
      return c.json({ error: 'Field group not found' }, 404);
    }

    const fieldTree = await buildFieldTree(id);

    return c.json({ data: { ...group, fields: fieldTree } });
  })

  // GET /api/v1/field-groups/:id/fields - Get field tree for a group
  .get('/:id/fields', requirePermission('field-types:read'), async (c) => {
    const id = c.req.param('id');

    const group = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });

    if (!group) {
      return c.json({ error: 'Field group not found' }, 404);
    }

    const fieldTree = await buildFieldTree(id);

    return c.json({ data: fieldTree });
  })

  // POST /api/v1/field-groups/:id/fields - Replace all fields of a group
  .post('/:id/fields', requirePermission('field-types:write'), zValidator('json', z.array(z.object({
    fieldKey: z.string(),
    fieldName: z.string(),
    fieldType: z.string(),
    label: z.string(),
    instructions: z.string().optional(),
    required: z.boolean().default(false),
    config: z.record(z.string(), z.unknown()).default({}),
    validation: z.record(z.string(), z.unknown()).default({}),
    conditionalLogic: z.array(z.object({
      field: z.string(),
      operator: z.string(),
      value: z.unknown(),
    })).optional(),
    sortOrder: z.number().default(0),
    fieldVisibility: z.string().default('visible'),
    choices: z.array(z.object({
      label: z.string(),
      value: z.string(),
      isDefault: z.boolean().default(false),
      sortOrder: z.number().default(0),
    })).optional(),
    subfields: z.array(z.lazy(() => z.any())).optional(),
    layouts: z.array(z.lazy(() => z.any())).optional(),
  }))), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const group = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });

    if (!group) {
      return c.json({ error: 'Field group not found' }, 404);
    }

    const fields = c.req.valid('json');

    await saveFieldGroupFields(id, fields);

    logger.info('field_group.fields_updated', 'Field group fields replaced', { groupId: id, fieldCount: fields.length, requestId });

    return c.json({ data: { success: true } });
  })

  // POST /api/v1/field-groups - Create field group
  .post('/', requirePermission('field-types:write'), zValidator('json', fieldGroupCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.fieldTypeGroups.findFirst({
      where: or(eq(fieldTypeGroups.slug, data.slug), eq(fieldTypeGroups.key, data.key)),
    });

    if (existing) {
      return c.json({ error: 'Field group with this slug or key already exists' }, 409);
    }

    // Validate field types exist
    const fieldTypes = data.fields.map(f => f.fieldType);
    const validTypes = await db.query.fieldTypeExtensions.findMany({
      where: and(inArray(fieldTypeExtensions.type, fieldTypes), ne(fieldTypeExtensions.category, 'block')),
    });

    const validTypeSet = new Set(validTypes.map(t => t.type));
    const invalidTypes = fieldTypes.filter(t => !validTypeSet.has(t));
    if (invalidTypes.length > 0) {
      return c.json({ error: `Invalid field types: ${invalidTypes.join(', ')}` }, 400);
    }

    // `fields` is stored in normalized tables, not in field_type_groups.
    const { fields, ...groupData } = data;
    const [newGroup] = await db.insert(fieldTypeGroups).values(groupData).returning();

    // Save fields in normalized tables
    if (fields?.length) {
      await saveFieldGroupFields(newGroup.id, fields);
    }

    logger.info('field_group.created', 'Field group created', { groupId: newGroup.id, requestId });

    return c.json({ data: newGroup }, 201);
  })

  // PUT /api/v1/field-groups/:id - Update field group
  .put('/:id', requirePermission('field-types:write'), zValidator('json', fieldGroupUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Field group not found' }, 404);
    }

    if (data.slug || data.key) {
      const conflict = await db.query.fieldTypeGroups.findFirst({
        where: and(
          or(
            data.slug ? eq(fieldTypeGroups.slug, data.slug) : sql`false`,
            data.key ? eq(fieldTypeGroups.key, data.key) : sql`false`
          ),
          sql`${fieldTypeGroups.id} != ${id}`
        ),
      });

      if (conflict) {
        return c.json({ error: 'Field group with this slug or key already exists' }, 409);
      }
    }

    // Validate field types if provided
    if (data.fields) {
      const fieldTypes = data.fields.map(f => f.fieldType);
      const validTypes = await db.query.fieldTypeExtensions.findMany({
        where: and(inArray(fieldTypeExtensions.type, fieldTypes), ne(fieldTypeExtensions.category, 'block')),
      });

      const validTypeSet = new Set(validTypes.map(t => t.type));
      const invalidTypes = fieldTypes.filter(t => !validTypeSet.has(t));
      if (invalidTypes.length > 0) {
        return c.json({ error: `Invalid field types: ${invalidTypes.join(', ')}` }, 400);
      }
    }

    // `fields` is stored in normalized tables, not in field_type_groups.
    const { fields, ...groupData } = data;
    const [updated] = await db.update(fieldTypeGroups)
      .set({ ...groupData, updatedAt: new Date() })
      .where(eq(fieldTypeGroups.id, id))
      .returning();

    // Save fields in normalized tables if provided
    if (fields) {
      await saveFieldGroupFields(id, fields);
    }

    logger.info('field_group.updated', 'Field group updated', { groupId: id, requestId });

    return c.json({ data: updated }, 200);
  })

  // DELETE /api/v1/field-groups/:id - Delete field group
  .delete('/:id', requirePermission('field-types:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Field group not found' }, 404);
    }

    await db.delete(fieldTypeGroups).where(eq(fieldTypeGroups.id, id));

    logger.info('field_group.deleted', 'Field group deleted', { groupId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/field-types - List field types
  .get('/types/list', requirePermission('content:read'), async (c) => {
    const types = await db.query.fieldTypeExtensions.findMany({
      orderBy: [asc(fieldTypeExtensions.category), asc(fieldTypeExtensions.label)],
    });

    // Group by category
    const grouped = types.reduce((acc, type) => {
      if (!acc[type.category]) acc[type.category] = [];
      acc[type.category].push(type);
      return acc;
    }, {} as Record<string, typeof types>);

    return c.json({ data: types, grouped });
  })

  // GET /api/v1/field-types/:type - Get field type
  .get('/types/:type', requirePermission('field-types:read'), async (c) => {
    const type = c.req.param('type');

    const fieldType = await db.query.fieldTypeExtensions.findFirst({
      where: eq(fieldTypeExtensions.type, type),
    });

    if (!fieldType) {
      return c.json({ error: 'Field type not found' }, 404);
    }

    return c.json({ data: fieldType });
  })

  // POST /api/v1/field-types - Register field type (plugin)
  .post('/types', requirePermission('field-types:write'), zValidator('json', fieldTypeCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.fieldTypeExtensions.findFirst({
      where: eq(fieldTypeExtensions.type, data.type),
    });

    if (existing) {
      return c.json({ error: 'Field type already registered' }, 409);
    }

    const [newType] = await db.insert(fieldTypeExtensions).values(data).returning();

    logger.info('field_type.registered', 'Field type registered', { type: data.type, requestId });

    return c.json({ data: newType }, 201);
  })

  // GET /api/v1/field-groups/resolve/:contentId - Resolve field groups for content
  .get('/resolve/:contentId', requirePermission('content:read'), async (c) => {
    const contentId = c.req.param('contentId');

    const contentItem = await db.query.content.findFirst({
      where: eq(content.id, contentId),
      with: { contentType: true },
    });

    if (!contentItem) {
      return c.json({ error: 'Content not found' }, 404);
    }

    // Get all active field groups
    const groups = await db.query.fieldTypeGroups.findMany({
      where: eq(fieldTypeGroups.active, true),
    });

    // Resolve location rules
    const resolvedGroups = [];

    for (const group of groups) {
      const rules = group.locationRules as Array<Array<{ param: string; operator: string; value: string }>>;
      
      let matches = true;
      const userRoles = c.get('user')?.roles ?? [];

      for (const ruleGroup of rules) {
        let groupMatches = false;

        for (const rule of ruleGroup) {
          const value = await resolveRuleValue(rule, contentItem, userRoles);
          if (value !== null) {
            const ruleMatches = rule.operator === 'eq' 
              ? value === rule.value 
              : value !== rule.value;
            
            if (ruleMatches) {
              groupMatches = true;
              break;
            }
          }
        }

        if (!groupMatches) {
          matches = false;
          break;
        }
      }

      if (matches) {
        const fieldTree = await buildFieldTree(group.id);
        resolvedGroups.push({
          ...group,
          fields: fieldTree,
        });
      }
    }

    return c.json({ data: resolvedGroups });
  });

/**
 * Builds the nested field tree for a field group from the normalized tables.
 *
 * Returns top-level fields (parentFieldId IS NULL AND layoutId IS NULL), each
 * with recursive subfields, layouts (for flexible_content), and choices
 * (for select/checkbox/radio/button_group), all ordered by sort_order.
 */
export async function buildFieldTree(fieldGroupId: string): Promise<Array<{
  id: string;
  fieldKey: string;
  fieldName: string;
  fieldType: string;
  label: string;
  instructions?: string;
  required?: boolean;
  config?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
  sortOrder?: number;
  fieldVisibility?: string;
  choices?: Array<{
    id: string;
    label: string;
    value: string;
    isDefault: boolean;
    sortOrder: number;
  }>;
  subfields?: Array<{
    id: string;
    fieldKey: string;
    fieldName: string;
    fieldType: string;
    label: string;
    instructions?: string;
    required?: boolean;
    config?: Record<string, unknown>;
    validation?: Record<string, unknown>;
    conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
    sortOrder?: number;
    fieldVisibility?: string;
    choices?: Array<{
      id: string;
      label: string;
      value: string;
      isDefault: boolean;
      sortOrder: number;
    }>;
    subfields?: never;
    layouts?: never;
  }>;
  layouts?: Array<{
    id: string;
    name: string;
    label: string;
    display: string;
    min?: number;
    max?: number;
    sortOrder: number;
    fields: Array<{
      id: string;
      fieldKey: string;
      fieldName: string;
      fieldType: string;
      label: string;
      instructions?: string;
      required?: boolean;
      config?: Record<string, unknown>;
      validation?: Record<string, unknown>;
      conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
      sortOrder?: number;
      fieldVisibility?: string;
      choices?: Array<{
        id: string;
        label: string;
        value: string;
        isDefault: boolean;
        sortOrder: number;
      }>;
      subfields?: never;
      layouts?: never;
    }>;
  }>;
}>> {
  // Top-level fields: no parent, no layout
  const topFields = await db.query.fieldGroupFields.findMany({
    where: and(
      eq(fieldGroupFields.fieldGroupId, fieldGroupId),
      isNull(fieldGroupFields.parentFieldId),
      isNull(fieldGroupFields.layoutId),
    ),
    orderBy: asc(fieldGroupFields.sortOrder),
  });

  const result: Array<{
    id: string;
    fieldKey: string;
    fieldName: string;
    fieldType: string;
    label: string;
    instructions?: string;
    required?: boolean;
    config?: Record<string, unknown>;
    validation?: Record<string, unknown>;
    conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
    sortOrder?: number;
    fieldVisibility?: string;
    choices?: Array<{
      id: string;
      label: string;
      value: string;
      isDefault: boolean;
      sortOrder: number;
    }>;
    subfields?: Array<any>;
    layouts?: Array<any>;
  }> = [];

  for (const field of topFields) {
    const resolvedField: any = {
      id: field.id,
      fieldKey: field.fieldName,
      fieldName: field.fieldName,
      fieldType: field.type,
      label: field.name,
      instructions: field.instructions ?? undefined,
      required: field.isRequired,
      config: field.config as Record<string, unknown>,
      validation: field.validation as Record<string, unknown>,
      conditionalLogic: field.conditionalLogic as Array<{ field: string; operator: string; value: unknown }> | undefined,
      sortOrder: field.sortOrder,
      fieldVisibility: field.fieldVisibility,
    };

    // Choices for select/checkbox/radio/button_group
    if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'true_false'].includes(field.type)) {
      const choices = await db.query.fieldGroupFieldChoices.findMany({
        where: eq(fieldGroupFieldChoices.fieldId, field.id),
        orderBy: asc(fieldGroupFieldChoices.sortOrder),
      });
      resolvedField.choices = choices.map(c => ({
        id: c.id,
        label: c.label,
        value: c.value,
        isDefault: c.isDefault,
        sortOrder: c.sortOrder,
      }));
    }

    // Subfields for group/repeater
    if (field.type === 'group' || field.type === 'repeater') {
      const subfields = await buildSubfields(field.id);
      resolvedField.subfields = subfields;
    }

    // Layouts for flexible_content
    if (field.type === 'flexible_content') {
      const layouts = await buildLayouts(field.id);
      resolvedField.layouts = layouts;
    }

    result.push(resolvedField);
  }

  return result;
}

export async function buildSubfields(parentFieldId: string): Promise<any[]> {
  const subfields = await db.query.fieldGroupFields.findMany({
    where: eq(fieldGroupFields.parentFieldId, parentFieldId),
    orderBy: asc(fieldGroupFields.sortOrder),
  });

  const result: any[] = [];
  for (const field of subfields) {
    const resolvedField: any = {
      id: field.id,
      fieldKey: field.fieldName,
      fieldName: field.fieldName,
      fieldType: field.type,
      label: field.name,
      instructions: field.instructions ?? undefined,
      required: field.isRequired,
      config: field.config as Record<string, unknown>,
      validation: field.validation as Record<string, unknown>,
      conditionalLogic: field.conditionalLogic as Array<{ field: string; operator: string; value: unknown }> | undefined,
      sortOrder: field.sortOrder,
      fieldVisibility: field.fieldVisibility,
    };

    if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'true_false'].includes(field.type)) {
      const choices = await db.query.fieldGroupFieldChoices.findMany({
        where: eq(fieldGroupFieldChoices.fieldId, field.id),
        orderBy: asc(fieldGroupFieldChoices.sortOrder),
      });
      resolvedField.choices = choices.map(c => ({
        id: c.id,
        label: c.label,
        value: c.value,
        isDefault: c.isDefault,
        sortOrder: c.sortOrder,
      }));
    }

    if (field.type === 'group' || field.type === 'repeater') {
      resolvedField.subfields = await buildSubfields(field.id);
    }

    if (field.type === 'flexible_content') {
      resolvedField.layouts = await buildLayouts(field.id);
    }

    result.push(resolvedField);
  }

  return result;
}

export async function buildLayouts(parentFieldId: string): Promise<any[]> {
  const layouts = await db.query.fieldGroupFieldLayouts.findMany({
    where: eq(fieldGroupFieldLayouts.parentFieldId, parentFieldId),
    orderBy: asc(fieldGroupFieldLayouts.sortOrder),
  });

  const result: any[] = [];
  for (const layout of layouts) {
    const layoutFields = await db.query.fieldGroupFields.findMany({
      where: and(
        eq(fieldGroupFields.fieldGroupId, layout.fieldGroupId),
        eq(fieldGroupFields.layoutId, layout.id),
      ),
      orderBy: asc(fieldGroupFields.sortOrder),
    });

    const fields: any[] = [];
    for (const field of layoutFields) {
      const resolvedField: any = {
        id: field.id,
        fieldKey: field.fieldName,
        fieldName: field.fieldName,
        fieldType: field.type,
        label: field.name,
        instructions: field.instructions ?? undefined,
        required: field.isRequired,
        config: field.config as Record<string, unknown>,
        validation: field.validation as Record<string, unknown>,
        conditionalLogic: field.conditionalLogic as Array<{ field: string; operator: string; value: unknown }> | undefined,
        sortOrder: field.sortOrder,
        fieldVisibility: field.fieldVisibility,
      };

      if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'true_false'].includes(field.type)) {
        const choices = await db.query.fieldGroupFieldChoices.findMany({
          where: eq(fieldGroupFieldChoices.fieldId, field.id),
          orderBy: asc(fieldGroupFieldChoices.sortOrder),
        });
        resolvedField.choices = choices.map(c => ({
          id: c.id,
          label: c.label,
          value: c.value,
          isDefault: c.isDefault,
          sortOrder: c.sortOrder,
        }));
      }

      if (field.type === 'group' || field.type === 'repeater') {
        resolvedField.subfields = await buildSubfields(field.id);
      }

      if (field.type === 'flexible_content') {
        resolvedField.layouts = await buildLayouts(field.id);
      }

      fields.push(resolvedField);
    }

    result.push({
      id: layout.id,
      name: layout.name,
      label: layout.label,
      display: layout.display,
      min: layout.min ?? undefined,
      max: layout.max ?? undefined,
      sortOrder: layout.sortOrder,
      fields,
    });
  }

  return result;
}

/**
 * Replaces all fields of a field group in the normalized tables.
 * Deletes existing fields/layouts/choices and inserts the new tree recursively.
 */
async function saveFieldGroupFields(
  fieldGroupId: string,
  fields: Array<{
    fieldKey: string;
    fieldName: string;
    fieldType: string;
    label: string;
    instructions?: string;
    required?: boolean;
    config?: Record<string, unknown>;
    validation?: Record<string, unknown>;
    conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
    sortOrder?: number;
    fieldVisibility?: string;
    choices?: Array<{ label: string; value: string; isDefault?: boolean; sortOrder?: number }>;
    subfields?: Array<any>;
    layouts?: Array<any>;
  }>,
  parentFieldId: string | null = null,
  layoutId: string | null = null
): Promise<void> {
  // Clean slate: remove existing fields, layouts and choices for this scope
  await db.execute(sql`DELETE FROM "field_group_field_choices" WHERE "field_id" IN (SELECT "id" FROM "field_group_fields" WHERE "field_group_id" = ${fieldGroupId})`);
  await db.execute(sql`DELETE FROM "field_group_field_layouts" WHERE "field_group_id" = ${fieldGroupId}`);
  await db.execute(sql`DELETE FROM "field_group_fields" WHERE "field_group_id" = ${fieldGroupId}`);

  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    const sortOrder = field.sortOrder ?? i;

    const [inserted] = await db.insert(fieldGroupFields).values({
      fieldGroupId,
      parentFieldId,
      layoutId,
      name: field.label,
      fieldName: field.fieldName,
      type: field.fieldType,
      config: field.config ?? {},
      validation: field.validation ?? {},
      conditionalLogic: field.conditionalLogic ?? [],
      sortOrder,
      isRequired: field.required ?? false,
      instructions: field.instructions ?? null,
      fieldVisibility: field.fieldVisibility ?? 'visible',
    }).returning({ id: fieldGroupFields.id });

    // Choices
    if (field.choices?.length) {
      await db.insert(fieldGroupFieldChoices).values(
        field.choices.map((c, ci) => ({
          fieldId: inserted.id,
          label: c.label,
          value: c.value,
          isDefault: c.isDefault ?? false,
          sortOrder: c.sortOrder ?? ci,
        }))
      );
    }

    // Subfields (group / repeater) — nested under this field
    if (field.subfields?.length) {
      await saveFieldGroupFields(fieldGroupId, field.subfields, inserted.id, null);
    }

    // Layouts (flexible_content) — each layout holds its own fields
    if (field.layouts?.length) {
      for (const layout of field.layouts) {
        const [insertedLayout] = await db.insert(fieldGroupFieldLayouts).values({
          fieldGroupId,
          parentFieldId: inserted.id,
          name: layout.name,
          label: layout.label,
          display: layout.display ?? 'default',
          min: layout.min ?? null,
          max: layout.max ?? null,
          sortOrder: layout.sortOrder ?? 0,
        }).returning({ id: fieldGroupFieldLayouts.id });

        if (layout.fields?.length) {
          await saveFieldGroupFields(fieldGroupId, layout.fields, null, insertedLayout.id);
        }
      }
    }
  }
}

/**
 * Resolves the value a location rule compares against.
 *
 * Each rule is matched by equality between `resolveRuleValue()` and the rule's
 * own `value`, so the resolver returns the slug/status that the content (or the
 * current user) actually has — or `null` when the rule cannot match.
 */
async function resolveRuleValue(
  rule: { param: string; operator: string; value: string },
  contentItem: { id: string; contentType: { slug: string; id: string }; slug: string; locale: string; status: string },
  userRoles: string[]
): Promise<string | null> {
  switch (rule.param) {
    case 'content_type':
      return contentItem.contentType.slug;
    case 'content_slug':
      return contentItem.slug;
    case 'post_status':
      return contentItem.status.toLowerCase();
    case 'taxonomy': {
      const [match] = await db
        .select({ slug: taxonomies.slug })
        .from(contentTerms)
        .innerJoin(taxonomyTerms, eq(contentTerms.taxonomyTermId, taxonomyTerms.id))
        .innerJoin(taxonomies, eq(taxonomyTerms.taxonomyId, taxonomies.id))
        .where(and(eq(contentTerms.contentId, contentItem.id), eq(taxonomies.slug, rule.value)))
        .limit(1);
      return match?.slug ?? null;
    }
    case 'term': {
      const [match] = await db
        .select({ slug: taxonomyTerms.slug })
        .from(contentTerms)
        .innerJoin(taxonomyTerms, eq(contentTerms.taxonomyTermId, taxonomyTerms.id))
        .where(and(eq(contentTerms.contentId, contentItem.id), eq(taxonomyTerms.slug, rule.value)))
        .limit(1);
      return match?.slug ?? null;
    }
    case 'user_role':
      return userRoles.includes(rule.value) ? rule.value : null;
    case 'template':
      // Content does not store a template; templates belong to the active theme.
      return null;
    case 'block': {
      const [match] = await db
        .select({ name: blocks.name })
        .from(blocks)
        .where(and(eq(blocks.contentId, contentItem.id), eq(blocks.name, rule.value)))
        .limit(1);
      return match?.name ?? null;
    }
    default:
      return null;
  }
}