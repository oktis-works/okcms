import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import {
  fieldTypeGroups,
  fieldTypeExtensions,
  fieldGroupFields,
  fieldGroupFieldLayouts,
  fieldGroupFieldChoices,
  taxonomies,
  taxonomyTerms,
  content,
  contentTerms,
  blocks,
} from '../db/schema';
import {
  eq,
  ne,
  asc,
  count,
  like,
  or,
  and,
  inArray,
  sql,
  desc,
} from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const fieldGroupQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  active: z.boolean().optional(),
});

const conditionalRuleSchema = z.object({
  field: z.string().min(1),
  operator: z.string().min(1),
  value: z.unknown(),
});

const locationRuleSchema = z.object({
  param: z.enum([
    'content_type',
    'content_slug',
    'taxonomy',
    'term',
    'user_role',
    'template',
    'post_status',
    'block',
  ]),
  operator: z.enum(['eq', 'neq']),
  value: z.string(),
});

const fieldChoiceSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().min(1),
  value: z.string().min(1),
  isDefault: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

const fieldGroupLayoutSchema: z.ZodTypeAny = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(255),
  label: z.string().min(1).max(255),
  display: z.string().default('default'),
  min: z.number().int().optional().nullable(),
  max: z.number().int().optional().nullable(),
  sortOrder: z.number().int().default(0),
  fields: z.array(z.lazy(() => fieldGroupFieldSchema)).default([]),
});

const fieldGroupFieldSchema: z.ZodTypeAny = z.object({
  id: z.string().uuid().optional(),
  parentFieldId: z.string().uuid().optional().nullable(),
  layoutId: z.string().uuid().optional().nullable(),
  name: z.string().min(1).max(255),
  fieldName: z.string().min(1).max(255),
  type: z.string().min(1).max(100),
  category: z.string().max(50).optional().nullable(),
  config: z.record(z.string(), z.unknown()).default({}),
  validation: z.record(z.string(), z.unknown()).default({}),
  conditionalLogic: z.array(conditionalRuleSchema).default([]),
  sortOrder: z.number().int().default(0),
  isRequired: z.boolean().default(false),
  instructions: z.string().optional().nullable(),
  placeholder: z.string().optional().nullable(),
  wrapperWidth: z.string().max(20).optional().nullable(),
  wrapperClass: z.string().max(255).optional().nullable(),
  fieldVisibility: z.enum(['visible', 'hidden', 'admin_only']).default('visible'),
  choices: z.array(fieldChoiceSchema).default([]),
  subfields: z.array(z.lazy(() => fieldGroupFieldSchema)).optional(),
  layouts: z.array(z.lazy(() => fieldGroupLayoutSchema)).optional(),
});

const fieldGroupCreateSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(100),
  key: z.string().min(1).max(100).regex(/^[a-z_][a-z0-9_]*$/),
  position: z.enum(['normal', 'side', 'after_title']).default('normal'),
  style: z.enum(['standard', 'seamless', 'grouped']).default('standard'),
  active: z.boolean().default(true),
  locationRules: z.array(z.array(locationRuleSchema)).default([]),
  fields: z.array(fieldGroupFieldSchema).default([]),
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

// Reorder payload: { scope: { fieldGroupId, parentFieldId?, layoutId? }, orderedIds: string[] }
const reorderScopeSchema = z.object({
  fieldGroupId: z.string().uuid(),
  parentFieldId: z.string().uuid().optional().nullable(),
  layoutId: z.string().uuid().optional().nullable(),
});

const fieldReorderSchema = z.object({
  scope: reorderScopeSchema,
  orderedIds: z.array(z.string().uuid()),
});

const layoutReorderSchema = z.object({
  fieldGroupId: z.string().uuid(),
  parentFieldId: z.string().uuid(),
  orderedIds: z.array(z.string().uuid()),
});

