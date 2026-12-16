import { db } from './db';
import { content, contentTypes, contentMeta, menuItems, options, locales, fieldTypeGroups, previewTokens, users, blocks, contentTerms, taxonomyTerms, taxonomies, fieldGroupFields, fieldGroupFieldLayouts, fieldGroupFieldChoices } from './db/schema';
import { eq, desc, asc, and, inArray, isNull } from 'drizzle-orm';
import { mergeFieldTypeGroupsWithValues } from './utils/field-type-merger';
import { loadTranslationCatalog } from './modules/i18n';
import { CustomerUser } from './modules/public-routes';

export interface PageData {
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

export async function buildPageData(
  path: string,
  user: UserData | null,
  customer: CustomerUser | null,
  locale: string = 'pt-BR',
  previewToken?: string
): Promise<PageData> {
  let isPreview = false;
  let isDraft = false;
  let previewContentId: string | null = null;

  // Validate preview token if provided
  if (previewToken) {
    const tokenData = await db.query.previewTokens.findFirst({
      where: eq(previewTokens.token, previewToken),
      with: {
        content: { columns: { id: true, status: true } },
        theme: { columns: { id: true, slug: true } },
      },
    });

    if (tokenData && tokenData.expiresAt > new Date()) {
      isPreview = true;
      if (tokenData.contentId) {
        previewContentId = tokenData.contentId;
      }
      isDraft = true; // Preview mode shows draft content
      
      // Mark token as used if not multi-use
      if (!tokenData.isMultiUse && !tokenData.usedAt) {
        await db.update(previewTokens)
          .set({ usedAt: new Date() })
          .where(eq(previewTokens.id, tokenData.id));
      }
    }
  }

  // 1. Resolve route
  const route = await resolveRoute(path, locale, previewContentId || undefined);

  // 2. Fetch main content
  let page: ContentPage | null = null;
  if (route.contentId) {
    page = await getContentPage(route.contentId, isPreview);
  } else if (route.contentTypeId) {
    // Archive page
    page = await getArchivePage(route.contentTypeId, locale);
  }

  // 3. Resolve Field Type Groups for content
  let resolvedFields: Record<string, unknown> = {};
  if (page) {
    const fieldTypeGroupsData = await resolveFieldTypeGroupsForContent(page);
    const meta = await getContentMeta(page.id);
    resolvedFields = mergeFieldTypeGroupsWithValues(fieldTypeGroupsData as any, meta);
    page.fields = resolvedFields;
  }

  // 4. Fetch auxiliary data in parallel
  const [menusData, siteSettings, userData] = await Promise.all([
    getMenusForFrontend(),
    getSiteSettings(),
    user ? getUserProfile(user.id) : Promise.resolve(null),
  ]);

  // 5. Load translations with active theme (and plugin locales)
  const translationsData = await getTranslations(locale, siteSettings.theme);

  // Build SEO data with preview/draft awareness
  const seoData = buildSeoData(page, siteSettings, path);
  if (isPreview) {
    seoData.robots = 'noindex, nofollow';
  }

  return {
    locale,
    isRTL: await isLocaleRTL(locale),
    site: siteSettings,
    page,
    menus: menusData,
    blocks: await getBlocksForPage(page?.id),
    user: userData,
    customer,
    translations: translationsData,
    seo: seoData,
    isPreview,
    isDraft,
  };
}

async function resolveRoute(path: string, locale: string, previewContentId?: string): Promise<{ contentId?: string; contentTypeId?: string }> {
  // Remove locale prefix if present
  let cleanPath = path;
  if (cleanPath.startsWith(`/${locale}/`)) {
    cleanPath = cleanPath.slice(locale.length + 1) || '/';
  }

  // Home page
  if (cleanPath === '/' || cleanPath === '') {
    const homeOption = await db.query.options.findFirst({
      where: eq(options.optionKey, 'home_page_id'),
    });
    if (homeOption?.optionValue) {
      return { contentId: (homeOption.optionValue as any).id };
    }
    return {};
  }

  // Check for preview content first (if previewContentId is provided)
  if (previewContentId) {
    const previewContent = await db.query.content.findFirst({
      where: and(
        eq(content.id, previewContentId),
        eq(content.locale, locale)
      ),
      columns: { id: true, contentTypeId: true },
    });

    if (previewContent) {
      return { contentId: previewContent.id };
    }
  }

  // Check for content
  const contentItem = await db.query.content.findFirst({
    where: and(
      eq(content.slug, cleanPath.replace(/^\//, '')),
      eq(content.status, 'PUBLISHED'),
      eq(content.locale, locale)
    ),
    columns: { id: true, contentTypeId: true },
  });

  if (contentItem) {
    return { contentId: contentItem.id };
  }

  // Check for content type archive
  const contentType = await db.query.contentTypes.findFirst({
    where: and(
      eq(contentTypes.slug, cleanPath.replace(/^\//, '')),
      eq(contentTypes.hasArchive, true)
    ),
    columns: { id: true },
  });

  if (contentType) {
    return { contentTypeId: contentType.id };
  }

  // Check for taxonomy term
  // ... taxonomy resolution logic

  return {};
}

async function getContentPage(contentId: string, isPreview = false): Promise<ContentPage | null> {
  const item = await db.query.content.findFirst({
    where: eq(content.id, contentId),
    with: {
      contentType: true,
      author: { columns: { id: true, name: true, email: true, avatarUrl: true } },
      featuredImage: true,
      meta: true,
      terms: {
        with: {
          term: {
            with: { taxonomy: true },
          },
        },
      },
    },
  });

  if (!item) return null;

  // In preview mode, show draft content; otherwise only show published
  if (!isPreview && item.status !== 'PUBLISHED') {
    return null;
  }

  return {
    id: item.id,
    contentTypeId: item.contentTypeId,
    contentTypeSlug: item.contentType.slug,
    authorId: item.authorId,
    parentId: item.parentId,
    translationOf: item.translationOf,
    locale: item.locale,
    title: item.title,
    slug: item.slug,
    excerpt: item.excerpt,
    body: item.body as Record<string, unknown>,
    status: item.status,
    seo: item.seo as Record<string, unknown>,
    featuredImageId: item.featuredImageId,
    publishedAt: item.publishedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    fields: Object.fromEntries((item.meta ?? []).map((row) => [row.metaKey, row.metaValue])),
    contentType: {
      id: item.contentType.id,
      name: item.contentType.name,
      slug: item.contentType.slug,
      pluralLabel: item.contentType.pluralLabel || '',
      singularLabel: item.contentType.singularLabel || '',
      hasArchive: item.contentType.hasArchive,
      singleton: item.contentType.singleton,
    },
    author: {
      id: item.author.id,
      name: item.author.name,
      email: item.author.email,
      avatarUrl: item.author.avatarUrl,
    },
    featuredImage: item.featuredImage ? {
      id: item.featuredImage.id,
      url: item.featuredImage.url,
      altText: item.featuredImage.altText,
      caption: item.featuredImage.caption,
    } : null,
    terms: item.terms.map(t => ({
      id: t.term.id,
      name: t.term.name,
      slug: t.term.slug,
      taxonomy: {
        id: t.term.taxonomy.id,
        name: t.term.taxonomy.name,
        slug: t.term.taxonomy.slug,
      },
    })),
  };
}

async function getArchivePage(contentTypeId: string, locale: string): Promise<ContentPage | null> {
  const contentType = await db.query.contentTypes.findFirst({
    where: eq(contentTypes.id, contentTypeId),
  });

  if (!contentType) return null;

  const posts = await db.query.content.findMany({
    where: and(
      eq(content.contentTypeId, contentTypeId),
      eq(content.status, 'PUBLISHED'),
      eq(content.locale, locale)
    ),
    orderBy: desc(content.publishedAt),
    limit: 20,
    with: {
      contentType: true,
      author: { columns: { id: true, name: true, email: true, avatarUrl: true } },
      featuredImage: true,
    },
  });

  return {
    id: contentType.id,
    contentTypeId,
    contentTypeSlug: contentType.slug,
    authorId: '',
    parentId: null,
    translationOf: null,
    locale,
    title: contentType.pluralLabel || contentType.name,
    slug: contentType.slug,
    excerpt: null,
    body: { posts: posts.map(p => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      featuredImage: p.featuredImage ? { url: p.featuredImage.url, altText: p.featuredImage.altText } : null,
      publishedAt: p.publishedAt,
      author: { name: p.author.name },
    }) )},
    status: 'PUBLISHED',
    seo: {},
    featuredImageId: null,
    publishedAt: new Date(),
    createdAt: contentType.createdAt,
    updatedAt: contentType.updatedAt,
    fields: {},
    contentType: {
      id: contentType.id,
      name: contentType.name,
      slug: contentType.slug,
      pluralLabel: contentType.pluralLabel || '',
      singularLabel: contentType.singularLabel || '',
      hasArchive: contentType.hasArchive,
      singleton: contentType.singleton,
    },
    author: { id: '', name: null, email: '', avatarUrl: null },
    featuredImage: null,
    terms: [],
  };
}

/**
 * Resolved field tree node, mirroring the shape returned by the admin endpoint
 * `resolve/:contentId`. Built from the normalized tables.
 */
interface ResolvedFieldNode {
  id: string;
  fieldKey: string;
  fieldName: string;
  fieldType: string;
  label: string;
  instructions?: string;
  required?: boolean;
  config?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  conditionalLogic?: Array<{ field: string; operator: string; value: unknown }>;
  sortOrder?: number;
  fieldVisibility?: string;
  choices?: Array<{
    id: string;
    label: string;
    value: string;
    isDefault: boolean;
    sortOrder: number;
  }>;
  subfields?: ResolvedFieldNode[];
  layouts?: Array<{
    id: string;
    name: string;
    label: string;
    display: string;
    min?: number;
    max?: number;
    sortOrder: number;
    fields: ResolvedFieldNode[];
  }>;
}

interface FieldTypeGroup {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  meta: unknown;
  slug: string;
  key: string;
  position: string;
  style: string;
  active: boolean;
  locationRules: unknown;
  fields: ResolvedFieldNode[];
}

/**
 * Resolves the value a location rule compares against, in the public SSR context.
 *
 * Unlike the admin resolver (field-groups.ts:resolveRuleValue), there is no
 * authenticated user here, so `user_role` and `template` cannot match and return
 * `null`. Every other rule type is resolved against the current `page`.
 */
async function resolveRuleValueSSR(
  rule: { param: string; operator: string; value: string },
  page: ContentPage,
): Promise<string | null> {
  switch (rule.param) {
    case 'content_type':
      return page.contentTypeSlug;
    case 'content_slug':
      return page.slug;
    case 'post_status':
      return page.status.toLowerCase();
    case 'taxonomy': {
      const [match] = await db
        .select({ slug: taxonomies.slug })
        .from(contentTerms)
        .innerJoin(taxonomyTerms, eq(contentTerms.taxonomyTermId, taxonomyTerms.id))
        .innerJoin(taxonomies, eq(taxonomyTerms.taxonomyId, taxonomies.id))
        .where(
          and(
            eq(contentTerms.contentId, page.id),
            eq(taxonomies.slug, rule.value),
          ),
        )
        .limit(1);
      return match?.slug ?? null;
    }
    case 'term': {
      const [match] = await db
        .select({ slug: taxonomyTerms.slug })
        .from(contentTerms)
        .innerJoin(taxonomyTerms, eq(contentTerms.taxonomyTermId, taxonomyTerms.id))
        .where(
          and(
            eq(contentTerms.contentId, page.id),
            eq(taxonomyTerms.slug, rule.value),
          ),
        )
        .limit(1);
      return match?.slug ?? null;
    }
    case 'user_role':
      // No authenticated user in the public SSR context.
      return null;
    case 'template':
      // Templates belong to the active theme, not to the content record.
      return null;
    case 'block': {
      const [match] = await db
        .select({ name: blocks.name })
        .from(blocks)
        .where(and(eq(blocks.contentId, page.id), eq(blocks.name, rule.value)))
        .limit(1);
      return match?.name ?? null;
    }
    default:
      return null;
  }
}

export async function resolveFieldTypeGroupsForContent(page: ContentPage): Promise<FieldTypeGroup[]> {
  const groups = await db.query.fieldTypeGroups.findMany({
    where: eq(fieldTypeGroups.active, true),
  });

  const resolved: FieldTypeGroup[] = [];

  for (const group of groups) {
    const rules = group.locationRules as Array<Array<{ param: string; operator: string; value: string }>>;
    let matches = true;

    for (const ruleGroup of rules) {
      let groupMatches = false;

      for (const rule of ruleGroup) {
        const value = await resolveRuleValueSSR(rule, page);
        if (value !== null) {
          const ruleMatches = rule.operator === 'eq' ? value === rule.value : value !== rule.value;
          if (ruleMatches) {
            groupMatches = true;
            break;
          }
        }
      }

      if (!groupMatches) {
        matches = false;
        break;
      }
    }

    if (matches) {
      const fieldTree = await resolveFieldTreeForGroup(group.id);
      resolved.push({
        ...group,
        fields: fieldTree,
      });
    }
  }

  return resolved;
}

async function resolveFieldTreeForGroup(fieldGroupId: string): Promise<ResolvedFieldNode[]> {
  const topFields = await db.query.fieldGroupFields.findMany({
    where: and(
      eq(fieldGroupFields.fieldGroupId, fieldGroupId),
      isNull(fieldGroupFields.parentFieldId),
      isNull(fieldGroupFields.layoutId),
    ),
    orderBy: asc(fieldGroupFields.sortOrder),
  });

  const result: ResolvedFieldNode[] = [];

  for (const field of topFields) {
    const resolvedField: ResolvedFieldNode = {
      id: field.id,
      fieldKey: field.fieldName,
      fieldName: field.fieldName,
      fieldType: field.type,
      label: field.name,
      instructions: field.instructions ?? undefined,
      required: field.isRequired,
      config: field.config as Record<string, unknown>,
      validation: field.validation as Record<string, unknown>,
      conditionalLogic: field.conditionalLogic as Array<{ field: string; operator: string; value: unknown }> | undefined,
      sortOrder: field.sortOrder,
      fieldVisibility: field.fieldVisibility,
    };

    if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'true_false'].includes(field.type)) {
      const choices = await db.query.fieldGroupFieldChoices.findMany({
        where: eq(fieldGroupFieldChoices.fieldId, field.id),
        orderBy: asc(fieldGroupFieldChoices.sortOrder),
      });
      resolvedField.choices = choices.map(c => ({
        id: c.id,
        label: c.label,
        value: c.value,
        isDefault: c.isDefault,
        sortOrder: c.sortOrder,
      }));
    }

    if (field.type === 'group' || field.type === 'repeater') {
      resolvedField.subfields = await resolveSubfields(field.id);
    }

    if (field.type === 'flexible_content') {
      resolvedField.layouts = await resolveLayouts(field.id);
    }

    result.push(resolvedField);
  }

  return result;
}

async function resolveSubfields(parentFieldId: string): Promise<ResolvedFieldNode[]> {
  const subfields = await db.query.fieldGroupFields.findMany({
    where: eq(fieldGroupFields.parentFieldId, parentFieldId),
    orderBy: asc(fieldGroupFields.sortOrder),
  });

  const result: ResolvedFieldNode[] = [];
  for (const field of subfields) {
    const resolvedField: ResolvedFieldNode = {
      id: field.id,
      fieldKey: field.fieldName,
      fieldName: field.fieldName,
      fieldType: field.type,
      label: field.name,
      instructions: field.instructions ?? undefined,
      required: field.isRequired,
      config: field.config as Record<string, unknown>,
      validation: field.validation as Record<string, unknown>,
      conditionalLogic: field.conditionalLogic as Array<{ field: string; operator: string; value: unknown }> | undefined,
      sortOrder: field.sortOrder,
      fieldVisibility: field.fieldVisibility,
    };

    if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'true_false'].includes(field.type)) {
      const choices = await db.query.fieldGroupFieldChoices.findMany({
        where: eq(fieldGroupFieldChoices.fieldId, field.id),
        orderBy: asc(fieldGroupFieldChoices.sortOrder),
      });
      resolvedField.choices = choices.map(c => ({
        id: c.id,
        label: c.label,
        value: c.value,
        isDefault: c.isDefault,
        sortOrder: c.sortOrder,
      }));
    }

