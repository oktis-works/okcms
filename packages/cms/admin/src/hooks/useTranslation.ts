import { useCallback, useMemo } from 'react';
import { useTranslation as useBaseTranslation } from './translation-context';

/**
 * Returns a translation API with methods that TypeScript can track in nested scopes.
 * Solves the TypeScript 7.x context hook scope limitation by returning an object
 * with bound methods instead of a raw function from context.
 */
export function useTranslation(): {
  t: (key: string, params?: Record<string, string | number>) => string;
  tp: (key: string, count: number, params?: Record<string, string | number>) => string;
  locale: string;
  translations: Record<string, string>;
  setLocale: (locale: string) => void;
  loadTranslations: (locale: string) => Promise<void>;
  isLoading: boolean;
} {
  const { t, locale, translations, setLocale, loadTranslations, isLoading } = useBaseTranslation();

  // Create stable, bound methods that TypeScript tracks in callbacks
  const translate = useCallback(
    (key: string, params?: Record<string, string | number>) => t(key, params),
    [t]
  );

  const translatePlural = useCallback(
    (key: string, count: number, params?: Record<string, string | number>) => {
      // Pluralization logic if needed
      return t(key, { ...params, count });
    },
    [t]
  );

  // Return object with methods - TypeScript tracks property access in nested scopes
  return useMemo(
    () => ({
      t: translate,
      tp: translatePlural,
      locale,
      translations,
      setLocale,
      loadTranslations,
      isLoading,
    }),
    [translate, translatePlural, locale, translations, setLocale, loadTranslations, isLoading]
  );
}

// Type for the returned API
export type TranslationAPI = ReturnType<typeof useTranslation>;