const choiceReorderSchema = z.object({
  fieldId: z.string().uuid(),
  orderedIds: z.array(z.string().uuid()),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildFieldTree(
  fields: Array<{
    id: string;
    fieldGroupId: string;
    parentFieldId: string | null;
    layoutId: string | null;
    [key: string]: unknown;
  }>,
  layouts: Array<{ id: string; fieldGroupId: string; parentFieldId: string; [key: string]: unknown }>,
  choices: Array<{ id: string; fieldId: string; [key: string]: unknown }>,
) {
  const byId = new Map<string, any>();
  const roots: any[] = [];

  for (const f of fields) {
    const node = { ...f, subfields: [], choices: [], layouts: [] };
    byId.set(f.id, node);
  }

  for (const node of byId.values()) {
    if (node.parentFieldId && byId.has(node.parentFieldId)) {
      byId.get(node.parentFieldId).subfields.push(node);
    } else if (!node.parentFieldId && !node.layoutId) {
      roots.push(node);
    }
  }

  for (const l of layouts) {
    const parent = byId.get(l.parentFieldId);
    if (parent) {
      parent.layouts.push({ ...l, fields: [] });
    }
  }

  // Attach fields that belong to a layout (layoutId set) to their layout
  for (const node of byId.values()) {
    if (node.layoutId) {
      const layout = (byId.get(node.parentFieldId)?.layouts ?? []).find(
        (l: any) => l.id === node.layoutId,
      );
      if (layout) {
        layout.fields.push(node);
      }
    }
  }

  // Attach choices
  for (const c of choices) {
    const node = byId.get(c.fieldId);
    if (node) {
      node.choices.push(c);
    }
  }

  // Sort recursive
  const sortRecursive = (arr: any[]) => {
    arr.sort((a: any, b: any) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
    for (const item of arr) {
      if (item.subfields?.length) sortRecursive(item.subfields);
      if (item.layouts?.length) {
        item.layouts.sort((x: any, y: any) => x.sortOrder - y.sortOrder);
        for (const lay of item.layouts) {
          if (lay.fields?.length) sortRecursive(lay.fields);
        }
      }
    }
  };
  sortRecursive(roots);

  return roots;
}

// Valida que não há ciclo na hierarquia de subfields
function hasCycle(
  fields: Array<{ id: string; parentFieldId: string | null }>,
  startId: string,
  targetId: string,
): boolean {
  const byId = new Map(fields.map((f) => [f.id, f.parentFieldId]));
  let cur: string | null = startId;
  const visited = new Set<string>();
  while (cur && !visited.has(cur)) {
    if (cur === targetId) return true;
    visited.add(cur);
    cur = byId.get(cur) ?? null;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export const fieldGroupsRoutes = new Hono()

  // GET /api/v1/field-groups - List field groups
  .get('/', requirePermission('field-types:read'), zValidator('query', fieldGroupQuerySchema), async (c) => {
    const { page, limit, search, active } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions: any[] = [];

    if (search) {
      conditions.push(
        or(
          like(fieldTypeGroups.name, `%${search}%`),
          like(fieldTypeGroups.slug, `%${search}%`),
          like(fieldTypeGroups.key, `%${search}%`),
        ),
      );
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

    // Attach fields count from normalized table
    const groupsWithCount = await Promise.all(
      items.map(async (group) => {
        const [{ count: fieldsCount }] = await db
          .select({ count: count() })
          .from(fieldGroupFields)
          .where(
            and(
              eq(fieldGroupFields.fieldGroupId, group.id),
              sql`${fieldGroupFields.parentFieldId} IS NULL`,
            ),
          );
        return { ...group, fieldsCount: Number(fieldsCount) };
      }),
    );

    return c.json({
      data: groupsWithCount,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/field-groups/:id - Get field group (with normalized fields)
  .get('/:id', requirePermission('field-types:read'), async (c) => {
    const id = c.req.param('id');

    const group = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });

    if (!group) {
      return c.json({ error: 'Field group not found' }, 404);
    }

    const fields = await db.query.fieldGroupFields.findMany({
      where: eq(fieldGroupFields.fieldGroupId, id),
      orderBy: [asc(fieldGroupFields.sortOrder), asc(fieldGroupFields.createdAt)],
    });

    const layouts = await db.query.fieldGroupFieldLayouts.findMany({
      where: eq(fieldGroupFieldLayouts.fieldGroupId, id),
      orderBy: [asc(fieldGroupFieldLayouts.sortOrder), asc(fieldGroupFieldLayouts.createdAt)],
    });

    const choices = await db.query.fieldGroupFieldChoices.findMany({
      orderBy: [asc(fieldGroupFieldChoices.fieldId), asc(fieldGroupFieldChoices.sortOrder)],
    });

    const fieldTree = buildFieldTree(fields, layouts, choices);

    return c.json({
      data: { ...group, fields: fieldTree },
    });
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

    // Validate field types exist (non-block)
    const fieldTypes = (data.fields as any[]).map((f) => f.type);
    if (fieldTypes.length > 0) {
      const validTypes = await db.query.fieldTypeExtensions.findMany({
        where: and(inArray(fieldTypeExtensions.type, fieldTypes), ne(fieldTypeExtensions.category, 'block')),
      });
      const validTypeSet = new Set(validTypes.map((t) => t.type));
      const invalidTypes = fieldTypes.filter((t) => !validTypeSet.has(t));
      if (invalidTypes.length > 0) {
        return c.json({ error: `Invalid field types: ${invalidTypes.join(', ')}` }, 400);
      }
    }

    const newGroup = await db.transaction(async (tx) => {
      const [g] = await tx
        .insert(fieldTypeGroups)
        .values({
          name: data.name,
          slug: data.slug,
          key: data.key,
          position: data.position,
          style: data.style,
          active: data.active,
          locationRules: data.locationRules,
          meta: data.meta,
        })
        .returning();

      if (data.fields.length > 0) {
        await insertFieldsRecursive(tx, g.id, data.fields);
      }

      return g;
    });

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
      const fieldTypes = (data.fields as any[]).map((f) => f.type);
      if (fieldTypes.length > 0) {
        const validTypes = await db.query.fieldTypeExtensions.findMany({
          where: and(inArray(fieldTypeExtensions.type, fieldTypes), ne(fieldTypeExtensions.category, 'block')),
        });
        const validTypeSet = new Set(validTypes.map((t) => t.type));
        const invalidTypes = fieldTypes.filter((t) => !validTypeSet.has(t));
        if (invalidTypes.length > 0) {
          return c.json({ error: `Invalid field types: ${invalidTypes.join(', ')}` }, 400);
        }
      }
    }

    await db.transaction(async (tx) => {
      const updates: any = { updatedAt: new Date() };
      if (data.name !== undefined) updates.name = data.name;
      if (data.slug !== undefined) updates.slug = data.slug;
      if (data.key !== undefined) updates.key = data.key;
      if (data.position !== undefined) updates.position = data.position;
      if (data.style !== undefined) updates.style = data.style;
      if (data.active !== undefined) updates.active = data.active;
      if (data.locationRules !== undefined) updates.locationRules = data.locationRules;
      if (data.meta !== undefined) updates.meta = data.meta;

      await tx.update(fieldTypeGroups).set(updates).where(eq(fieldTypeGroups.id, id));

      // Replace fields entirely when provided
      if (data.fields !== undefined) {
        await tx.delete(fieldGroupFields).where(eq(fieldGroupFields.fieldGroupId, id));
        if (data.fields.length > 0) {
          await insertFieldsRecursive(tx, id, data.fields);
        }
      }
    });

    logger.info('field_group.updated', 'Field group updated', { groupId: id, requestId });

    return c.json({ success: true });
  })

  // DELETE /api/v1/field-groups/:id - Delete field group (cascade)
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

  // POST /api/v1/field-groups/:id/reorder - Reorder fields within a scope (atomic)
  .post('/:id/reorder', requirePermission('field-types:write'), zValidator('json', fieldReorderSchema), async (c) => {
    const id = c.req.param('id');
    const { scope, orderedIds } = c.req.valid('json');
    const requestId = c.get('requestId');

    // Authorization: group must exist
    const group = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });
    if (!group) {
      return c.json({ error: 'Field group not found' }, 404);
    }
    if (scope.fieldGroupId !== id) {
      return c.json({ error: 'Scope fieldGroupId does not match group id' }, 400);
    }

    // Validate all orderedIds belong to this scope
    const scopeFields = await db.query.fieldGroupFields.findMany({
      where: and(
        eq(fieldGroupFields.fieldGroupId, id),
        scope.parentFieldId ? eq(fieldGroupFields.parentFieldId, scope.parentFieldId) : sql`${fieldGroupFields.parentFieldId} IS NULL`,
        scope.layoutId ? eq(fieldGroupFields.layoutId, scope.layoutId) : sql`${fieldGroupFields.layoutId} IS NULL`,
      ),
    });

    const scopeIdSet = new Set(scopeFields.map((f) => f.id));
    const orderedSet = new Set(orderedIds);
    const missing = orderedIds.filter((id) => !scopeIdSet.has(id));
    const extra = scopeFields.map((f) => f.id).filter((id) => !orderedSet.has(id));
    if (missing.length > 0) {
      return c.json({ error: `Unknown or out-of-scope field ids: ${missing.join(', ')}` }, 400);
    }
    if (extra.length > 0) {
      return c.json({ error: `Missing fields in ordered list: ${extra.join(', ')}` }, 400);
    }

    await db.transaction(async (tx) => {
      // Use temporary negative offsets to avoid unique/position collisions, then reindex to 0..N-1
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(fieldGroupFields)
          .set({ sortOrder: -(i + 1) })
          .where(eq(fieldGroupFields.id, orderedIds[i]));
      }
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(fieldGroupFields)
          .set({ sortOrder: i })
          .where(eq(fieldGroupFields.id, orderedIds[i]));
      }
    });

    logger.info('field_group.reordered', 'Fields reordered', {
      groupId: id,
      scope,
      count: orderedIds.length,
      requestId,
    });

    // Return updated scope
    const updated = await db.query.fieldGroupFields.findMany({
      where: and(
        eq(fieldGroupFields.fieldGroupId, id),
        scope.parentFieldId ? eq(fieldGroupFields.parentFieldId, scope.parentFieldId) : sql`${fieldGroupFields.parentFieldId} IS NULL`,
        scope.layoutId ? eq(fieldGroupFields.layoutId, scope.layoutId) : sql`${fieldGroupFields.layoutId} IS NULL`,
      ),
      orderBy: [asc(fieldGroupFields.sortOrder), asc(fieldGroupFields.createdAt)],
    });

    return c.json({ data: updated });
  })

  // POST /api/v1/field-groups/:id/fields - Create a field (or subfield/layout child)
  .post('/:id/fields', requirePermission('field-types:write'), zValidator('json', fieldGroupFieldSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json') as any;
    const requestId = c.get('requestId');

    const group = await db.query.fieldTypeGroups.findFirst({
      where: eq(fieldTypeGroups.id, id),
    });
    if (!group) {
      return c.json({ error: 'Field group not found' }, 404);
    }

    // Validate field type exists (non-block)
    const fieldType = await db.query.fieldTypeExtensions.findFirst({
      where: eq(fieldTypeExtensions.type, data.type),
    });
    if (!fieldType || fieldType.category === 'block') {
      return c.json({ error: `Invalid field type: ${data.type}` }, 400);
    }

    // Validate unique fieldName within scope
    const existingName = await db.query.fieldGroupFields.findFirst({
      where: and(
        eq(fieldGroupFields.fieldGroupId, id),
        eq(fieldGroupFields.fieldName, data.fieldName),
        data.parentFieldId ? eq(fieldGroupFields.parentFieldId, data.parentFieldId) : sql`${fieldGroupFields.parentFieldId} IS NULL`,
        data.layoutId ? eq(fieldGroupFields.layoutId, data.layoutId) : sql`${fieldGroupFields.layoutId} IS NULL`,
      ),
    });
    if (existingName) {
      return c.json({ error: `Field name "${data.fieldName}" already exists in this scope` }, 409);
    }

    const inserted = await db.transaction(async (tx) => {
      const [f] = await tx.insert(fieldGroupFields).values({
        fieldGroupId: id,
        parentFieldId: data.parentFieldId ?? null,
        layoutId: data.layoutId ?? null,
        name: data.name,
        fieldName: data.fieldName,
        type: data.type,
        category: data.category ?? null,
        config: data.config ?? {},
        validation: data.validation ?? {},
        conditionalLogic: data.conditionalLogic ?? [],
        sortOrder: data.sortOrder ?? 0,
        isRequired: data.isRequired ?? false,
        instructions: data.instructions ?? null,
        placeholder: data.placeholder ?? null,
        wrapperWidth: data.wrapperWidth ?? null,
        wrapperClass: data.wrapperClass ?? null,
        fieldVisibility: data.fieldVisibility ?? 'visible',
      }).returning();

      if (data.choices && data.choices.length > 0) {
        for (let j = 0; j < data.choices.length; j++) {
          const ch = data.choices[j];
          await tx.insert(fieldGroupFieldChoices).values({
            fieldId: f.id,
            label: ch.label,
            value: ch.value,
            isDefault: ch.isDefault ?? false,
            sortOrder: ch.sortOrder ?? j,
          });
        }
      }

      if (data.layouts && data.layouts.length > 0) {
        for (let j = 0; j < data.layouts.length; j++) {
          const lay = data.layouts[j];
          const [layoutInserted] = await tx.insert(fieldGroupFieldLayouts).values({
            fieldGroupId: id,
            parentFieldId: f.id,
            name: lay.name,
            label: lay.label,
            display: lay.display ?? 'default',
            min: lay.min ?? null,
            max: lay.max ?? null,
            sortOrder: lay.sortOrder ?? j,
          }).returning({ id: fieldGroupFieldLayouts.id });

          if (lay.fields && lay.fields.length > 0) {
            await insertFieldsRecursive(tx, id, lay.fields, f.id, layoutInserted.id);
          }
        }
      }

      if (data.subfields && data.subfields.length > 0) {
        await insertFieldsRecursive(tx, id, data.subfields, f.id, null);
      }

      return f;
    });

    logger.info('field_group_field.created', 'Field created', { groupId: id, fieldId: inserted.id, requestId });

    return c.json({ data: inserted }, 201);
  })

  // PUT /api/v1/field-groups/fields/:fieldId - Update a field
  .put('/fields/:fieldId', requirePermission('field-types:write'), zValidator('json', (fieldGroupFieldSchema as any).partial()), async (c) => {
    const fieldId = c.req.param('fieldId');
    const data = c.req.valid('json') as any;
    const requestId = c.get('requestId');

    const existing = await db.query.fieldGroupFields.findFirst({
      where: eq(fieldGroupFields.id, fieldId),
    });
    if (!existing) {
      return c.json({ error: 'Field not found' }, 404);
    }

    // Validate unique fieldName within scope if changed
    if (data.fieldName && data.fieldName !== existing.fieldName) {
      const conflict = await db.query.fieldGroupFields.findFirst({
        where: and(
          eq(fieldGroupFields.fieldGroupId, existing.fieldGroupId),
          eq(fieldGroupFields.fieldName, data.fieldName),
          existing.parentFieldId ? eq(fieldGroupFields.parentFieldId, existing.parentFieldId) : sql`${fieldGroupFields.parentFieldId} IS NULL`,
          existing.layoutId ? eq(fieldGroupFields.layoutId, existing.layoutId) : sql`${fieldGroupFields.layoutId} IS NULL`,
          sql`${fieldGroupFields.id} != ${fieldId}`
        ),
      });
      if (conflict) {
        return c.json({ error: `Field name "${data.fieldName}" already exists in this scope` }, 409);
      }
    }

    // Cycle validation if parent changed
    if (data.parentFieldId !== undefined && data.parentFieldId !== existing.parentFieldId) {
      if (data.parentFieldId === fieldId) {
        return c.json({ error: 'A field cannot be moved into itself' }, 400);
      }
      const allFields = await db.query.fieldGroupFields.findMany({
        where: eq(fieldGroupFields.fieldGroupId, existing.fieldGroupId),
        columns: { id: true, parentFieldId: true },
      });
      if (hasCycle(allFields, data.parentFieldId, fieldId)) {
        return c.json({ error: 'Circular field hierarchy detected' }, 400);
      }
    }

    await db.transaction(async (tx) => {
      const updates: any = { updatedAt: new Date() };
      if (data.name !== undefined) updates.name = data.name;
      if (data.fieldName !== undefined) updates.fieldName = data.fieldName;
      if (data.type !== undefined) updates.type = data.type;
      if (data.category !== undefined) updates.category = data.category ?? null;
      if (data.config !== undefined) updates.config = data.config;
      if (data.validation !== undefined) updates.validation = data.validation;
      if (data.conditionalLogic !== undefined) updates.conditionalLogic = data.conditionalLogic;
      if (data.isRequired !== undefined) updates.isRequired = data.isRequired;
      if (data.instructions !== undefined) updates.instructions = data.instructions ?? null;
      if (data.placeholder !== undefined) updates.placeholder = data.placeholder ?? null;
      if (data.wrapperWidth !== undefined) updates.wrapperWidth = data.wrapperWidth ?? null;
      if (data.wrapperClass !== undefined) updates.wrapperClass = data.wrapperClass ?? null;
      if (data.fieldVisibility !== undefined) updates.fieldVisibility = data.fieldVisibility;
      if (data.parentFieldId !== undefined) updates.parentFieldId = data.parentFieldId ?? null;
      if (data.layoutId !== undefined) updates.layoutId = data.layoutId ?? null;

      await tx.update(fieldGroupFields).set(updates).where(eq(fieldGroupFields.id, fieldId));

      // Replace choices if provided
      if (data.choices !== undefined) {
        await tx.delete(fieldGroupFieldChoices).where(eq(fieldGroupFieldChoices.fieldId, fieldId));
        for (let j = 0; j < data.choices.length; j++) {
          const ch = data.choices[j];
          await tx.insert(fieldGroupFieldChoices).values({
            fieldId,
            label: ch.label,
            value: ch.value,
            isDefault: ch.isDefault ?? false,
            sortOrder: ch.sortOrder ?? j,
          });
        }
      }
    });

    logger.info('field_group_field.updated', 'Field updated', { fieldId, requestId });

    return c.json({ success: true });
  })

  // DELETE /api/v1/field-groups/fields/:fieldId - Delete a field (cascade subfields/choices/layouts)
  .delete('/fields/:fieldId', requirePermission('field-types:delete'), async (c) => {
    const fieldId = c.req.param('fieldId');
    const requestId = c.get('requestId');

    const existing = await db.query.fieldGroupFields.findFirst({
      where: eq(fieldGroupFields.id, fieldId),
    });
    if (!existing) {
      return c.json({ error: 'Field not found' }, 404);
    }

    await db.delete(fieldGroupFields).where(eq(fieldGroupFields.id, fieldId));

    logger.info('field_group_field.deleted', 'Field deleted', { fieldId, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/field-groups/fields/:fieldId/duplicate - Duplicate a field (with subfields)
  .post('/fields/:fieldId/duplicate', requirePermission('field-types:write'), async (c) => {
    const fieldId = c.req.param('fieldId');
    const requestId = c.get('requestId');

    const source = await db.query.fieldGroupFields.findFirst({
      where: eq(fieldGroupFields.id, fieldId),
      with: { choices: true },
    });
    const subfields = await db.query.fieldGroupFields.findMany({
      where: eq(fieldGroupFields.parentFieldId, fieldId),
    });
    if (!source) {
      return c.json({ error: 'Field not found' }, 404);
    }

    const duplicated = await db.transaction(async (tx) => {
      const [copy] = await tx.insert(fieldGroupFields).values({
        fieldGroupId: source.fieldGroupId,
        parentFieldId: source.parentFieldId,
        layoutId: source.layoutId,
        name: `${source.name} (copy)`,
        fieldName: `${source.fieldName}_copy`,
        type: source.type,
        category: source.category,
        config: source.config,
        validation: source.validation,
        conditionalLogic: source.conditionalLogic,
        sortOrder: (source.sortOrder ?? 0) + 1,
        isRequired: source.isRequired,
        instructions: source.instructions,
        placeholder: source.placeholder,
        wrapperWidth: source.wrapperWidth,
        wrapperClass: source.wrapperClass,
        fieldVisibility: source.fieldVisibility,
      }).returning();

      // Reindex siblings after insertion point
      await tx
        .update(fieldGroupFields)
        .set({ sortOrder: sql`${fieldGroupFields.sortOrder} + 1` })
        .where(
          and(
            eq(fieldGroupFields.fieldGroupId, source.fieldGroupId),
            source.parentFieldId ? eq(fieldGroupFields.parentFieldId, source.parentFieldId) : sql`${fieldGroupFields.parentFieldId} IS NULL`,
            source.layoutId ? eq(fieldGroupFields.layoutId, source.layoutId) : sql`${fieldGroupFields.layoutId} IS NULL`,
            sql`${fieldGroupFields.sortOrder} >= ${(source.sortOrder ?? 0) + 1}`,
            sql`${fieldGroupFields.id} != ${fieldId}`,
          ),
        );

      if (source.choices && source.choices.length > 0) {
        for (let j = 0; j < source.choices.length; j++) {
          const ch = source.choices[j];
          await tx.insert(fieldGroupFieldChoices).values({
            fieldId: copy.id,
            label: ch.label,
            value: ch.value,
            isDefault: ch.isDefault,
            sortOrder: j,
          });
        }
      }

      // Duplicate subfields
      if (subfields.length > 0) {
        for (let j = 0; j < subfields.length; j++) {
          const sub = subfields[j];
          await tx.insert(fieldGroupFields).values({
            fieldGroupId: source.fieldGroupId,
            parentFieldId: copy.id,
            layoutId: null,
            name: `${sub.name} (copy)`,
            fieldName: `${sub.fieldName}_copy`,
            type: sub.type,
            category: sub.category,
            config: sub.config,
            validation: sub.validation,
            conditionalLogic: sub.conditionalLogic,
            sortOrder: j,
            isRequired: sub.isRequired,
            instructions: sub.instructions,
            placeholder: sub.placeholder,
            wrapperWidth: sub.wrapperWidth,
            wrapperClass: sub.wrapperClass,
            fieldVisibility: sub.fieldVisibility,
          });
        }
      }

      return copy;
    });

    logger.info('field_group_field.duplicated', 'Field duplicated', { sourceId: fieldId, copyId: duplicated.id, requestId });

    return c.json({ data: duplicated }, 201);
  })

  // POST /api/v1/field-groups/:id/choices/reorder - Reorder choices of a field
  .post('/:id/choices/reorder', requirePermission('field-types:write'), zValidator('json', choiceReorderSchema), async (c) => {
    const { fieldId, orderedIds } = c.req.valid('json');
    const requestId = c.get('requestId');

    const field = await db.query.fieldGroupFields.findFirst({
      where: eq(fieldGroupFields.id, fieldId),
    });
    if (!field || field.fieldGroupId !== c.req.param('id')) {
      return c.json({ error: 'Field not found in this group' }, 404);
    }

    const choices = await db.query.fieldGroupFieldChoices.findMany({
      where: eq(fieldGroupFieldChoices.fieldId, fieldId),
    });
    const choiceIdSet = new Set(choices.map((c) => c.id));
    const missing = orderedIds.filter((id) => !choiceIdSet.has(id));
    if (missing.length > 0) {
      return c.json({ error: `Unknown choice ids: ${missing.join(', ')}` }, 400);
    }

    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(fieldGroupFieldChoices)
          .set({ sortOrder: -(i + 1) })
          .where(eq(fieldGroupFieldChoices.id, orderedIds[i]));
      }
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(fieldGroupFieldChoices)
          .set({ sortOrder: i })
          .where(eq(fieldGroupFieldChoices.id, orderedIds[i]));
      }
    });

    logger.info('field_group_field_choices.reordered', 'Choices reordered', { fieldId, count: orderedIds.length, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/field-groups/:id/layouts/reorder - Reorder layouts of a Flexible Content field
  .post('/:id/layouts/reorder', requirePermission('field-types:write'), zValidator('json', layoutReorderSchema), async (c) => {
    const { parentFieldId, orderedIds } = c.req.valid('json');
    const groupId = c.req.param('id');
    const requestId = c.get('requestId');

    const field = await db.query.fieldGroupFields.findFirst({
      where: eq(fieldGroupFields.id, parentFieldId),
    });
    if (!field || field.fieldGroupId !== groupId) {
      return c.json({ error: 'Parent field not found in this group' }, 404);
    }

    const layouts = await db.query.fieldGroupFieldLayouts.findMany({
      where: and(eq(fieldGroupFieldLayouts.fieldGroupId, groupId), eq(fieldGroupFieldLayouts.parentFieldId, parentFieldId)),
    });
    const layoutIdSet = new Set(layouts.map((l) => l.id));
    const missing = orderedIds.filter((id) => !layoutIdSet.has(id));
    if (missing.length > 0) {
      return c.json({ error: `Unknown layout ids: ${missing.join(', ')}` }, 400);
    }

    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(fieldGroupFieldLayouts)
          .set({ sortOrder: -(i + 1) })
          .where(eq(fieldGroupFieldLayouts.id, orderedIds[i]));
      }
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(fieldGroupFieldLayouts)
          .set({ sortOrder: i })
          .where(eq(fieldGroupFieldLayouts.id, orderedIds[i]));
      }
    });

    logger.info('field_group_field_layouts.reordered', 'Layouts reordered', { groupId, parentFieldId, count: orderedIds.length, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/field-types - List field types
  .get('/types/list', requirePermission('content:read'), async (c) => {
    const types = await db.query.fieldTypeExtensions.findMany({
      orderBy: [asc(fieldTypeExtensions.category), asc(fieldTypeExtensions.label)],
    });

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

    const groups = await db.query.fieldTypeGroups.findMany({
      where: eq(fieldTypeGroups.active, true),
    });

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
            const ruleMatches = rule.operator === 'eq' ? value === rule.value : value !== rule.value;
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
        // Monta a árvore de fields a partir das tabelas normalizadas (corte limpo do JSONB legado)
        const resolvedFields = await resolveFieldGroupTree(group.id);
        resolvedGroups.push({
          id: group.id,
          name: group.name,
          slug: group.slug,
          key: group.key,
          position: group.position,
          style: group.style,
          active: group.active,
          locationRules: group.locationRules,
          meta: group.meta,
          fields: resolvedFields,
        });
      }
    }

    return c.json({ data: resolvedGroups });
  });

/**
 * Monta a árvore recursiva de fields de um Field Group a partir das tabelas normalizadas.
 * Corte limpo: não lê mais o JSONB legado `fields` de field_type_groups.
 *
 * Estrutura retornada:
 * {
 *   id, fieldGroupId, parentFieldId, layoutId, name, fieldName, type, category,
 *   config, validation, conditionalLogic, sortOrder, isRequired, instructions,
 *   placeholder, wrapperWidth, wrapperClass, fieldVisibility,
 *   choices: [{ id, label, value, isDefault, sortOrder }],
 *   subfields: [ mesma estrutura recursiva ],
 *   layouts: [{ id, name, label, display, min, max, sortOrder, fields: [mesma estrutura] }]
 * }
 */
export async function resolveFieldGroupTree(
  fieldGroupId: string,
  parentFieldId: string | null = null,
  layoutId: string | null = null,
): Promise<Array<{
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
  choices: Array<{ id: string; label: string; value: string; isDefault: boolean; sortOrder: number }>;
  subfields: Array<{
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
    choices: Array<{ id: string; label: string; value: string; isDefault: boolean; sortOrder: number }>;
    subfields: Array<never>;
    layouts: Array<never>;
  }>;
  layouts: Array<{
    id: string;
    name: string;
    label: string;
    display: string;
    min: number | null;
    max: number | null;
    sortOrder: number;
    fields: Array<{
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
      choices: Array<{ id: string; label: string; value: string; isDefault: boolean; sortOrder: number }>;
      subfields: Array<never>;
      layouts: Array<never>;
    }>;
  }>;
}> {
  // Busca fields principais (não-subfields, não-layout-children) ordenados por sort_order
  const fields = await db.query.fieldGroupFields.findMany({
    where: and(
      eq(fieldGroupFields.fieldGroupId, fieldGroupId),
      parentFieldId ? eq(fieldGroupFields.parentFieldId, parentFieldId) : sql`${fieldGroupFields.parentFieldId} IS NULL`,
      layoutId ? eq(fieldGroupFields.layoutId, layoutId) : sql`${fieldGroupFields.layoutId} IS NULL`,
    ),
    orderBy: [asc(fieldGroupFields.sortOrder), asc(fieldGroupFields.createdAt)],
  });

  const result: Array<{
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
    choices: Array<{ id: string; label: string; value: string; isDefault: boolean; sortOrder: number }>;
    subfields: Array<{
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
      choices: Array<{ id: string; label: string; value: string; isDefault: boolean; sortOrder: number }>;
      subfields: Array<never>;
      layouts: Array<never>;
    }>;
    layouts: Array<{
      id: string;
      name: string;
      label: string;
      display: string;
      min: number | null;
      max: number | null;
      sortOrder: number;
      fields: Array<{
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
        choices: Array<{ id: string; label: string; value: string; isDefault: boolean; sortOrder: number }>;
        subfields: Array<never>;
        layouts: Array<never>;
      }>;
    }>;
  }> = [];

  for (const field of fields) {
    // Choices para campos de tipo choice
    const choices = await db.query.fieldGroupFieldChoices.findMany({
      where: eq(fieldGroupFieldChoices.fieldId, field.id),
      orderBy: [asc(fieldGroupFieldChoices.sortOrder), asc(fieldGroupFieldChoices.createdAt)],
    });

    // Subfields para Group/Repeater
    const subfields = await resolveFieldGroupTree(fieldGroupId, field.id, null);

    // Layouts para Flexible Content
    const layouts = await db.query.fieldGroupFieldLayouts.findMany({
      where: and(
        eq(fieldGroupFieldLayouts.fieldGroupId, fieldGroupId),
        eq(fieldGroupFieldLayouts.parentFieldId, field.id),
      ),
      orderBy: [asc(fieldGroupFieldLayouts.sortOrder), asc(fieldGroupFieldLayouts.createdAt)],
    });

    const layoutTrees = await Promise.all(
      layouts.map(async (layout) => {
        const layoutFields = await resolveFieldGroupTree(fieldGroupId, null, layout.id);
        return {
          id: layout.id,
          name: layout.name,
          label: layout.label,
          display: layout.display,
          min: layout.min,
          max: layout.max,
          sortOrder: layout.sortOrder,
          fields: layoutFields,
        };
      }),
    );

    result.push({
      id: field.id,
      fieldGroupId: field.fieldGroupId,
      parentFieldId: field.parentFieldId,
      layoutId: field.layoutId,
      name: field.name,
      fieldName: field.fieldName,
      type: field.type,
      category: field.category,
      config: field.config as Record<string, unknown>,
      validation: field.validation as Record<string, unknown>,
      conditionalLogic: field.conditionalLogic as Array<{ field: string; operator: string; value: unknown }>,
      sortOrder: field.sortOrder,
      isRequired: field.isRequired,
      instructions: field.instructions,
      placeholder: field.placeholder,
      wrapperWidth: field.wrapperWidth,
      wrapperClass: field.wrapperClass,
      fieldVisibility: field.fieldVisibility,
      choices: choices.map((ch) => ({
        id: ch.id,
        label: ch.label,
        value: ch.value,
        isDefault: ch.isDefault,
        sortOrder: ch.sortOrder,
      })),
      subfields,
      layouts: layoutTrees,
    });
  }

  return result;
}

/**
 * Insert fields (with subfields, layouts, choices) recursively inside a transaction.
 */
async function insertFieldsRecursive(
  tx: any,
  fieldGroupId: string,
  fields: any[],
  parentFieldId: string | null = null,
  layoutId: string | null = null,
) {
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const [inserted] = await tx
      .insert(fieldGroupFields)
      .values({
        fieldGroupId,
        parentFieldId,
        layoutId,
        name: f.name,
        fieldName: f.fieldName,
        type: f.type,
        category: f.category ?? null,
        config: f.config ?? {},
        validation: f.validation ?? {},
        conditionalLogic: f.conditionalLogic ?? [],
        sortOrder: f.sortOrder ?? i,
        isRequired: f.isRequired ?? false,
        instructions: f.instructions ?? null,
        placeholder: f.placeholder ?? null,
        wrapperWidth: f.wrapperWidth ?? null,
        wrapperClass: f.wrapperClass ?? null,
        fieldVisibility: f.fieldVisibility ?? 'visible',
      })
      .returning({ id: fieldGroupFields.id });

    // Choices
    if (f.choices && f.choices.length > 0) {
      for (let j = 0; j < f.choices.length; j++) {
        const ch = f.choices[j];
        await tx.insert(fieldGroupFieldChoices).values({
          fieldId: inserted.id,
          label: ch.label,
          value: ch.value,
          isDefault: ch.isDefault ?? false,
          sortOrder: ch.sortOrder ?? j,
        });
      }
    }

    // Layouts (for Flexible Content)
    if (f.layouts && f.layouts.length > 0) {
      for (let j = 0; j < f.layouts.length; j++) {
        const lay = f.layouts[j];
        const [layoutInserted] = await tx
          .insert(fieldGroupFieldLayouts)
          .values({
            fieldGroupId,
            parentFieldId: inserted.id,
            name: lay.name,
            label: lay.label,
            display: lay.display ?? 'default',
            min: lay.min ?? null,
            max: lay.max ?? null,
            sortOrder: lay.sortOrder ?? j,
          })
          .returning({ id: fieldGroupFieldLayouts.id });

        // Layout fields
        if (lay.fields && lay.fields.length > 0) {
          await insertFieldsRecursive(tx, fieldGroupId, lay.fields, inserted.id, layoutInserted.id);
        }
      }
    }

    // Subfields (Group / Repeater)
    if (f.subfields && f.subfields.length > 0) {
      await insertFieldsRecursive(tx, fieldGroupId, f.subfields, inserted.id, null);
    }
  }
}

/**
 * Resolves the value a location rule compares against.
 */
async function resolveRuleValue(
  rule: { param: string; operator: string; value: string },
  contentItem: { id: string; contentType: { slug: string; id: string }; slug: string; locale: string; status: string },
  userRoles: string[],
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
