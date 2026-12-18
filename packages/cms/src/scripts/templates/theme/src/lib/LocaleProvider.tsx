import { createContext, useContext, useMemo, ReactNode } from 'react';

interface TranslationMap {
  [key: string]: string;
}

interface LocaleContextType {
  locale: string;
  isRTL: boolean;
  translations: TranslationMap;
  t: (key: string, params?: Record<string, string>) => string;
}

const LocaleContext = createContext<LocaleContextType | null>(null);

export function LocaleProvider({ 
  locale, 
  translations, 
  isRTL = false, 
  children 
}: { 
  locale: string; 
  translations: TranslationMap;
  isRTL?: boolean;
  children: ReactNode;
}) {
  const t = useMemo(() => {
    return (key: string, params?: Record<string, string>) => {
      const keys = key.split('.');
      let value: unknown = translations;
      
      for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
          value = (value as Record<string, unknown>)[k];
        } else {
          return key;
        }
      }

      if (typeof value !== 'string') return key;

      if (params) {
        return Object.entries(params).reduce(
          (str, [k, v]) => str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
          value
        );
      }

      return value;
    };
  }, [translations]);

  const value = useMemo(() => ({
    locale,
    isRTL,
    translations,
    t,
  }), [locale, isRTL, translations, t]);

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useTranslations() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useTranslations must be used within a LocaleProvider');
  }
  return context.t;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
}