import { createContext, useContext, useMemo, ReactNode } from 'react';

interface ThemeSettings {
  primaryColor: string;
  fontFamily: string;
  showSidebar: boolean;
  postsPerPage: number;
}

const ThemeContext = createContext<ThemeSettings | null>(null);

export function ThemeProvider({ 
  settings, 
  children 
}: { 
  settings: ThemeSettings; 
  children: ReactNode 
}) {
  const value = useMemo(() => settings, [settings]);

  // Apply CSS variables
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--color-primary', value.primaryColor);
  }

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeSettings() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeSettings must be used within a ThemeProvider');
  }
  return context;
}