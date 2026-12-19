import { createContext, useContext, useMemo, ReactNode } from 'react';
import { createTranslator } from '@oktis-works/okcms/theme-sdk';

interface LocaleContextType {
  locale: string;
  isRTL: boolean;
  translations: Record<string, string>;
  t: (key: string, params?: Record<string, string>) => string;
}

const LocaleContext = createContext<LocaleContextType | null>(null);

export function LocaleProvider({
  children,
  locale,
  translations,
  isRTL = false,
  defaultNamespace,
}: {
  children: ReactNode;
  locale: string;
  translations: Record<string, string>;
  isRTL?: boolean;
  defaultNamespace?: string;
}) {
  const t = useMemo(
    () => createTranslator(translations, locale, defaultNamespace),
    [translations, locale, defaultNamespace]
  );
  const value = useMemo(() => ({ locale, isRTL, translations, t }), [locale, isRTL, translations, t]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useTranslations() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useTranslations must be used within a LocaleProvider');
  return context.t;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used within a LocaleProvider');
  return context;
}
