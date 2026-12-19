// Root entry point for the @oktis-works/okcms package.
// Re-exports the public API surface so consumers can do
//   import * as okcms from '@oktis-works/okcms'
// or
//   import { app, start, authMiddleware } from '@oktis-works/okcms'
//
// Note: admin-sdk is a separate subpath export (@oktis-works/okcms/admin-sdk)
// and is NOT re-exported here because it imports from admin/src/ which is
// outside this package's rootDir. Consumers should import it directly.

export { app, start } from './server/index';
export type { AppType } from './server/index';

export { authMiddleware } from './server/middleware/auth';
export type { AuthUser } from './server/middleware/auth';

export { createPlugin } from './plugin-sdk';
export type { Plugin, PluginManifest } from './plugin-sdk';

export { cn, formatDate, formatDateTime, formatNumber, formatCurrency } from './lib/utils';
export type { SiteSettings } from './theme-sdk';

export {
  loadCatalog,
  loadCatalogWithMeta,
  loadTranslationCatalog,
  resolveKey,
  getFallbackChain,
  upsertStrings,
  validateIcuMessage,
  formatTranslationMessage,
} from './server/modules/i18n-service';
export type { CatalogResult, CatalogEntryInput } from './server/modules/i18n-service';
