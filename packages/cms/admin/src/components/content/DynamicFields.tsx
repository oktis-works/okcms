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

interface ChoiceDefinition {
  id: string;
  label: string;
  value: string;
  isDefault: boolean;
  sortOrder: number;
}

interface LayoutDefinition {
  id: string;
  name: string;
  label: string;
  display: string;
  min?: number;
  max?: number;
  sortOrder: number;
  fields: FieldDefinition[];
}

interface FieldDefinition {
  fieldKey: string;
  fieldName: string;
  fieldType: string;
  label: string;
  instructions?: string;
  required?: boolean;
  config?: {
    placeholder?: string;
    rows?: number;
    choices?: Record<string, string>;
  };
  choices?: ChoiceDefinition[];
  subfields?: FieldDefinition[];
  layouts?: LayoutDefinition[];
  conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
}

interface FieldGroup {
  id: string;
  name: string;
  key: string;
  fields: FieldDefinition[];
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
 * Evaluates a single conditional logic condition.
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
 * Returns true when the field should be visible given the current values.
 * Every conditionalLogic rule must pass (AND).
 */
function fieldMatchesLogic(field: FieldDefinition, values: Record<string, unknown>): boolean {
  const logic = field.conditionalLogic;
  if (!logic || logic.length === 0) return true;

  return logic.every(({ field: refField, operator, value }) => {
    const refValue = values[refField];
    return evaluateCondition(refValue, operator as Operator, value);
  });
}

export function DynamicFields({ contentId, value, onChange }: DynamicFieldsProps) {
  const { t: _t } = useTranslation();
  const { data: groups = [] } = useQuery<FieldGroup[]>({
    queryKey: ['content-field-groups', contentId],
    enabled: Boolean(contentId),
    queryFn: async () => {
      const response = await api.get(`/api/v1/field-groups/resolve/${contentId}`);
      return response.data.data ?? [];
    },
  });

  if (!contentId || groups.length === 0) return null;

  // Re-avalia a visibilidade de cada campo sempre que `value` ou os groups mudam
  const visibleFields = useMemo(() => {
    const visible = new Set<string>();
    const collect = (fields: FieldDefinition[], vals: Record<string, unknown>) => {
      for (const field of fields) {
        if (fieldMatchesLogic(field, vals)) {
          visible.add(field.fieldKey);
          if (field.subfields) collect(field.subfields, vals);
          if (field.layouts) {
            for (const layout of field.layouts) collect(layout.fields, vals);
          }
        }
      }
    };
    for (const group of groups) collect(group.fields, value);
    return visible;
  }, [groups, value]);

  const setField = (key: string, fieldValue: unknown) => {
    onChange({ ...value, [key]: fieldValue });
  };

  const setNestedField = (path: string[], fieldValue: unknown) => {
    onChange(updateNested(value, path, fieldValue));
  };

  function updateNested(obj: Record<string, unknown>, path: string[], val: unknown): Record<string, unknown> {
    if (path.length === 1) return { ...obj, [path[0]]: val };
    const [head, ...rest] = path;
    return { ...obj, [head]: updateNested(obj[head] as Record<string, unknown>, rest, val) };
  }

  function renderChoices(field: FieldDefinition, current: unknown) {
    const choices = field.choices ?? [];
    const multiple = field.fieldType === 'multiselect' || field.fieldType === 'checkbox_group';

    if (multiple && Array.isArray(current)) {
      return (
        <div key={field.fieldKey} className="space-y-2">
          <Label>{field.label}</Label>
          <div className="space-y-1">
            {choices.map((c) => {
              const isSelected = current.includes(c.value);
              return (
                <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...current, c.value]
                        : (current as string[]).filter((v) => v !== c.value);
                      setField(field.fieldKey, next);
                    }}
                  />
                  {c.label}
                </label>
              );
            })}
          </div>
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    return (
      <div key={field.fieldKey} className="space-y-2">
        <Label>{field.label}</Label>
        <Select
          value={(current as string) ?? ''}
          onValueChange={(next) => setField(field.fieldKey, next)}
        >
          <SelectTrigger>
            <SelectValue placeholder={field.config?.placeholder ?? 'Select'} />
          </SelectTrigger>
          <SelectContent>
            {choices.map((c) => (
              <SelectItem key={c.id} value={c.value}>
                {c.label}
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

  function renderSubfields(field: FieldDefinition, current: unknown) {
    const subfields = field.subfields ?? [];
    const groupValue = (current as Record<string, unknown>) || {};

    return (
      <div key={field.fieldKey} className="space-y-2 border rounded p-3 bg-muted/50">
        <Label className="font-medium">{field.label}</Label>
        <div className="space-y-3">
          {subfields.map((sf) => {
            const sfCurrent = groupValue[sf.fieldName];
            return renderField(sf, sfCurrent, [...(field.fieldKey ? [field.fieldKey] : []), sf.fieldName]);
          })}
        </div>
        {field.instructions && (
          <p className="text-xs text-muted-foreground">{field.instructions}</p>
        )}
      </div>
    );
  }

  function renderLayouts(field: FieldDefinition, current: unknown) {
    const layouts = field.layouts ?? [];
    const flexValue = (current as Array<{ layout: string; [key: string]: unknown }>) || [];

    return (
      <div key={field.fieldKey} className="space-y-2 border rounded p-3 bg-muted/50">
        <Label className="font-medium">{field.label}</Label>
        <div className="space-y-3">
          {flexValue.map((item, idx) => {
            const layout = layouts.find((l) => l.name === item.layout);
            if (!layout) return null;
            return (
              <div key={idx} className="border rounded p-2">
                <div className="font-medium mb-2">{layout.label}</div>
                <div className="space-y-2">
                  {layout.fields.map((lf) => {
                    const lfCurrent = item[lf.fieldName];
                    return renderField(lf, lfCurrent, [...(field.fieldKey ? [field.fieldKey] : []), `layouts_${idx}`, lf.fieldName]);
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {field.instructions && (
          <p className="text-xs text-muted-foreground">{field.instructions}</p>
        )}
      </div>
    );
  }

  function renderField(field: FieldDefinition, current: unknown, path: string[] = [field.fieldKey]) {
    // Container fields
    if (field.fieldType === 'group' || field.fieldType === 'repeater') {
      if (field.fieldType === 'repeater') {
        const rows = (current as unknown[]) || [];
        return (
          <div key={field.fieldKey} className="space-y-2 border rounded p-3 bg-muted/50">
            <Label className="font-medium">{field.label}</Label>
            <div className="space-y-3">
              {rows.map((row, rowIdx) => {
                const rowFields = field.subfields ?? [];
                return (
                  <div key={rowIdx} className="border p-2 bg-muted">
                    <div className="space-y-2">
                      {rowFields.map((sf) => {
                        const sfCurrent = (row as Record<string, unknown>)[sf.fieldName];
                        return renderField(
                          sf,
                          sfCurrent,
                          [...path, `row_${rowIdx}`, sf.fieldName]
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            {field.instructions && (
              <p className="text-xs text-muted-foreground">{field.instructions}</p>
            )}
          </div>
        );
      }
      return renderSubfields(field, current);
    }

    if (field.fieldType === 'flexible_content') {
      return renderLayouts(field, current);
    }

    if (field.fieldType === 'boolean' || field.fieldType === 'true_false') {
      return (
        <div key={field.fieldKey} className="flex items-center gap-2">
          <Switch
            id={`field-${path.join('-')}`}
            checked={Boolean(current)}
            onCheckedChange={(checked) => setNestedField(path, checked)}
          />
          <Label htmlFor={`field-${path.join('-')}`}>{field.label}</Label>
        </div>
      );
    }

    if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group'].includes(field.fieldType)) {
      return renderChoices(field, current);
    }

    if (field.fieldType === 'textarea' || field.fieldType === 'wysiwyg') {
      return (
        <div key={field.fieldKey} className="space-y-2">
          <Label htmlFor={`field-${path.join('-')}`}>{field.label}</Label>
          <Textarea
            id={`field-${path.join('-')}`}
            rows={field.config?.rows ?? 4}
            value={(current as string) ?? ''}
            onChange={(event) => setNestedField(path, event.target.value)}
            placeholder={field.config?.placeholder}
          />
          {field.instructions && (
            <p className="text-xs text-muted-foreground">{field.instructions}</p>
          )}
        </div>
      );
    }

    return (
      <div key={field.fieldKey} className="space-y-2">
        <Label htmlFor={`field-${path.join('-')}`}>{field.label}</Label>
        <Input
          id={`field-${path.join('-')}`}
          type={field.fieldType === 'number' ? 'number' : field.fieldType === 'email' ? 'email' : 'text'}
          value={(current as string | number) ?? ''}
          onChange={(event) =>
            setNestedField(
              path,
              field.fieldType === 'number' ? Number(event.target.value) : event.target.value
            )
          }
          placeholder={field.config?.placeholder}
        />
        {field.instructions && (
          <p className="text-xs text-muted-foreground">{field.instructions}</p>
        )}
      </div>
    );
  }

  return (
    <>
      {groups.map((group) => {
        const visibleFieldsInGroup = group.fields.filter((f) => visibleFields.has(f.fieldKey));
        if (visibleFieldsInGroup.length === 0) return null;

        return (
          <Card key={group.id}>
            <CardHeader>
              <CardTitle>{group.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {visibleFieldsInGroup.map((field) => {
                return renderField(field, value[field.fieldKey]);
              })}
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
