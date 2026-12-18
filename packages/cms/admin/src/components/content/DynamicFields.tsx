'use client';

import { useMemo, useState, useEffect, type ComponentType } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/useTranslation';
import { getFieldTypeComponent } from '@/lib/component-registry';
import { ImageField } from '@/components/content/field-types/ImageField';
import { GalleryField } from '@/components/content/field-types/GalleryField';
import { RelationshipField } from '@/components/content/field-types/RelationshipField';
import { LinkField } from '@/components/content/field-types/LinkField';
import { FileField } from '@/components/content/field-types/FileField';

/**
 * Structure of a field resolved by /api/v1/field-groups/resolve/:contentId
 * (clean cut: comes from the normalized tables, not the legacy JSONB).
 */
interface ResolvedFieldChoice {
  id: string;
  label: string;
  value: string;
  isDefault: boolean;
  sortOrder: number;
}

interface ResolvedFieldLayout {
  id: string;
  name: string;
  label: string;
  display: string;
  min: number | null;
  max: number | null;
  sortOrder: number;
  fields: ResolvedFieldNode[];
}

interface ResolvedFieldNode {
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

interface ResolvedFieldGroup {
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
}

interface DynamicFieldsProps {
  contentId?: string;
  value: Record<string, unknown>;
  onChange: (meta: Record<string, unknown>) => void;
}

type Operator =
  | '==' | '!=' | '>' | '<' | '>=' | '<='
  | 'eq' | 'neq' | 'gt' | 'lt'
  | 'contains' | 'not_contains' | 'in' | 'not_in'
  | 'empty' | 'not_empty';

function coerceNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

function toArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined) return [];
  return [value];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Evaluates a single Conditional Logic rule.
 */
function evaluateCondition(fieldValue: unknown, operator: Operator, conditionValue: unknown): boolean {
  const numField = coerceNumber(fieldValue);
  const numCond = coerceNumber(conditionValue);

  switch (operator) {
    case '==':
    case 'eq':
      return fieldValue == conditionValue;
    case '!=':
    case 'neq':
      return fieldValue != conditionValue;
    case '>':
    case 'gt':
      return numField !== null && numCond !== null && numField > numCond;
    case '<':
    case 'lt':
      return numField !== null && numCond !== null && numField < numCond;
    case '>=':
      return numField !== null && numCond !== null && numField >= numCond;
    case '<=':
      return numField !== null && numCond !== null && numField <= numCond;
    case 'contains':
      return String(fieldValue ?? '').includes(String(conditionValue ?? ''));
    case 'not_contains':
      return !String(fieldValue ?? '').includes(String(conditionValue ?? ''));
    case 'in':
      return toArray(conditionValue).some((opt) => opt == fieldValue);
    case 'not_in':
      return !toArray(conditionValue).some((opt) => opt == fieldValue);
    case 'empty':
      return (
        fieldValue === null ||
        fieldValue === undefined ||
        fieldValue === '' ||
        (Array.isArray(fieldValue) && fieldValue.length === 0)
      );
    case 'not_empty':
      return !(
        fieldValue === null ||
        fieldValue === undefined ||
        fieldValue === '' ||
        (Array.isArray(fieldValue) && fieldValue.length === 0)
      );
    default:
      return true;
  }
}

/**
 * Returns true when the field must be visible for the values of its scope.
 * All rules must pass (AND).
 */
function fieldMatchesLogic(field: ResolvedFieldNode, scope: Record<string, unknown>): boolean {
  const logic = field.conditionalLogic;
  if (!logic || logic.length === 0) return true;

  return logic.every(({ field: refField, operator, value }) => {
    return evaluateCondition(scope[refField], operator as Operator, value);
  });
}