    if (field.type === 'group' || field.type === 'repeater') {
      resolvedField.subfields = await resolveSubfields(field.id);
    }

    if (field.type === 'flexible_content') {
      resolvedField.layouts = await resolveLayouts(field.id);
    }

    result.push(resolvedField);
  }

  return result;
}

async function resolveLayouts(parentFieldId: string): Promise<ResolvedFieldNode['layouts']> {
  const layouts = await db.query.fieldGroupFieldLayouts.findMany({
    where: eq(fieldGroupFieldLayouts.parentFieldId, parentFieldId),
    orderBy: asc(fieldGroupFieldLayouts.sortOrder),
  });

  const result: ResolvedFieldNode['layouts'] = [];
  for (const layout of layouts) {
    const layoutFields = await db.query.fieldGroupFields.findMany({
      where: and(
        eq(fieldGroupFields.layoutId, layout.id),
      ),
      orderBy: asc(fieldGroupFields.sortOrder),
    });

    const fields: ResolvedFieldNode[] = [];
    for (const field of layoutFields) {
      const resolvedField: ResolvedFieldNode = {
        id: field.id,
        fieldKey: field.fieldName,
        fieldName: field.fieldName,
        fieldType: field.type,
        label: field.name,
        instructions: field.instructions ?? undefined,
        required: field.isRequired,
        config: field.config as Record<string, unknown>,
        validation: field.validation as Record<string, unknown>,
        conditionalLogic: field.conditionalLogic as Array<{ field: string; operator: string; value: unknown }> | undefined,
        sortOrder: field.sortOrder,
        fieldVisibility: field.fieldVisibility,
      };

      if (['select', 'multiselect', 'radio', 'checkbox', 'checkbox_group', 'true_false'].includes(field.type)) {
        const choices = await db.query.fieldGroupFieldChoices.findMany({
          where: eq(fieldGroupFieldChoices.fieldId, field.id),
          orderBy: asc(fieldGroupFieldChoices.sortOrder),
        });
        resolvedField.choices = choices.map(c => ({
          id: c.id,
          label: c.label,
          value: c.value,
          isDefault: c.isDefault,
          sortOrder: c.sortOrder,
        }));
      }

      if (field.type === 'group' || field.type === 'repeater') {
        resolvedField.subfields = await resolveSubfields(field.id);
      }

      if (field.type === 'flexible_content') {
        resolvedField.layouts = await resolveLayouts(field.id);
      }

      fields.push(resolvedField);
    }

    result.push({
      id: layout.id,
      name: layout.name,
      label: layout.label,
      display: layout.display,
      min: layout.min ?? undefined,
      max: layout.max ?? undefined,
      sortOrder: layout.sortOrder,
      fields,
    });
  }

  return result;
}

