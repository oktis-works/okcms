import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react';
import IntlMessageFormat from 'intl-messageformat';

const CORE_NAMESPACE = 'cms';
const STORAGE_PREFIX = 'okcms:i18n:';
const formatterCache = new Map<string, IntlMessageFormat | null>();

const registeredNamespaces = new Set<string>([CORE_NAMESPACE]);
const namespaceListeners = new Set<() => void>();

/** Registers an additional namespace (theme/plugin) to be loaded by the admin. */
export function registerNamespace(namespace: string): void {
  const normalized = namespace.trim();
  if (!normalized || registeredNamespaces.has(normalized)) return;
  registeredNamespaces.add(normalized);
  for (const listener of namespaceListeners) listener();
}

export function getRegisteredNamespaces(): string[] {
  return [...registeredNamespaces];
}

function subscribeNamespaces(listener: () => void): () => void {
  namespaceListeners.add(listener);
  return () => namespaceListeners.delete(listener);
}

function formatMessage(locale: string, message: string, params?: Record<string, string | number>): string {
  const cacheKey = `${locale}|${message}`;
  let formatter = formatterCache.get(cacheKey);
  if (formatter === undefined) {
    try {
      formatter = new IntlMessageFormat(message, locale);
    } catch {
      formatter = null;
    }
    formatterCache.set(cacheKey, formatter);
  }

  if (!formatter) {
    if (!params) return message;
    return Object.entries(params).reduce(
      (text, [key, value]) => text.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
      message
    );
  }

  try {
    return String(formatter.format(params ?? {}));
  } catch {
    // Missing required ICU argument: fall back to plain interpolation.
    if (!params) return message;
    return Object.entries(params).reduce(
      (text, [key, value]) => text.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
      message
    );
  }
}

function resolveRaw(translations: Record<string, string>, key: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(translations, key)) return translations[key];

  const hasKnownPrefix = key.startsWith('cms.') || key.startsWith('theme.') || key.startsWith('plugin.');
  if (hasKnownPrefix) return undefined;

  // Unprefixed keys default to the core namespace.
  const coreKey = `${CORE_NAMESPACE}.${key}`;
  if (Object.prototype.hasOwnProperty.call(translations, coreKey)) return translations[coreKey];

  // Otherwise try a unique match across registered namespaces.
  const suffix = `.${key}`;
  const matches = Object.keys(translations).filter((candidate) => candidate.endsWith(suffix));
  if (matches.length === 1) return translations[matches[0]];
  return undefined;
}

interface StoredCatalog {
  data: Record<string, string>;
  locale: string;
  updatedAt: string | null;
  namespaces: string[];
  cachedAt: number;
}

function readStored(locale: string): StoredCatalog | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${locale}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredCatalog;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.data !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStored(locale: string, catalog: StoredCatalog): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(`${STORAGE_PREFIX}${locale}`, JSON.stringify(catalog));
  } catch {
    // Storage may be full or blocked; the in-memory catalog still works.
  }
}

export async function fetchCatalog(locale: string, namespaces: string[]): Promise<StoredCatalog> {
  const params = new URLSearchParams();
  params.set('namespaces', namespaces.join(','));
  const response = await fetch(`/api/v1/i18n/translations/${encodeURIComponent(locale)}?${params.toString()}`);
  if (!response.ok) throw new Error(`Failed to load translations for ${locale}`);
  const payload = await response.json();
  const data = (payload.data ?? payload) as Record<string, string>;
  return {
    data,
    locale: payload.locale ?? locale,
    updatedAt: payload.updatedAt ?? null,
    namespaces,
    cachedAt: Date.now(),
  };
}

interface TranslationContextType {
  locale: string;
  translations: Record<string, string>;
  t: (key: string, params?: Record<string, string | number> | string) => string;
  setLocale: (locale: string) => Promise<void>;
  loadTranslations: (locale: string, namespaces?: string[]) => Promise<void>;
  isLoading: boolean;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

export function TranslationProvider({ children, initialLocale = 'en' }: { children: ReactNode; initialLocale?: string }) {
  const [locale, setLocale] = useState(initialLocale);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const localeRef = useRef(locale);
  localeRef.current = locale;

  const loadTranslations = useCallback(async (newLocale: string, namespaces?: string[]) => {
    const requestedNamespaces = [...new Set(namespaces ?? getRegisteredNamespaces())].sort();
    setIsLoading(true);
    try {
      const stored = readStored(newLocale);
      if (stored) {
        setTranslations(stored.data);
      }

      const fresh = await fetchCatalog(newLocale, requestedNamespaces);
      setTranslations(fresh.data);
      writeStored(newLocale, fresh);
    } catch {
      const stored = readStored(newLocale);
      if (stored) setTranslations(stored.data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number> | string): string => {
      const raw = resolveRaw(translations, key);
      if (raw === undefined) {
        // Literal default fallback (i18n item 2 runtime half): t(key, 'Default text')
        if (typeof params === 'string') {
          return params;
        }
        const isDev = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
        if (isDev) {
          console.warn(`[i18n] Missing translation key: ${key} (${localeRef.current})`);
        }
        return key;
      }
      return formatMessage(localeRef.current, raw, params as Record<string, string | number> | undefined);
    },
    [translations]
  );

  const setLocaleFn = useCallback(async (newLocale: string) => {
    setLocale(newLocale);
    await loadTranslations(newLocale);
  }, [loadTranslations]);

  // Load initial locale on mount.
  useEffect(() => {
    void loadTranslations(localeRef.current);
  }, [loadTranslations]);

  // Reload when a plugin/theme registers a new namespace.
  useEffect(() => subscribeNamespaces(() => {
    void loadTranslations(localeRef.current);
  }), [loadTranslations]);

  const value = useMemo(() => ({
    locale,
    translations,
    t,
    setLocale: setLocaleFn,
    loadTranslations,
    isLoading,
  }), [locale, translations, t, setLocaleFn, loadTranslations, isLoading]);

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
