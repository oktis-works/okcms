type Catalog = Record<string, string>;

let catalog: Catalog = {};

export function setTranslationCatalog(next: Catalog): void {
  catalog = next;
}

/**
 * Translates a source string using the active locale catalog.
 * The English source string is the fallback when no translation exists.
 */
export function tr(text: string, params?: Record<string, string | number>): string {
  let result = catalog[text] || text;
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      result = result.replace(new RegExp(`{${key}}`, 'g'), String(value));
    }
  }
  return result;
}