async function getContentMeta(contentId: string) {
  const meta = await db.query.contentMeta.findMany({
    where: eq(contentMeta.contentId, contentId),
  });

  const result: Record<string, unknown> = {};
  for (const m of meta) {
    result[m.metaKey] = m.metaValue;
  }
  return result;
}

async function getMenusForFrontend(): Promise<MenuData[]> {
  const menusList = await db.query.menus.findMany({
    with: {
      items: {
        with: {
          content: { columns: { id: true, title: true, slug: true } },
          children: true,
        },
        orderBy: asc(menuItems.orderPosition),
      },
    },
  });

  return menusList.map(menu => ({
    id: menu.id,
    name: menu.name,
    slug: menu.slug,
    location: menu.location,
    items: buildMenuTree(menu.items),
  }));
}

interface MenuItemWithContent {
  id: string;
  menuId: string;
  label: string;
  url: string | null;
  itemType: string;
  orderPosition: number;
  parentId: string | null;
  meta: unknown;
  content?: {
    id: string;
    title: string;
    slug: string;
  } | null;
  children?: MenuItemWithContent[];
}

function buildMenuTree(items: MenuItemWithContent[]): MenuItemData[] {
  // Build tree structure first
  const itemsById = new Map(items.map(item => [item.id, { ...item, children: [] as MenuItemWithContent[] }]));
  const rootItems: MenuItemWithContent[] = [];

  for (const item of items) {
    const node = itemsById.get(item.id)!;
    if (item.parentId) {
      const parent = itemsById.get(item.parentId);
      if (parent) parent.children!.push(node);
    } else {
      rootItems.push(node);
    }
  }

  // Transform to MenuItemData format
  return rootItems.map(formatMenuItem);
}

