import { createContext, useContext, useState, ReactNode } from 'react';
import { setTranslationCatalog } from '@/lib/translate';

interface TranslationContextType {
  locale: string;
  translations: Record<string, string>;
  t: (key: string, params?: Record<string, string | number>) => string;
  setLocale: (locale: string) => void;
  loadTranslations: (locale: string) => Promise<void>;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

export function TranslationProvider({ children, initialLocale = 'pt-BR' }: { children: ReactNode; initialLocale?: string }) {
  const [locale, setLocale] = useState(initialLocale);
  const [translations, setTranslations] = useState<Record<string, string>>({});

  const t = (key: string, params?: Record<string, string | number>): string => {
    let translation = translations[key] || key;
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        translation = translation.replace(new RegExp(`{${key}}`, 'g'), String(value));
      });
    }
    return translation;
  };

  const setLocaleFn = (newLocale: string) => {
    setLocale(newLocale);
    loadTranslations(newLocale);
  };

  const loadTranslations = async (newLocale: string) => {
    try {
      const response = await fetch(`/api/v1/i18n/translations/${newLocale}`);
      if (response.ok) {
        // The endpoint answers `{ data: catalog, locale }`.
        const payload = await response.json();
        const catalog = payload.data ?? payload;
        setTranslations(catalog);
        setTranslationCatalog(catalog);
      }
    } catch {
      // Ignore errors, fallback to default
    }
  };

  const value = {
    locale,
    translations,
    t,
    setLocale: setLocaleFn,
    loadTranslations,
  };

  return (
    <TranslationContext.Provider value={value}>
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (!context) throw new Error('useTranslation must be used within a TranslationProvider');
  return context;
}

export function useCurrentLocale() {
  const { locale } = useTranslation();
  return locale;
}