export function DynamicFields({ contentId, value, onChange }: DynamicFieldsProps) {
  const { t: _t } = useTranslation();
  const { data: groups = [] } = useQuery<ResolvedFieldGroup[]>({
    queryKey: ['content-field-groups', contentId],
    enabled: Boolean(contentId),
    queryFn: async () => {
      const response = await api.get(`/api/v1/field-groups/resolve/${contentId}`);
      return response.data.data ?? [];
    },
  });

  const groupsList = useMemo(() => (Array.isArray(groups) ? groups : []), [groups]);

  // Build per-field taxonomy term queries for fields with loadTerms: true.
  // Each field builder taxonomy field can point to a different taxonomy, so
  // we need one query per field. Results are keyed by fieldName for render.
  const taxonomyFieldEntries = groupsList.flatMap((group) =>
    group.fields
      .filter((f) => f.type === 'taxonomy' && f.config?.loadTerms === true)
      .map((f) => ({ group, field: f })),
  );

  const taxonomyTermQueries = useQueries({
    queries: taxonomyFieldEntries.map(({ field }) => {
      const taxonomyId = String(field.config?.taxonomy ?? '');
      return {
        queryKey: ['taxonomy-terms-field', field.fieldName, taxonomyId],
        enabled: Boolean(contentId) && Boolean(taxonomyId),
        queryFn: async () => {
          const response = await api.get(`/api/v1/taxonomies/${taxonomyId}/terms?limit=100`);
          return (response.data.data ?? []) as Array<{ id: string; name: string; slug: string }>;
        },
      };
    }),
  });

  // Map fieldName -> terms for quick lookup during render.
  const termsByField = new Map<string, Array<{ id: string; name: string; slug: string }>>();
  taxonomyFieldEntries.forEach((entry, i) => {
    const q = taxonomyTermQueries[i];
    if (q.data) termsByField.set(entry.field.fieldName, q.data);
  });

  // Cache de componentes de field type de plugins resolvidos.
  // Valores: Componente | 'loading' | 'failed'
  const [pluginComponents, setPluginComponents] = useState<Record<string, ComponentType<any> | 'loading' | 'failed'>>({});

  // Pré-carrega componentes de plugin para todos os tipos usados nos grupos.
  // O carregamento do bundle é acionado pelo field type, não por slots de plugin.
  useEffect(() => {
    let cancelled = false;
    const typesToLoad = new Set<string>();
    for (const group of groupsList) {
      for (const field of group.fields) {
        // Containers e tipos core são resolvidos internamente; somente tipos
        // desconhecidos (potencialmente de plugins) precisam de bundle.
        if (
          field.type !== 'group' &&
          field.type !== 'repeater' &&
          field.type !== 'flexible_content' &&
          field.type !== 'text' &&
          field.type !== 'textarea' &&
          field.type !== 'number' &&
          field.type !== 'range' &&
          field.type !== 'email' &&
          field.type !== 'url' &&
          field.type !== 'password' &&
          field.type !== 'select' &&
          field.type !== 'radio' &&
          field.type !== 'button_group' &&
          field.type !== 'true_false' &&
          field.type !== 'checkbox' &&
          field.type !== 'checkbox_group' &&
          field.type !== 'multiselect' &&
          field.type !== 'wysiwyg' &&
          field.type !== 'rich_text' &&
          field.type !== 'image' &&
          field.type !== 'gallery' &&
          field.type !== 'relationship' &&
          field.type !== 'post_object' &&
          field.type !== 'taxonomy_term' &&
          field.type !== 'taxonomy' &&
          field.type !== 'link' &&
          field.type !== 'icon_picker' &&
          field.type !== 'file'
        ) {
          typesToLoad.add(field.type);
        }
      }
    }

    void (async () => {
      for (const type of typesToLoad) {
        if (cancelled) return;
        if (pluginComponents[type] !== undefined) continue;
        setPluginComponents((prev) => ({ ...prev, [type]: 'loading' }));
        try {
          const comp = await getFieldTypeComponent(type);
          if (!cancelled) setPluginComponents((prev) => ({ ...prev, [type]: comp ?? 'failed' }));
        } catch {
          if (!cancelled) setPluginComponents((prev) => ({ ...prev, [type]: 'failed' }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [groupsList]);

  if (!contentId || groupsList.length === 0) return null;

  function renderFieldByType(
    field: ResolvedFieldNode,
    scope: Record<string, unknown>,
    updateScope: (key: string, next: unknown) => void,
    idPrefix: string,
  ): React.ReactElement {
    const inputId = `field-${idPrefix}-${field.fieldName}`;
    const current = scope[field.fieldName];

    // Containers -----------------------------------------------------------------
    if (field.type === 'group') {
      const groupScope = isRecord(current) ? current : {};
      const updateGroup = (key: string, next: unknown) => {
        updateScope(field.fieldName, { ...groupScope, [key]: next });
      };
      const visibleSubfields = field.subfields.filter((sf) => fieldMatchesLogic(sf, groupScope));

      return (
        <div key={field.fieldName} className="space-y-4 p-4 border rounded-lg bg-muted/50">
          <div className="flex items-center gap-2 mb-3">
            <Label className="font-semibold text-sm">{field.name}</Label>
            {field.instructions && (
              <span className="text-xs text-muted-foreground italic">{field.instructions}</span>
            )}
          </div>
          {visibleSubfields.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">No visible fields.</p>
          ) : (
            <div className="space-y-3">
              {visibleSubfields.map((subfield) =>
                renderFieldByType(subfield, groupScope, updateGroup, `${idPrefix}-${field.fieldName}`),
              )}
            </div>
          )}
        </div>
      );
    }

    if (field.type === 'repeater') {
      const rows = Array.isArray(current) ? (current as Record<string, unknown>[]) : [];
      const minRows = Number(field.config?.minimumRows ?? field.config?.minRows ?? 0) || 0;
      const maxRows = Number(field.config?.maximumRows ?? field.config?.maxRows ?? 100) || 100;
      const buttonLabel = (field.config?.buttonLabel as string) ?? 'Add row';

      const addRow = () => {
        const newRow: Record<string, unknown> = {};
        for (const sf of field.subfields) newRow[sf.fieldName] = undefined;
        updateScope(field.fieldName, [...rows, newRow]);
      };
      const removeRow = (index: number) => {
        const next = [...rows];
        next.splice(index, 1);
        updateScope(field.fieldName, next);
      };
      const updateRow = (rowIndex: number, key: string, nextValue: unknown) => {
        const next = [...rows];
        next[rowIndex] = { ...next[rowIndex], [key]: nextValue };
        updateScope(field.fieldName, next);
      };

      return (
        <div key={field.fieldName} className="space-y-4 p-4 border rounded-lg bg-muted/50">
          <div className="flex items-center gap-2 mb-3">
            <Label className="font-semibold text-sm">{field.name}</Label>
            {field.instructions && (
              <span className="text-xs text-muted-foreground italic">{field.instructions}</span>
            )}
          </div>
          <div className="space-y-3">
            {rows.map((row, rowIndex) => {
              const visibleSubfields = field.subfields.filter((sf) => fieldMatchesLogic(sf, row));
              return (
                <div key={rowIndex} className="border rounded p-3 bg-white/50 mb-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Row {rowIndex + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeRow(rowIndex)}
                      className="text-xs text-destructive hover:bg-destructive/10 rounded p-1"
                      disabled={rows.length <= minRows}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="space-y-2">
                    {visibleSubfields.map((subfield) =>
                      renderFieldByType(
                        subfield,
                        row,
                        (key, nextValue) => updateRow(rowIndex, key, nextValue),
                        `${idPrefix}-${field.fieldName}-${rowIndex}`,
                      ),
                    )}
                  </div>
                </div>
              );
            })}
            {rows.length < maxRows && (
              <button
                type="button"
                onClick={addRow}
                className="text-xs flex items-center gap-1 text-primary underline underline-offset-4"
              >
                + {buttonLabel}
              </button>
            )}
          </div>
        </div>
      );
    }

    if (field.type === 'flexible_content') {
      const items = Array.isArray(current)
        ? (current as Array<{ layout: string; [key: string]: unknown }>)
        : [];
      const minLayouts = Number(field.config?.minimumLayouts ?? field.config?.minLayouts ?? 0) || 0;
      const maxLayouts = Number(field.config?.maximumLayouts ?? field.config?.maxLayouts ?? 100) || 100;
      const addLayout = (layoutName: string) => {
        const layout = field.layouts.find((l) => l.name === layoutName);
        if (!layout) return;
        const newItem: Record<string, unknown> = { layout: layoutName };
        for (const sf of layout.fields) newItem[sf.fieldName] = undefined;
        updateScope(field.fieldName, [...items, newItem]);
      };
      const removeItem = (index: number) => {
        const next = [...items];
        next.splice(index, 1);
        updateScope(field.fieldName, next);
      };
      const updateItem = (itemIndex: number, key: string, nextValue: unknown) => {
        const next = [...items];
        next[itemIndex] = { ...next[itemIndex], [key]: nextValue };
        updateScope(field.fieldName, next);
      };

      return (
        <div key={field.fieldName} className="space-y-4 p-4 border rounded-lg bg-muted/50">
          <div className="flex items-center gap-2 mb-3">
            <Label className="font-semibold text-sm">{field.name}</Label>
            {field.instructions && (
              <span className="text-xs text-muted-foreground italic">{field.instructions}</span>
            )}
          </div>
          <div className="space-y-3">
            {items.map((item, itemIndex) => {
              const layout = field.layouts.find((l) => l.name === item.layout);
              if (!layout) return null;
              const visibleLayoutFields = layout.fields.filter((sf) => fieldMatchesLogic(sf, item));
              return (
                <div key={itemIndex} className="border rounded p-3 bg-white/50 mb-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Layout: {layout.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(itemIndex)}
                      className="text-xs text-destructive hover:bg-destructive/10 rounded p-1"
                      disabled={items.length <= minLayouts}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="space-y-2">
                    {visibleLayoutFields.map((sf) =>
                      renderFieldByType(
                        sf,
                        item,
                        (key, nextValue) => updateItem(itemIndex, key, nextValue),
                        `${idPrefix}-${field.fieldName}-${itemIndex}`,
                      ),
                    )}
                  </div>
                </div>
              );
            })}
            {items.length < maxLayouts && (
              <div className="flex gap-2">
                {field.layouts.map((layout) => (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() => addLayout(layout.name)}
                    className="text-xs flex items-center gap-1 text-primary underline underline-offset-4"
                  >
                    + {layout.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    // Scalars --------------------------------------------------------------------
    if (field.type === 'true_false' || field.type === 'boolean') {
      return (
        <div key={field.fieldName} className="flex items-center gap-2">
          <Switch
            id={inputId}
            checked={Boolean(current)}
            onCheckedChange={(checked) => updateScope(field.fieldName, checked)}
          />
          <Label htmlFor={inputId}>{field.name}</Label>
        </div>
      );
    }

    if (field.type === 'select' || field.type === 'radio' || field.type === 'button_group') {
      return (
        <div key={field.fieldName} className="space-y-2">
          <Label htmlFor={inputId}>{field.name}</Label>
          <Select
            value={(current as string) ?? ''}
            onValueChange={(next) => updateScope(field.fieldName, next)}
          >
            <SelectTrigger id={inputId}>
              <SelectValue placeholder={field.placeholder ?? 'Select'} />
            </SelectTrigger>
            <SelectContent>
              {field.choices.map((ch) => (
                <SelectItem key={ch.id} value={ch.value}>
                  {ch.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    if (['checkbox', 'checkbox_group', 'multiselect'].includes(field.type)) {
      const selected = Array.isArray(current) ? current : [];
      const hasChoices = field.choices.length > 0;

      if (!hasChoices) {
        return (
          <div key={field.fieldName} className="space-y-2">
            <Label className="flex items-center gap-2">
              <Switch
                id={inputId}
                checked={Boolean(current)}
                onCheckedChange={(checked) => updateScope(field.fieldName, checked)}
              />
              {field.name}
            </Label>
            {field.instructions && (
              <p className="text-xs text-muted-foreground">{field.instructions}</p>
            )}
          </div>
        );
      }

      const toggle = (choiceValue: string, checked: boolean) => {
        const next = checked
          ? Array.from(new Set([...selected, choiceValue]))
          : selected.filter((v) => v !== choiceValue);
        updateScope(field.fieldName, next);
      };

      return (
        <div key={field.fieldName} className="space-y-2">
          <Label>{field.name}</Label>
          <div className="space-y-1.5">
            {field.choices.map((ch) => (
              <label key={ch.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={selected.includes(ch.value)}
                  onCheckedChange={(checked) => toggle(ch.value, checked === true)}
                />
                {ch.label}
              </label>
            ))}
          </div>
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    if (['textarea', 'wysiwyg', 'rich_text'].includes(field.type)) {
      return (
        <div key={field.fieldName} className="space-y-2">
          <Label htmlFor={inputId}>{field.name}</Label>
          <Textarea
            id={inputId}
            rows={(field.config?.rows as number) ?? 4}
            value={(current as string) ?? ''}
            onChange={(event) => updateScope(field.fieldName, event.target.value)}
            placeholder={field.placeholder ?? undefined}
          />
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    // ------------------------------------------------------------------
    // Core field types with dedicated editors (no plugin bundle needed).
    // ------------------------------------------------------------------
    if (field.type === 'image') {
      return (
        <ImageField
          key={field.fieldName}
          fieldName={field.fieldName}
          label={field.name}
          value={current}
          config={field.config}
          onChange={(next) => updateScope(field.fieldName, next)}
          required={field.isRequired}
          disabled={false}
        />
      );
    }

    if (field.type === 'gallery') {
      return (
        <GalleryField
          key={field.fieldName}
          fieldName={field.fieldName}
          label={field.name}
          value={current}
          config={field.config}
          onChange={(next) => updateScope(field.fieldName, next)}
          required={field.isRequired}
          disabled={false}
        />
      );
    }

    if (field.type === 'relationship' || field.type === 'post_object') {
      return (
        <RelationshipField
          key={field.fieldName}
          fieldName={field.fieldName}
          label={field.name}
          value={current}
          config={field.config}
          onChange={(next) => updateScope(field.fieldName, next)}
          required={field.isRequired}
          disabled={false}
        />
      );
    }

    if (field.type === 'taxonomy_term' || field.type === 'taxonomy') {
      const loadTerms = field.config?.loadTerms === true;
      const multiple = field.config?.multiple === true;
      const currentIds = Array.isArray(current)
        ? current.filter((v) => typeof v === 'string' && v !== '')
        : typeof current === 'string' && current !== ''
          ? [current]
          : [];
      const terms = loadTerms ? (termsByField.get(field.fieldName) ?? []) : [];

      return (
        <div key={field.fieldName} className="space-y-2">
          <Label htmlFor={inputId}>{field.name}</Label>

          {loadTerms ? (
            multiple ? (
              <div className="space-y-1">
                {terms.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{_t('taxonomies.noTerms')}</p>
                ) : (
                  terms.map((term) => (
                    <label
                      key={term.id}
                      className="flex items-center gap-2 text-sm cursor-pointer"
                    >
                      <Checkbox
                        id={`${inputId}-${term.id}`}
                        checked={currentIds.includes(term.id)}
                        onCheckedChange={(checked) => {
                          const next = checked
                            ? Array.from(new Set([...currentIds, term.id]))
                            : currentIds.filter((cid) => cid !== term.id);
                          updateScope(field.fieldName, next);
                        }}
                      />
                      <span className="text-sm">{term.name}</span>
                    </label>
                  ))
                )}
              </div>
            ) : (
              <Select
                value={currentIds[0] ?? ''}
                onValueChange={(next) =>
                  updateScope(field.fieldName, next ? [next] : [])
                }
              >
                <SelectTrigger id={inputId}>
                  <SelectValue placeholder={field.placeholder ?? 'Select a term…'} />
                </SelectTrigger>
                <SelectContent>
                  {terms.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )
          ) : (
            // Fallback for loadTerms: false — raw text input (legacy behavior).
            <input
              id={inputId}
              type="text"
              className="w-full border rounded p-2 text-sm"
              value={currentIds.join(', ')}
              onChange={(event) => {
                const raw = event.target.value;
                const next = raw.split(',').map((s) => s.trim()).filter(Boolean);
                updateScope(field.fieldName, multiple ? next : next[0] ?? '');
              }}
              placeholder={field.placeholder ?? 'term id or slug…'}
            />
          )}

          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    if (field.type === 'link') {
      return (
        <LinkField
          key={field.fieldName}
          fieldName={field.fieldName}
          label={field.name}
          value={current}
          config={field.config}
          onChange={(next) => updateScope(field.fieldName, next)}
          required={field.isRequired}
          disabled={false}
        />
      );
    }

    if (field.type === 'file') {
      return (
        <FileField
          key={field.fieldName}
          fieldName={field.fieldName}
          label={field.name}
          value={current}
          config={field.config}
          onChange={(next) => updateScope(field.fieldName, next)}
          required={field.isRequired}
          disabled={false}
        />
      );
    }

    if (field.type === 'icon_picker') {
      return (
        <div key={field.fieldName} className="space-y-2">
          <Label htmlFor={inputId}>{field.name}</Label>
          <Input
            id={inputId}
            type="text"
            value={(current as string) ?? ''}
            onChange={(event) => updateScope(field.fieldName, event.target.value)}
            placeholder={field.placeholder ?? 'icon name…'}
          />
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    // ------------------------------------------------------------------
    // Plugin field type: resolve and render the component registered by
    // the plugin. Bundle loading is triggered by the field type, not by
    // plugin slots. Bundle absence → controlled error UI (never a silent
    // generic input).
    //
    // Types that are not plugins (core scalars like text/number/email/etc.)
    // fall through to the generic <Input> below, preserving the original
    // fallback behaviour.
    // ------------------------------------------------------------------
    const resolvedStatus = pluginComponents[field.type];
    if (resolvedStatus === 'loading') {
      return (
        <div key={field.fieldName} className="space-y-2 p-3 border rounded-lg bg-muted/50 text-center text-xs text-muted-foreground">
          Carregando componente de campo…
        </div>
      );
    }
    if (resolvedStatus === 'failed') {
      return (
        <div key={field.fieldName} className="space-y-2 p-3 border border-dashed rounded-lg bg-destructive/10 text-center text-xs text-destructive">
          Não foi possível carregar o componente do campo “{field.type}”. O valor salvo foi preservado.
        </div>
      );
    }

    const PluginField = pluginComponents[field.type] as ComponentType<any> | undefined;
    if (PluginField) {
      return (
        <PluginField
          key={field.fieldName}
          value={current}
          config={field.config}
          onChange={(next: unknown) => updateScope(field.fieldName, next)}
          required={field.isRequired}
          disabled={false}
          error={undefined}
        />
      );
    }

    // Fallback controlado: tipo desconhecido sem componente de plugin.
    // Renderiza o input genérico original (mesmo comportamento de antes).
    return (
      <div key={field.fieldName} className="space-y-2">
        <Label htmlFor={inputId}>{field.name}</Label>
        <Input
          id={inputId}
          type={
            field.type === 'number'
              ? 'number'
              : field.type === 'email'
                ? 'email'
                : field.type === 'password'
                  ? 'password'
                  : field.type === 'url'
                    ? 'url'
                    : 'text'
          }
          value={(current as string | number) ?? ''}
          onChange={(event) =>
            updateScope(
              field.fieldName,
              field.type === 'number' ? Number(event.target.value) : event.target.value,
            )
          }
          placeholder={field.placeholder ?? undefined}
        />
        {field.instructions && (
          <p className="text-xs text-muted-foreground">{field.instructions}</p>
        )}
      </div>
    );
  }

  return (
    <>
      {groupsList.map((group) => {
        const groupValue = isRecord(value[group.key]) ? value[group.key] as Record<string, unknown> : {};
        const updateGroup = (key: string, nextValue: unknown) => {
          onChange({ ...value, [group.key]: { ...groupValue, [key]: nextValue } });
        };
        const visibleFields = group.fields.filter((f) => fieldMatchesLogic(f, groupValue));
        if (visibleFields.length === 0) return null;

        return (
          <Card key={group.id}>
            <CardHeader>
              <CardTitle>{group.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {visibleFields.map((field) =>
                renderFieldByType(field, groupValue, updateGroup, group.key),
              )}
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