function formatMenuItem(item: MenuItemWithContent): MenuItemData {
  return {
    id: item.id,
    label: item.label,
    url: item.url,
    itemType: item.itemType,
    orderPosition: item.orderPosition,
    parentId: item.parentId,
    children: item.children?.map(formatMenuItem) || [],
    content: item.content ? {
      id: item.content.id,
      title: item.content.title,
      slug: item.content.slug,
    } : null,
  };
}

async function getSiteSettings(): Promise<SiteSettings> {
  const settings = await db.query.options.findMany({
    where: inArray(options.optionKey, [
      'site_title', 'site_tagline', 'site_url', 'admin_url',
      'active_theme', 'theme_config', 'default_locale',
      'active_locales', 'locale_in_url', 'timezone',
      'date_format', 'time_format', 'posts_per_page'
    ]),
  });

  const settingsMap = new Map(settings.map(s => [s.optionKey, s.optionValue]));

  return {
    title: (settingsMap.get('site_title') as string) || 'OkCMS',
    tagline: (settingsMap.get('site_tagline') as string) || '',
    url: (settingsMap.get('site_url') as string) || process.env.APP_URL || 'http://localhost:3000',
    adminUrl: (settingsMap.get('admin_url') as string) || '/admin',
    theme: (settingsMap.get('active_theme') as string) || 'default',
    themeConfig: (settingsMap.get('theme_config') as Record<string, unknown>) || {},
    defaultLocale: (settingsMap.get('default_locale') as string) || 'pt-BR',
    activeLocales: (settingsMap.get('active_locales') as string[]) || ['pt-BR'],
    localeInUrl: (settingsMap.get('locale_in_url') as boolean) ?? true,
    timezone: (settingsMap.get('timezone') as string) || 'UTC',
    dateFormat: (settingsMap.get('date_format') as string) || 'DD/MM/YYYY',
    timeFormat: (settingsMap.get('time_format') as string) || 'HH:mm',
    postsPerPage: (settingsMap.get('posts_per_page') as number) || 10,
  };
}

