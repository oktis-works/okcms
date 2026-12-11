import { createContext, useContext, useEffect, useState } from 'react';
import { useTranslation as useI18nTranslation } from '@/hooks/useTranslation';

interface LocaleContextType {
  locale: string;
  setLocale: (locale: string) => Promise<void>;
  isLoading: boolean;
  translations: Record<string, string>;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export const LOCALES = [
  { code: 'pt-BR', name: 'Português (Brasil)', nativeName: 'Português (Brasil)' },
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es-ES', name: 'Español', nativeName: 'Español' },
  { code: 'fr-FR', name: 'Français', nativeName: 'Français' },
  { code: 'de-DE', name: 'Deutsch', nativeName: 'Deutsch' },
  { code: 'it-IT', name: 'Italiano', nativeName: 'Italiano' },
  { code: 'pt-PT', name: 'Português (Portugal)', nativeName: 'Português (Portugal)' },
  { code: 'ru-RU', name: 'Русский', nativeName: 'Русский' },
  { code: 'zh-CN', name: '中文 (简体)', nativeName: '中文 (简体)' },
  { code: 'ja-JP', name: '日本語', nativeName: '日本語' },
  { code: 'ko-KR', name: '한국어', nativeName: '한국어' },
  { code: 'ar-SA', name: 'العربية', nativeName: 'العربية', rtl: true },
  { code: 'he-IL', name: 'עברית', nativeName: 'עברית', rtl: true },
  { code: 'fa-IR', name: 'فارسی', nativeName: 'فارسی', rtl: true },
];

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState('pt-BR');
  const [isLoading, setIsLoading] = useState(true);
  const { translations, locale: hookLocale, setLocale: hookSetLocale, loadTranslations } = useI18nTranslation();

  const applyLocale = async (newLocale: string) => {
    setIsLoading(true);
    await loadTranslations(newLocale);
    setLocaleState(newLocale);
    try {
      await hookSetLocale(newLocale);
    } catch {
      // The translation context may not be initialised yet; the local state still applies.
    }
    localStorage.setItem('okcms_locale', newLocale);
    document.documentElement.lang = newLocale;
    document.documentElement.dir = LOCALES.find(l => l.code === newLocale)?.rtl ? 'rtl' : 'ltr';
    setIsLoading(false);
  };

  useEffect(() => {
    const stored = localStorage.getItem('okcms_locale') || 'pt-BR';
    void applyLocale(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (hookLocale) setLocaleState(hookLocale);
  }, [hookLocale]);

  const t = (key: string, params?: Record<string, string | number>) => {
    let translation = translations[key] || key;
    if (params) {
      Object.entries(params).forEach(([param, value]) => {
        translation = translation.replace(new RegExp(`{${param}}`, 'g'), String(value));
      });
    }
    return translation;
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale: applyLocale, isLoading, translations, t }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
}
