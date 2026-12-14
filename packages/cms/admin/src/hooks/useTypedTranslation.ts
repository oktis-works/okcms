import { useMemo } from 'react';
import { useTranslation } from './useTranslation';

/**
 * Hook that returns a memoized translation function with proper TypeScript typing.
 * This works around TypeScript 7.x scope issues with context hook variables.
 */
export function useTypedTranslation() {
  const { t } = useTranslation();
  // Use useMemo to create a stable reference that TypeScript can track across scopes
  // The explicit return type helps TypeScript understand this is a callable function
  return useMemo(() => ((key: string, params?: Record<string, string | number>) => t(key, params)) as (key: string, params?: Record<string, string | number>) => string, [t]);
}
