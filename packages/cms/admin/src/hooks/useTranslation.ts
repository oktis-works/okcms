import { useCallback, useMemo } from 'react';
import { useTranslation as useBaseTranslation } from './translation-context';
import type { LocaleKey } from '../i18n/keys.generated';

/**
 * Returns a translation API with methods that TypeScript can track in nested scopes.
 * Solves the TypeScript 7.x context hook scope limitation by returning an object
 * with bound methods instead of a raw function from context.
 */
export function useTranslation(): {
  t: (
    key: LocaleKey | (string & {}),
    params?: Record<string, string | number> | string
  ) => string;
  tp: (key: LocaleKey | (string & {}), count: number, params?: Record<string, string | number>) => string;
  locale: string;
  translations: Record<string, string>;
  setLocale: (locale: string) => Promise<void>;
  loadTranslations: (locale: string) => Promise<void>;
  isLoading: boolean;
} {
  const { t, locale, translations, setLocale, loadTranslations, isLoading } = useBaseTranslation();

  // Create stable, bound methods that TypeScript tracks in callbacks
  const translate = useCallback(
    (key: LocaleKey | (string & {}), params?: Record<string, string | number> | string) =>
      t(key, params),
    [t]
  );

  const translatePlural = useCallback(
    (key: LocaleKey | (string & {}), count: number, params?: Record<string, string | number>) => {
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