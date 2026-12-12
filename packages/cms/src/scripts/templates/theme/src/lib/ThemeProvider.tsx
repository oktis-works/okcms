import { createContext, useContext, useMemo } from 'react';

interface ThemeSettings {
  primaryColor?: string;
  showSidebar?: boolean;
}

const ThemeContext = createContext<ThemeSettings | null>(null);

export function ThemeProvider({ settings, children }: { settings: ThemeSettings; children: React.ReactNode }) {
  const value = useMemo(() => settings, [settings]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeSettings() {
  return useContext(ThemeContext);
}
