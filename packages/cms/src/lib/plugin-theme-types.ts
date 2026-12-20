// Tipos compartilhados entre plugin-sdk e theme-sdk.
// Definidos aqui (centro) para nenhum SDK importar do outro nem de server/db.
import type { ReactElement } from 'react';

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

export interface User {
  id: string;
  email: string;
  name: string | null;
  roles: string[];
  permissions: string[];
}

export interface UserData {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
}

export type TranslationMap = Record<string, string>;

export interface FieldRendererProps {
  fieldType: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
}

export type FieldRendererComponent<P = Record<string, unknown>> = (
  props: P & {
    value: unknown;
    config: Record<string, unknown>;
  }
) => ReactElement | null;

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

export interface ThemePageData {
  locale: string;
  isRTL: boolean;
  site: SiteSettings;
  page: ContentPage | null;
  menus: MenuData[];
  user: UserData | null;
  customer: CustomerUser | null;
  translations: TranslationMap;
  seo: SeoData;
  isPreview: boolean;
  isDraft: boolean;
}

export interface ContentPage {
  id: string;
  contentTypeId: string;
  contentTypeSlug: string;
  authorId: string;
  parentId: string | null;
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
