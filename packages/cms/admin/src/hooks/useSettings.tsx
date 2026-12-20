import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { configureDateTime } from '@/lib/datetime';

interface Settings {
  site_title: string;
  site_tagline: string;
  site_url: string;
  admin_email: string;
  timezone: string;
  date_format: string;
  time_format: string;
  posts_per_page: number;
  active_theme: string;
  [key: string]: unknown;
}

const DEFAULT_SETTINGS: Settings = {
  site_title: '',
  site_tagline: '',
  site_url: '',
  admin_email: '',
  timezone: 'UTC',
  date_format: 'DD/MM/YYYY',
  time_format: 'HH:mm',
  posts_per_page: 10,
  active_theme: 'default',
};

interface SettingsContextType {
  settings: Settings;
  loading: boolean;
  error: Error | null;
  refreshSettings: () => Promise<void>;
  setSetting: (key: string, value: unknown) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { t: _t } = useTranslation();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/v1/settings/groups/public', { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to fetch settings');
      const data = await response.json();
      const settingsObj: Settings = { ...DEFAULT_SETTINGS };
      data.data?.forEach((item: { optionKey: string; optionValue: unknown }) => {
        settingsObj[item.optionKey] = item.optionValue;
      });
      setSettings(settingsObj);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  };

  // Push the datetime trio into the configured engine whenever settings change,
  // so admin dates render in the configured timezone/format without a reload.
  useEffect(() => {
    const { timezone, date_format, time_format } = settings;
    if (
      typeof timezone === 'string' &&
      typeof date_format === 'string' &&
      typeof time_format === 'string'
    ) {
      configureDateTime({ timezone, dateFormat: date_format, timeFormat: time_format });
    }
  }, [settings]);

  useEffect(() => {
    fetchSettings();
  }, []);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        error,
        refreshSettings: fetchSettings,
        setSetting: (key, value) => setSettings((prev) => ({ ...prev, [key]: value })),
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used within a SettingsProvider');
  return context;
}

export function useSiteSetting(key: keyof Settings) {
  const { settings } = useSettings();
  return settings[key];
}
