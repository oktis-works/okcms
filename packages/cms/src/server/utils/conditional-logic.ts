import { z } from 'zod';

export const conditionalLogicSchema = z.object({
  field: z.string().min(1),
  operator: z.enum([
    '==', '!=', '>', '<', '>=', '<=',
    'contains', 'not_contains', 'in', 'not_in', 'empty', 'not_empty',
  ]),
  value: z.unknown(),
});

export type ConditionalLogic = z.infer<typeof conditionalLogicSchema>;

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
 * Avalia uma condição de conditional logic no servidor.
 * Usado para validar/submeter dados de conteúdo antes de salvar.
 */
export function evaluateCondition(fieldValue: unknown, operator: string, conditionValue: unknown): boolean {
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
 * Valida que um conjunto de valores de campos satisfaz toda a conditionalLogic declarada.
 * Retorna true quando todas as regras são satisfeitas (AND entre regras).
 */
export function validateConditionalLogic(
  logic: ConditionalLogic[] | undefined | null,
  values: Record<string, unknown>
): boolean {
  if (!logic || logic.length === 0) return true;

  return logic.every(({ field, operator, value }) => {
    const fieldValue = values[field];
    return evaluateCondition(fieldValue, operator, value);
  });
}
