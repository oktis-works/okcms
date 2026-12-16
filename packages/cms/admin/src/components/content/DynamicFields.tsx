'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/useTranslation';

/**
 * Estrutura de um Field resolvido pelo endpoint /api/v1/field-groups/resolve/:contentId
 * (corte limpo: vêm das tabelas normalizadas, não do JSONB legado).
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

/**
 * Avalia uma condição única de Conditional Logic.
 * Suporta: ==, !=, >, <, >=, <=, contains, not_contains, in, not_in, empty, not_empty
 */
function evaluateCondition(fieldValue: unknown, operator: Operator, conditionValue: unknown): boolean {
  const numField = coerceNumber(fieldValue);
  const numCond = coerceNumber(conditionValue);

  switch (operator) {
    case '==':
      return fieldValue == conditionValue;
    case '!=':
      return fieldValue != conditionValue;
    case '>':
      return numField !== null && numCond !== null && numField > numCond;
    case '<':
      return numField !== null && numCond !== null && numField < numCond;
    case '>=':
      return numField !== null && numCond !== null && numField >= numCond;
    case '<=':
      return numField !== null && numCond !== null && numField <= numCond;
    case 'contains': {
      const str = String(fieldValue ?? '');
      const needle = String(conditionValue ?? '');
      return str.includes(needle);
    }
    case 'not_contains': {
      const str = String(fieldValue ?? '');
      const needle = String(conditionValue ?? '');
      return !str.includes(needle);
    }
    case 'in': {
      const options = toArray(conditionValue);
      return options.some((opt) => opt == fieldValue);
    }
    case 'not_in': {
      const options = toArray(conditionValue);
      return !options.some((opt) => opt == fieldValue);
    }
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
 * Retorna true quando o campo deve ser visível dadas as condições atuais.
 * Toda regra de Conditional Logic deve passar (AND).
 */
function fieldMatchesLogic(field: ResolvedFieldNode, values: Record<string, unknown>): boolean {
  const logic = field.conditionalLogic;
  if (!logic || logic.length === 0) return true;

  return logic.every(({ field: refField, operator, value }) => {
    const refValue = values[refField];
    return evaluateCondition(refValue, operator as Operator, value);
  });
}

/**
 * Coleta recursivamente todos os fieldNames de um grupo (incluindo subfields e layouts).
 */
function collectFieldNames(fields: ResolvedFieldNode[]): string[] {
  const names: string[] = [];
  for (const field of fields) {
    names.push(field.fieldName);
    names.push(...collectFieldNames(field.subfields));
    for (const layout of field.layouts) {
      names.push(...collectFieldNames(layout.fields));
    }
  }
  return names;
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

  // Re-avalia a visibilidade de cada campo sempre que `value` ou os groups mudam
  const visibleFields = useMemo(() => {
    const visible = new Set<string>();
    const groupsList = Array.isArray(groups) ? groups : [];
    for (const group of groupsList) {
      for (const field of group.fields) {
        if (fieldMatchesLogic(field, value)) {
          visible.add(field.fieldName);
        }
      }
    }
    return visible;
  }, [groups, value]);

  if (!contentId || groups.length === 0) return null;

  const setField = (key: string, fieldValue: unknown) => {
    onChange({ ...value, [key]: fieldValue });
  };

  /**
   * Renderiza um único campo (não-container).
   */
  function renderField(field: ResolvedFieldNode): React.ReactElement {
    const current = value[field.fieldName];

    if (field.type === 'boolean' || field.type === 'true_false') {
      return (
        <div key={field.fieldName} className="flex items-center gap-2">
          <Switch
            id={`field-${field.fieldName}`}
            checked={Boolean(current)}
            onCheckedChange={(checked) => setField(field.fieldName, checked)}
          />
          <Label htmlFor={`field-${field.fieldName}`}>{field.name}</Label>
        </div>
      );
    }

    if (field.type === 'select' || field.type === 'radio') {
      return (
        <div key={field.fieldName} className="space-y-2">
          <Label>{field.name}</Label>
          <Select
            value={(current as string) ?? ''}
            onValueChange={(next) => setField(field.fieldName, next)}
          >
            <SelectTrigger>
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

    if (field.type === 'textarea' || field.type === 'wysiwyg') {
      return (
        <div key={field.fieldName} className="space-y-2">
          <Label htmlFor={`field-${field.fieldName}`}>{field.name}</Label>
          <Textarea
            id={`field-${field.fieldName}`}
            rows={(field.config?.rows as number) ?? 4}
            value={(current as string) ?? ''}
            onChange={(event) => setField(field.fieldName, event.target.value)}
            placeholder={field.placeholder ?? undefined}
          />
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    if (field.type === 'checkbox') {
      return (
        <div key={field.fieldName} className="space-y-2">
          <Label className="flex items-center gap-2">
            <Switch
              id={`field-${field.fieldName}`}
              checked={Boolean(current)}
              onCheckedChange={(checked) => setField(field.fieldName, checked)}
            />
            {field.name}
          </Label>
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    return (
      <div key={field.fieldName} className="space-y-2">
        <Label htmlFor={`field-${field.fieldName}`}>{field.name}</Label>
        <Input
          id={`field-${field.fieldName}`}
          type={
            field.type === 'number'
              ? 'number'
              : field.type === 'email'
                ? 'email'
                : 'text'
          }
          value={(current as string | number) ?? ''}
          onChange={(event) =>
            setField(
              field.fieldName,
              field.type === 'number' ? Number(event.target.value) : event.target.value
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

  /**
   * Renderiza um campo Group (subfields aninhados).
   */
  function renderGroupField(field: ResolvedFieldNode): React.ReactElement {
    const visibleSubfields = field.subfields.filter((sf) => fieldMatchesLogic(sf, value));

    return (
      <div key={field.fieldName} className="space-y-4 p-4 border rounded-lg bg-muted/50">
        <div className="flex items-center gap-2 mb-3">
          <Label className="font-semibold text-sm">{field.name}</Label>
          {field.instructions && (
            <span className="text-xs text-muted-foreground italic">{field.instructions}</span>
          )}
        </div>
        {visibleSubfields.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">Nenhum campo visível.</p>
        ) : (
          <div className="space-y-3">
            {visibleSubfields.map((subfield) => renderField(subfield))}
          </div>
        )}
      </div>
    );
  }

  /**
   * Renderiza um campo Repeater (linhas de subfields repetíveis).
   */
  function renderRepeaterField(field: ResolvedFieldNode): React.ReactElement {
    const current = (value[field.fieldName] as Record<string, unknown>[]) || [];
    const minRows = (field.config?.minRows as number) || 0;
    const maxRows = (field.config?.maxRows as number) || 100;
    const buttonLabel = (field.config?.buttonLabel as string) ?? 'Add row';

    const visibleSubfields = field.subfields.filter((sf) => fieldMatchesLogic(sf, value));

    const addRow = () => {
      const newRow: Record<string, unknown> = {};
      for (const sf of visibleSubfields) {
        newRow[sf.fieldName] = undefined;
      }
      setField(field.fieldName, [...current, newRow]);
    };

    const removeRow = (index: number) => {
      const rows = [...current];
      rows.splice(index, 1);
      setField(field.fieldName, rows);
    };

    const updateRow = (rowIndex: number, fieldName: string, fieldValue: unknown) => {
      const rows = [...current];
      rows[rowIndex] = { ...rows[rowIndex], [fieldName]: fieldValue };
      setField(field.fieldName, rows);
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
          {current.map((row: Record<string, unknown>, rowIndex) => (
            <div key={rowIndex} className="border rounded p-3 bg-white/50 mb-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Linha {rowIndex + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeRow(rowIndex)}
                  className="text-xs text-destructive hover:bg-destructive/10 rounded p-1"
                  disabled={current.length <= minRows}
                >
                  Remover
                </button>
              </div>
              <div className="space-y-2">
                {visibleSubfields.map((subfield) => (
                  <div key={subfield.fieldName} className="space-y-1">
                    <Label className="text-xs font-medium">{subfield.name}</Label>
                    <Input
                      id={`repeater-${field.fieldName}-${rowIndex}-${subfield.fieldName}`}
                      type={
                        subfield.type === 'number'
                          ? 'number'
                          : subfield.type === 'email'
                            ? 'email'
                            : 'text'
                      }
                      value={
                        (row[subfield.fieldName] as string | number) ?? ''
                      }
                      onChange={(event) =>
                        updateRow(
                          rowIndex,
                          subfield.fieldName,
                          subfield.type === 'number'
                            ? Number(event.target.value)
                            : event.target.value
                        )
                      }
                      placeholder={subfield.placeholder ?? undefined}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {current.length < maxRows && (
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

  /**
   * Renderiza um único item de layout dentro do Flexible Content.
   */
  function renderFlexibleLayoutItem(
    field: ResolvedFieldNode,
    item: { layout: string; [key: string]: unknown },
    itemIndex: number,
    layout: ResolvedFieldLayout,
    current: Array<{ layout: string; [key: string]: unknown }>,
    minLayouts: number,
    removeLayout: (index: number) => void,
    updateLayout: (layoutIndex: number, layoutName: string, fieldName: string, fieldValue: unknown) => void
  ): React.ReactElement {
    return (
      <div key={itemIndex} className="border rounded p-3 bg-white/50 mb-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground">
            Layout: {layout.label}
          </span>
          <button
            type="button"
            onClick={() => removeLayout(itemIndex)}
            className="text-xs text-destructive hover:bg-destructive/10 rounded p-1"
            disabled={current.length <= minLayouts}
          >
            Remover
          </button>
        </div>
        <div className="space-y-2">
          {layout.fields.map((subfield) => (
            <div key={subfield.fieldName} className="space-y-1">
              <Label className="text-xs font-medium">{subfield.name}</Label>
              <Input
                id={`flex-${field.fieldName}-${itemIndex}-${subfield.fieldName}`}
                type={
                  subfield.type === 'number'
                    ? 'number'
                    : subfield.type === 'email'
                      ? 'email'
                      : 'text'
                }
                value={
                  (item[subfield.fieldName] as string | number) ?? ''
                }
                onChange={(event) =>
                  updateLayout(
                    itemIndex,
                    item.layout,
                    subfield.fieldName,
                    subfield.type === 'number'
                      ? Number(event.target.value)
                      : event.target.value
                  )
                }
                placeholder={subfield.placeholder ?? undefined}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  /**
   * Renderiza um campo Flexible Content (layouts com campos próprios).
   */
  function renderFlexibleContentField(field: ResolvedFieldNode): React.ReactElement {
    const current = (value[field.fieldName] as Array<{ layout: string; [key: string]: unknown }>) || [];
    const minLayouts = (field.config?.minLayouts as number) || 0;
    const maxLayouts = (field.config?.maxLayouts as number) || 100;
    const buttonLabel = (field.config?.buttonLabel as string) ?? 'Add layout';

    const addLayout = (layoutName: string) => {
      const layout = field.layouts.find((l) => l.name === layoutName);
      if (!layout) return;
      const newItem: Record<string, unknown> = { layout: layoutName };
      for (const subfield of layout.fields) {
        newItem[subfield.fieldName] = undefined;
      }
      setField(field.fieldName, [...current, newItem]);
    };

    const removeLayout = (index: number) => {
      const layouts = [...current];
      layouts.splice(index, 1);
      setField(field.fieldName, layouts);
    };

    const updateLayout = (
      layoutIndex: number,
      layoutName: string,
      fieldName: string,
      fieldValue: unknown
    ) => {
      const layouts = [...current];
      layouts[layoutIndex] = { ...layouts[layoutIndex], [fieldName]: fieldValue };
      setField(field.fieldName, layouts);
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
          {current.map((item, itemIndex) => {
            const layout = field.layouts.find((l) => l.name === item.layout);
            if (!layout) return null;
            return renderFlexibleLayoutItem(field, item, itemIndex, layout, current, minLayouts, removeLayout, updateLayout);
          })}
        </div>

        {current.length < maxLayouts && (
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
    );
  }

  /**
   * Renderiza um campo com base no seu tipo.
   */
  function renderFieldByType(field: ResolvedFieldNode): React.ReactElement {
    switch (field.type) {
      case 'group':
        return renderGroupField(field);
      case 'repeater':
        return renderRepeaterField(field);
      case 'flexible_content':
        return renderFlexibleContentField(field);
      default:
        return renderField(field);
    }
  }

  return (
    <>
      {(groups ?? []).map((group) => {
        const visibleFields = group.fields.filter((f) => fieldMatchesLogic(f, value));
        if (visibleFields.length === 0) return null;

        return (
          <Card key={group.id}>
            <CardHeader>
              <CardTitle>{group.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {visibleFields.map((field) => renderFieldByType(field))}
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
