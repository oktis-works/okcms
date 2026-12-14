import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface TranslationContextType {
  locale: string;
  translations: Record<string, string>;
  t: (key: string, params?: Record<string, string | number>) => string;
  setLocale: (locale: string) => void;
  loadTranslations: (locale: string) => Promise<void>;
  isLoading: boolean;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

export function TranslationProvider({ children, initialLocale = 'pt-BR' }: { children: ReactNode; initialLocale?: string }) {
  const [locale, setLocale] = useState(initialLocale);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);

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
    setIsLoading(true);
    try {
      const response = await fetch(`/api/v1/i18n/translations/${newLocale}`);
      if (response.ok) {
        // The endpoint answers `{ data: catalog, locale }`.
        const payload = await response.json();
        const catalog = payload.data ?? payload;
        setTranslations(catalog);
      }
    } catch {
      // Ignore errors, fallback to default
    } finally {
      setIsLoading(false);
    }
  };

  // Load initial locale on mount
  useEffect(() => {
    loadTranslations(initialLocale);
  }, [initialLocale]);

  const value = {
    locale,
    translations,
    t,
    setLocale: setLocaleFn,
    loadTranslations,
    isLoading,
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