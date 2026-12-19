import IntlMessageFormat from 'intl-messageformat';

export type TranslationParams = Record<string, string | number>;
export type TranslationMap = Record<string, string>;
export type Translator = (key: string, params?: TranslationParams) => string;

const formatterCache = new Map<string, IntlMessageFormat | null>();

function formatMessage(locale: string, message: string, params?: TranslationParams): string {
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
    if (!params) return message;
    return Object.entries(params).reduce(
      (text, [key, value]) => text.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
      message
    );
  }
}

/**
 * Creates a translator backed by a flat translation catalog.
 *
 * Keys include their namespace prefix (`theme.<slug>.*`, `plugin.<slug>.*`,
 * `cms.*`). When `defaultNamespace` is set, unprefixed keys are looked up as
 * `<defaultNamespace>.<key>` before falling back to the raw key.
 */
export function createTranslator(
  translations: TranslationMap,
  locale: string,
  defaultNamespace?: string
): Translator {
  return (key: string, params?: TranslationParams): string => {
    let raw = translations[key];
    if (raw === undefined && defaultNamespace && !key.startsWith(`${defaultNamespace}.`)) {
      raw = translations[`${defaultNamespace}.${key}`];
    }
    if (raw === undefined) return key;
    return formatMessage(locale, raw, params);
  };
}

/** Formats a single ICU MessageFormat string for the given locale. */
export function formatIcuMessage(message: string, locale: string, params?: TranslationParams): string {
  return formatMessage(locale, message, params);
}