async function getTranslations(locale: string, themeName: string = 'default'): Promise<TranslationMap> {
  return loadTranslationCatalog(locale, themeName);
}

async function getUserProfile(userId: string): Promise<UserData | null> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    with: {
      userRoles: {
        with: {
          role: {
            with: {
              rolePermissions: { with: { permission: true } },
            },
          },
        },
      },
    },
  });

  if (!user) return null;

  const roles = user.userRoles.map(ur => ur.role.slug);
  const permissionSet = new Set<string>();
  for (const ur of user.userRoles) {
    for (const rp of ur.role.rolePermissions) {
      permissionSet.add(`${rp.permission.resource}:${rp.permission.action}`);
    }
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    roles,
    permissions: Array.from(permissionSet),
  };
}

async function getBlocksForPage(pageId: string | undefined): Promise<BlockData[]> {
  if (!pageId) return [];

  const blocksList = await db.query.blocks.findMany({
    where: eq(blocks.contentId, pageId),
    orderBy: asc(blocks.orderPosition),
  });

  return blocksList.map(b => ({
    id: b.id,
    name: b.name,
    type: b.type,
    content: b.content as Record<string, unknown>,
    order: b.orderPosition,
  }));
}

async function isLocaleRTL(locale: string): Promise<boolean> {
  const localeData = await db.query.locales.findFirst({
    where: eq(locales.code, locale),
    columns: { isRtl: true },
  });
  return localeData?.isRtl || false;
}

