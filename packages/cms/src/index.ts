// Root entry point for the @oktis-works/okcms package.
// Re-exports the public API surface so consumers can do
//   import * as okcms from '@oktis-works/okcms'
// or
//   import { app, start, authMiddleware } from '@oktis-works/okcms'
//
// ============================================================================
// API PÚBLICA ESTÁVEL (Camada B - consumidor npm pode importar com segurança)
// ============================================================================

// Servidor (app, start) — entrada principal do CMS headless
export { app, start } from './server/index';
export type { AppType } from './server/index';

// Auth
export { authMiddleware } from './server/middleware/auth';
export type { AuthUser } from './server/middleware/auth';

// Plugins (plugin-sdk)
export { createPlugin } from './plugin-sdk';
export type { Plugin, PluginManifest } from './plugin-sdk';

// Utilitários puros (fonte canônica: lib/utils.ts)
export { cn, formatDate, formatDateTime, formatNumber, formatCurrency } from './lib/utils';

// Tipos de tema (plugin-theme-types, compartilhado plugin-sdk + theme-sdk)
export type { SiteSettings } from './lib/plugin-theme-types';

// i18n-service (banco de traduções)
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

// ============================================================================
// admin-sdk é subpath separado (@oktis-works/okcms/admin-sdk) e NÃO é
// re-exportado aqui. Consumidores importam diretamente do subpath.
// ============================================================================

// theme-sdk é subpath separado (@oktis-works/okcms/theme-sdk). Não exportado
// daqui para evitar acoplamento reverso do core com o tema.
