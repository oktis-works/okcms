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
    for (const group of groups) {
      for (const field of group.fields) {
        if (fieldMatchesLogic(field, value)) {
          visible.add(field.fieldKey);
        }
      }
    }
    return visible;
  }, [groups, value]);

  const setField = (key: string, fieldValue: unknown) => {
    onChange({ ...value, [key]: fieldValue });
  };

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
                const current = value[field.fieldKey];

                if (field.fieldType === 'boolean' || field.fieldType === 'true_false') {
                  return (
                    <div key={field.fieldKey} className="flex items-center gap-2">
                      <Switch
                        id={`field-${field.fieldKey}`}
                        checked={Boolean(current)}
                        onCheckedChange={(checked) => setField(field.fieldKey, checked)}
                      />
                      <Label htmlFor={`field-${field.fieldKey}`}>{field.label}</Label>
                    </div>
                  );
                }

                if (field.fieldType === 'select' || field.fieldType === 'radio') {
                  const choices = field.config?.choices ?? {};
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
                          {Object.entries(choices).map(([choiceValue, choiceLabel]) => (
                            <SelectItem key={choiceValue} value={choiceValue}>
                              {choiceLabel}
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

                if (field.fieldType === 'textarea' || field.fieldType === 'wysiwyg') {
                  return (
                    <div key={field.fieldKey} className="space-y-2">
                      <Label htmlFor={`field-${field.fieldKey}`}>{field.label}</Label>
                      <Textarea
                        id={`field-${field.fieldKey}`}
                        rows={field.config?.rows ?? 4}
                        value={(current as string) ?? ''}
                        onChange={(event) => setField(field.fieldKey, event.target.value)}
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
                    <Label htmlFor={`field-${field.fieldKey}`}>{field.label}</Label>
                    <Input
                      id={`field-${field.fieldKey}`}
                      type={field.fieldType === 'number' ? 'number' : field.fieldType === 'email' ? 'email' : 'text'}
                      value={(current as string | number) ?? ''}
                      onChange={(event) =>
                        setField(
                          field.fieldKey,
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
              })}
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
