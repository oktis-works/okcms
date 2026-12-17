import { useMemo } from 'react';

export interface ConditionalRule {
  field: string;
  operator: '==' | '!=' | '>' | '<' | 'contains' | 'in' | 'empty';
  value: unknown;
}

export interface ConditionalLogicProps {
  rules: ConditionalRule[];
  formValues: Record<string, unknown>;
  children: React.ReactNode;
}

/**
 * Evaluates conditional logic rules against current form values and
 * conditionally renders children. Used to show/hide fields based on
 * values of other fields in the editor.
 */
export function ConditionalLogic({ rules, formValues, children }: ConditionalLogicProps): React.ReactNode {
  const show = useMemo(() => {
    if (!rules || rules.length === 0) return true;

    // All rules in a group must match (AND logic)
    return rules.every((rule) => {
      const fieldValue = formValues[rule.field];

      switch (rule.operator) {
        case '==':
          return fieldValue === rule.value;
        case '!=':
          return fieldValue !== rule.value;
        case '>':
          return Number(fieldValue) > Number(rule.value);
        case '<':
          return Number(fieldValue) < Number(rule.value);
        case 'contains': {
          const str = String(fieldValue ?? '');
          const search = String(rule.value ?? '');
          return str.includes(search);
        }
        case 'in': {
          const list = Array.isArray(rule.value) ? rule.value : [rule.value];
          return list.includes(fieldValue);
        }
        case 'empty':
          return fieldValue === undefined || fieldValue === null || fieldValue === '';
        default:
          return true;
      }
    });
  }, [rules, formValues]);

  if (!show) return null;
  return children;
}
