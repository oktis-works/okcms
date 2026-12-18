import { createContext, useContext, useMemo, ReactNode } from 'react';

interface ThemeSettings {
  primaryColor: string;
  fontFamily: string;
  showSidebar: boolean;
  postsPerPage: number;
}

const defaults: ThemeSettings = {
  primaryColor: '#2563eb',
  fontFamily: 'inter',
  showSidebar: true,
  postsPerPage: 10,
};

const ThemeContext = createContext<ThemeSettings | null>(null);

export function ThemeProvider({
  settings,
  children,
}: {
  settings?: Record<string, unknown>;
  children: ReactNode;
}) {
  const value = useMemo<ThemeSettings>(
    () => ({
      primaryColor:
        typeof settings?.primaryColor === 'string' ? settings.primaryColor : defaults.primaryColor,
      fontFamily:
        typeof settings?.fontFamily === 'string' ? settings.fontFamily : defaults.fontFamily,
      showSidebar:
        typeof settings?.showSidebar === 'boolean' ? settings.showSidebar : defaults.showSidebar,
      postsPerPage:
        typeof settings?.postsPerPage === 'number' ? settings.postsPerPage : defaults.postsPerPage,
    }),
    [settings]
  );

  // Apply CSS variables
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--color-primary', value.primaryColor);
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeSettings() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeSettings must be used within a ThemeProvider');
  }
  return context;
}
