export interface ThemePageData {
  locale: string;
  isRTL: boolean;
  site: SiteSettings;
  page: ContentPage | null;
  menus: MenuData[];
  blocks: BlockData[];
  user: UserData | null;
  customer: CustomerUser | null;
  translations: TranslationMap;
  seo: SeoData;
  isPreview: boolean;
  isDraft: boolean;
}

// Customer user type for theme frontend
export interface CustomerUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}

export interface SiteSettings {
  title: string;
  tagline: string;
  url: string;
  adminUrl: string;
  theme: string;
  themeConfig: Record<string, unknown>;
  defaultLocale: string;
  activeLocales: string[];
  localeInUrl: boolean;
  timezone: string;
  dateFormat: string;
  timeFormat: string;
  postsPerPage: number;
}

export interface ContentPage {
  id: string;
  contentTypeId: string;
  contentTypeSlug: string;
  authorId: string;
  parentId: string | null;
  translationOf: string | null;
  locale: string;
  title: string;
  slug: string;
  excerpt: string | null;
  body: Record<string, unknown>;
  status: string;
  seo: Record<string, unknown>;
  featuredImageId: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  fields: Record<string, unknown>;
  contentType: {
    id: string;
    name: string;
    slug: string;
    pluralLabel: string;
    singularLabel: string;
    hasArchive: boolean;
    singleton: boolean;
  };
  author: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl: string | null;
  };
  featuredImage: {
    id: string;
    url: string;
    altText: string | null;
    caption: string | null;
  } | null;
  terms: Array<{
    id: string;
    name: string;
    slug: string;
    taxonomy: { id: string; name: string; slug: string };
  }>;
}

export interface MenuData {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  items: MenuItemData[];
}

export interface MenuItemData {
  id: string;
  label: string;
  url: string | null;
  itemType: string;
  orderPosition: number;
  parentId: string | null;
  children: MenuItemData[];
  content: {
    id: string;
    title: string;
    slug: string;
  } | null;
}

export interface BlockData {
  id: string;
  name: string;
  type: string;
  content: Record<string, unknown>;
  order: number;
}

export interface UserData {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
}

export interface TranslationMap {
  [key: string]: string;
}

export interface SeoData {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string | null;
  ogType: string;
  twitterCard: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string | null;
  canonicalUrl: string;
  robots: string;
  jsonLd: Record<string, unknown> | null;
}

// Theme hooks
export function usePageData(): ThemePageData {
  // This would be provided by the theme context
  throw new Error('usePageData must be used within a ThemeProvider');
}

export function useTranslations(): (key: string, params?: Record<string, string>) => string {
  throw new Error('useTranslations must be used within a ThemeProvider');
}

export function useThemeSettings(): Record<string, unknown> {
  throw new Error('useThemeSettings must be used within a ThemeProvider');
}

export function useDraftMode(): { isPreview: boolean; isDraft: boolean; previewToken?: string } {
  throw new Error('useDraftMode must be used within a ThemeProvider');
}

// Field renderer registry (client-side, used by themes for custom/plugin field types)
export interface FieldRendererProps {
  fieldType: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
}

export type FieldRendererComponent = (props: FieldRendererProps) => React.ReactElement | null;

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

// Block registration
export interface Block {
  name: string;
  label: string;
  category: string;
  icon: string;
  fields: Array<{
    name: string;
    type: string;
    label: string;
    required?: boolean;
  }>;
  render: (props: Record<string, unknown>) => React.ReactElement;
}

export function registerBlocks(blocks: Block[]) {
  // Blocks are registered via theme manifest
  console.log('Blocks registered:', blocks.map(b => b.name).join(', '));
}

// Helper functions
export function formatDate(date: string | Date, locale: string, format: 'short' | 'long' | 'datetime' = 'short'): string {
  const optionsMap = {
    short: { day: '2-digit', month: '2-digit', year: 'numeric' } as const,
    long: { day: 'numeric', month: 'long', year: 'numeric' } as const,
    datetime: { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' } as const,
  } as const;
  const options = optionsMap[format];
  return new Intl.DateTimeFormat(locale, options).format(new Date(date));
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatCurrency(value: number, locale: string, currency = 'BRL'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
}

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}