function buildSeoData(page: ContentPage | null, site: SiteSettings, path: string): SeoData {
  const pageTitle = page?.seo?.title as string || page?.title || site.title;
  const pageDescription = page?.seo?.description as string || page?.excerpt || site.tagline;
  const pageImage = page?.seo?.ogImage as string || (page?.featuredImage?.url || null);
  const canonicalUrl = `${site.url}${path}`;

  return {
    title: pageTitle,
    description: pageDescription,
    ogTitle: page?.seo?.ogTitle as string || pageTitle,
    ogDescription: page?.seo?.ogDescription as string || pageDescription,
    ogImage: pageImage,
    ogType: page ? 'article' : 'website',
    twitterCard: 'summary_large_image',
    twitterTitle: page?.seo?.twitterTitle as string || pageTitle,
    twitterDescription: page?.seo?.twitterDescription as string || pageDescription,
    twitterImage: page?.seo?.twitterImage as string || pageImage,
    canonicalUrl,
    robots: 'index, follow',
    jsonLd: page ? {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: page.title,
      description: pageDescription,
      image: pageImage,
      datePublished: page.publishedAt?.toISOString(),
      dateModified: page.updatedAt.toISOString(),
      author: { '@type': 'Person', name: page.author.name },
      publisher: { '@type': 'Organization', name: site.title },
    } : null,
  };
}