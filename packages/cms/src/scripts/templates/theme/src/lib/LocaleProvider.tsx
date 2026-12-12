import { createContext, useContext, useState } from 'react';

interface LocaleContextType {
  locale: string;
  translations: Record<string, string>;
  setLocale: (locale: string) => void;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export function LocaleProvider({ locale, translations, children }: { locale: string; translations: Record<string, string>; children: React.ReactNode }) {
  const [currentLocale, setCurrentLocale] = useState(locale);

  const setLocaleFn = (newLocale: string) => {
    setCurrentLocale(newLocale);
  };

  return (
    <LocaleContext.Provider value={{ locale: currentLocale, translations, setLocale: setLocaleFn }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
