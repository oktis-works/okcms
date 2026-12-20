// theme-sdk: API pública para temas. Zero dependência de admin.
// Nunca exporta para o core. cn usa filter/join (sem twMerge).
export {
  createTranslator,
  formatIcuMessage,
} from './translate';
export type {
  Translator,
  TranslationParams,
} from './translate';
import type { FieldRendererComponent } from './types';

export type {
  ThemePageData,
  SiteSettings,
  ContentPage,
  MenuData,
  MenuItemData,
  UserData,
  TranslationMap,
  SeoData,
  FieldRendererProps,
  FieldRendererComponent,
  CustomerUser,
  User,
} from './types';
export { cn } from './cn';
export {
  formatDate,
  formatDateTime,
  formatNumber,
  formatCurrency,
} from '../lib/utils';

// Field renderer registry (client-side, used by themes for custom/plugin field types)
const fieldRenderers = new Map<string, FieldRendererComponent>();

/**
 * Register a client-side renderer for a field type (for example, a type
 * registered by a plugin). The SSR payload only carries the field type and
 * value, so the theme resolves the component locally by type.
 */
export function registerFieldRenderer(type: string, component: FieldRendererComponent): void {
  fieldRenderers.set(type, component);
}

export function getFieldRenderer(type: string): FieldRendererComponent | undefined {
  return fieldRenderers.get(type);
}

export function listFieldRenderers(): string[] {
  return Array.from(fieldRenderers.keys());
}
