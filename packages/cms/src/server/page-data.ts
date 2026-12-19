import { db } from './db';
import { content, contentTypes, contentMeta, menuItems, options, locales, fieldTypeGroups, previewTokens, users, contentTerms, taxonomyTerms, taxonomies, contentTypeTaxonomy, themes } from './db/schema';
import { eq, desc, asc, and, or, inArray, count, sql, like } from 'drizzle-orm';
import { mergeFieldTypeGroupsWithValuesAsync, ResolvedFieldNode } from './utils/field-type-merger';
import { resolveFieldGroupTree } from './modules/field-groups';
import { loadTranslationCatalog } from './modules/i18n';
import { CustomerUser } from './modules/public-routes';
import { createDataLoader } from './utils/data-loader';

export interface PageData {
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
  listing?: {
    title: string;
    description?: string;
    items: ContentCard[];
    pagination: {
      currentPage: number;
      totalPages: number;
      totalItems: number;
    };
  };
  search?: {
    query: string;
    results: ContentCard[];
    totalResults: number;
    currentPage: number;
    totalPages: number;
  };
}

export interface ContentCard {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  image: { url: string; altText: string | null } | null;
  terms: Array<{ id: string; name: string; slug: string; taxonomy: string }>;
  fields: Record<string, unknown>;
  contentType: string;
  publishedAt: Date | null;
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
  locale: string = 'en',
  previewToken?: string,
  searchParams?: URLSearchParams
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
  const requestedPage = Math.max(1, Number.parseInt(searchParams?.get('page') ?? '1', 10) || 1);
  const searchQuery = searchParams?.get('q') ?? '';

  if (route.contentId) {
    page = await getContentPage(route.contentId, isPreview);
  } else if (route.contentTypeId || route.taxonomyTermId) {
    const perPage = await getPostsPerPage();
    if (route.contentTypeId) {
      // Archive page
      page = await getArchivePage(route.contentTypeId, locale, requestedPage, perPage);
    } else if (route.taxonomyTermId) {
      // Taxonomy term archive (category, tag, series, ...)
      page = await getTermArchivePage(route.taxonomyTermId, locale, requestedPage, perPage);
    }
  } else if (path === '/search' || path === `/${locale}/search` || path.endsWith('/search')) {
    // Search results page (synthetic page, no content record)
    page = await buildSearchPage(locale, searchQuery, requestedPage);
  }

  // 3. Resolve Field Type Groups for content
  let resolvedFields: Record<string, unknown> = {};
  if (page) {
    const fieldTypeGroupsData = await resolveFieldTypeGroupsForContent(page);
    // Fetch content meta from content_meta table
    const metaRows = await db.query.contentMeta.findMany({
      where: eq(contentMeta.contentId, page.id),
    });
    const meta: Record<string, unknown> = {};
    for (const row of metaRows) {
      meta[row.metaKey] = row.metaValue;
    }
    resolvedFields = await mergeFieldTypeGroupsWithValuesAsync(fieldTypeGroupsData, meta, {
      locale,
    });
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
    user: userData,
    customer,
    translations: translationsData,
    seo: seoData,
    isPreview,
    isDraft,
  };
}

interface ResolvedRoute {
  contentId?: string;
  contentTypeId?: string;
  taxonomyTermId?: string;
}

// URL prefixes used by the bundled themes map to their CMS content types.
const CONTENT_TYPE_ROUTE_ALIASES: Record<string, string> = {
  blog: 'post',
  shop: 'product',
};

function normalizeRoutePath(path: string, locale: string): string {
  let cleanPath = path.split('?')[0] || '/';
  if (cleanPath === `/${locale}`) {
    cleanPath = '/';
  } else if (cleanPath.startsWith(`/${locale}/`)) {
    cleanPath = cleanPath.slice(locale.length + 1) || '/';
  }
  if (!cleanPath.startsWith('/')) cleanPath = `/${cleanPath}`;
  return cleanPath;
}

function getHomePageId(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value;
  if (value && typeof value === 'object' && typeof (value as { id?: unknown }).id === 'string') {
    return (value as { id: string }).id;
  }
  return null;
}

async function findContentTypeBySegment(segment: string, requireArchive = false) {
  const slug = CONTENT_TYPE_ROUTE_ALIASES[segment] ?? segment;
  const where = requireArchive
    ? and(eq(contentTypes.slug, slug), eq(contentTypes.hasArchive, true))
    : eq(contentTypes.slug, slug);
  return db.query.contentTypes.findFirst({ where });
}

async function resolveTermRoute(segments: string[]): Promise<ResolvedRoute | null> {
  let prefix: string | undefined;
  let taxonomySlug: string;
  let termSlug: string;

  if (segments.length === 2) {
    [taxonomySlug, termSlug] = segments;
  } else if (segments.length === 3) {
    [prefix, taxonomySlug, termSlug] = segments;
  } else {
    return null;
  }

  if (prefix) {
    const contentType = await findContentTypeBySegment(prefix);
    if (!contentType) return null;
  }

  const taxonomy = await db.query.taxonomies.findFirst({
    where: eq(taxonomies.slug, taxonomySlug),
    columns: { id: true },
  });
  if (!taxonomy) return null;

  const term = await db.query.taxonomyTerms.findFirst({
    where: and(eq(taxonomyTerms.taxonomyId, taxonomy.id), eq(taxonomyTerms.slug, termSlug)),
    columns: { id: true },
  });
  if (!term) return null;

  return { taxonomyTermId: term.id };
}

async function resolveRoute(path: string, locale: string, previewContentId?: string): Promise<ResolvedRoute> {
  const cleanPath = normalizeRoutePath(path, locale);

  // Preview content always wins, regardless of the requested path.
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

  // Home page configured through the reading setting.
  if (cleanPath === '/' || cleanPath === '') {
    const homeOption = await db.query.options.findFirst({
      where: eq(options.optionKey, 'home_page_id'),
    });
    const homeId = getHomePageId(homeOption?.optionValue);
    return homeId ? { contentId: homeId } : {};
  }

  const segments = cleanPath.split('/').filter(Boolean);
  const fullSlug = segments.join('/');

  // Exact content slug (single segment or a stored nested slug).
  const contentItem = await db.query.content.findFirst({
    where: and(
      eq(content.slug, fullSlug),
      eq(content.status, 'PUBLISHED'),
      eq(content.locale, locale)
    ),
    columns: { id: true, contentTypeId: true },
  });
  if (contentItem) {
    return { contentId: contentItem.id };
  }

  // Taxonomy term archive: /category/<term>, /post/category/<term>, ...
  const termRoute = await resolveTermRoute(segments);
  if (termRoute) return termRoute;

  // Content type archive: /blog, /shop, /post, /product, ...
  if (segments.length === 1) {
    const contentType = await findContentTypeBySegment(segments[0], true);
    if (contentType) return { contentTypeId: contentType.id };
  }

  // Content under a type/alias prefix: /blog/<slug>, /shop/<slug>, /post/<slug>
  if (segments.length === 2) {
    const [prefix, slug] = segments;
    const contentType = await findContentTypeBySegment(prefix);
    if (contentType) {
      const item = await db.query.content.findFirst({
        where: and(
          eq(content.slug, slug),
          eq(content.contentTypeId, contentType.id),
          eq(content.status, 'PUBLISHED'),
          eq(content.locale, locale)
        ),
        columns: { id: true, contentTypeId: true },
      });
      if (item) return { contentId: item.id };
    }
  }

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

async function getPostsPerPage(): Promise<number> {
  const row = await db.query.options.findFirst({
    where: eq(options.optionKey, 'posts_per_page'),
    columns: { optionValue: true },
  });
  const value = Number(row?.optionValue ?? 10);
  return Number.isFinite(value) && value > 0 ? value : 10;
}

function mapArchiveItem(item: any): ContentCard {
  return {
    id: item.id,
    title: item.title,
    slug: item.slug,
    excerpt: item.excerpt,
    image: item.featuredImage
      ? { url: item.featuredImage.url, altText: item.featuredImage.altText }
      : null,
    terms: (item.terms ?? []).map((entry: any) => ({
      id: entry.term.id,
      name: entry.term.name,
      slug: entry.term.slug,
      taxonomy: entry.term.taxonomy.slug,
    })),
    fields: Object.fromEntries((item.meta ?? []).map((row: any) => [row.metaKey, row.metaValue])),
    contentType: item.contentType?.slug ?? 'content',
    publishedAt: item.publishedAt,
  };
}

const contentArchiveWith = {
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
} as const;

interface ArchivePageInput {
  contentType: {
    id: string;
    name: string;
    slug: string;
    pluralLabel: string | null;
    singularLabel: string | null;
    hasArchive: boolean;
    singleton: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
  locale: string;
  title: string;
  description?: string;
  items: any[];
  currentPage: number;
  totalItems: number;
  perPage: number;
}

function buildArchivePage(input: ArchivePageInput): ContentPage {
  const { contentType, locale, title, description, items, currentPage, totalItems, perPage } = input;
  const cards: ContentCard[] = items.map(mapArchiveItem);
  return {
    id: contentType.id,
    contentTypeId: contentType.id,
    contentTypeSlug: contentType.slug,
    authorId: '',
    parentId: null,
    locale,
    title,
    slug: contentType.slug,
    excerpt: null,
    body: { type: 'doc', content: [] },
    status: 'PUBLISHED',
    seo: {},
    featuredImageId: null,
    publishedAt: new Date(),
    createdAt: contentType.createdAt ?? new Date(),
    updatedAt: contentType.updatedAt ?? new Date(),
    fields: {},
    listing: {
      title,
      description: description ?? '',
      items: cards,
      pagination: {
        currentPage,
        totalPages: Math.max(1, Math.ceil(totalItems / perPage)),
        totalItems,
      },
    },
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

async function getArchivePage(
  contentTypeId: string,
  locale: string,
  requestedPage = 1,
  perPage = 10
): Promise<ContentPage | null> {
  const contentType = await db.query.contentTypes.findFirst({
    where: eq(contentTypes.id, contentTypeId),
  });

  if (!contentType) return null;

  const where = and(
    eq(content.contentTypeId, contentTypeId),
    eq(content.status, 'PUBLISHED'),
    eq(content.locale, locale)
  );

  const [totalRow] = await db.select({ value: count() }).from(content).where(where);
  const totalItems = Number(totalRow?.value ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const currentPage = Math.min(Math.max(requestedPage, 1), totalPages);

  const posts = await db.query.content.findMany({
    where,
    orderBy: desc(content.publishedAt),
    limit: perPage,
    offset: (currentPage - 1) * perPage,
    with: contentArchiveWith,
  });

  return buildArchivePage({
    contentType,
    locale,
    title: contentType.pluralLabel || contentType.name,
    items: posts,
    currentPage,
    totalItems,
    perPage,
  });
}

async function getTermArchivePage(
  taxonomyTermId: string,
  locale: string,
  requestedPage = 1,
  perPage = 10
): Promise<ContentPage | null> {
  const term = await db.query.taxonomyTerms.findFirst({
    where: eq(taxonomyTerms.id, taxonomyTermId),
    with: { taxonomy: true },
  });
  if (!term) return null;

  const termRows = await db.select({ contentId: contentTerms.contentId })
    .from(contentTerms)
    .where(eq(contentTerms.taxonomyTermId, taxonomyTermId));
  const ids = termRows.map((row) => row.contentId);

  const allItems = ids.length === 0 ? [] : await db.query.content.findMany({
    where: and(
      inArray(content.id, ids),
      eq(content.status, 'PUBLISHED'),
      eq(content.locale, locale)
    ),
    orderBy: desc(content.publishedAt),
    with: contentArchiveWith,
  });

  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const currentPage = Math.min(Math.max(requestedPage, 1), totalPages);
  const items = allItems.slice((currentPage - 1) * perPage, currentPage * perPage);

  const linkedType = await db.query.contentTypeTaxonomy.findFirst({
    where: eq(contentTypeTaxonomy.taxonomyId, term.taxonomyId),
    with: { contentType: true },
  });
  const contentType = allItems[0]?.contentType ?? linkedType?.contentType ?? {
    id: term.taxonomy.id,
    name: term.taxonomy.name,
    slug: term.taxonomy.slug,
    pluralLabel: term.taxonomy.name,
    singularLabel: term.taxonomy.name,
    hasArchive: false,
    singleton: false,
    createdAt: term.taxonomy.createdAt,
    updatedAt: term.taxonomy.updatedAt,
  };

  return buildArchivePage({
    contentType,
    locale,
    title: term.name,
    description: term.description ?? '',
    items,
    currentPage,
    totalItems,
    perPage,
  });
}

async function buildSearchPage(
  locale: string,
  query: string,
  requestedPage = 1,
  perPage = 10
): Promise<ContentPage> {
  const where = and(
    eq(content.status, 'PUBLISHED'),
    eq(content.locale, locale),
    query
      ? or(
          like(content.title, `%${query}%`),
          like(content.excerpt || '', `%${query}%`),
          like(content.slug, `%${query}%`)
        )
      : sql`true`
  );

  const [totalRow] = await db.select({ value: count() }).from(content).where(where);
  const totalResults = Number(totalRow?.value ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalResults / perPage));
  const currentPage = Math.min(Math.max(requestedPage, 1), totalPages);

  const results = await db.query.content.findMany({
    where,
    orderBy: desc(content.publishedAt),
    limit: perPage,
    offset: (currentPage - 1) * perPage,
    with: contentArchiveWith,
  });

  const cards: ContentCard[] = results.map(mapArchiveItem);

  return {
    id: 'search',
    contentTypeId: '',
    contentTypeSlug: 'search',
    authorId: '',
    parentId: null,
    locale,
    title: 'Search',
    slug: 'search',
    excerpt: null,
    body: { type: 'doc', content: [] },
    status: 'PUBLISHED',
    seo: {},
    featuredImageId: null,
    publishedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    fields: {},
    search: {
      query,
      results: cards,
      totalResults,
      currentPage,
      totalPages,
    },
    contentType: {
      id: '',
      name: 'Search',
      slug: 'search',
      pluralLabel: 'Search',
      singularLabel: 'Search',
      hasArchive: false,
      singleton: true,
    },
    author: { id: '', name: null, email: '', avatarUrl: null },
    featuredImage: null,
    terms: [],
  };
}

/**
 * Resolves the value a location rule compares against, in the public SSR context.
 *
 * Unlike the admin resolver (field-groups.ts:resolveRuleValue), there is no
 * authenticated user here, so `user_role` and `template` cannot match and return
 * `null`. Every other rule type is resolved against the current `page`.
 */
async function resolveRuleValuesSSR(keys: readonly string[], page: ContentPage): Promise<Array<string | null>> {
  const parsed = keys.map((key) => JSON.parse(key) as [string, string]);
  const values = new Map<string, string>();
  const taxonomySlugs = parsed.filter(([param]) => param === 'taxonomy').map(([, value]) => value);
  const termSlugs = parsed.filter(([param]) => param === 'term').map(([, value]) => value);
  const [taxonomyRows, termRows] = await Promise.all([
    taxonomySlugs.length === 0 ? [] : db.select({ slug: taxonomies.slug })
      .from(contentTerms)
      .innerJoin(taxonomyTerms, eq(contentTerms.taxonomyTermId, taxonomyTerms.id))
      .innerJoin(taxonomies, eq(taxonomyTerms.taxonomyId, taxonomies.id))
      .where(and(eq(contentTerms.contentId, page.id), inArray(taxonomies.slug, taxonomySlugs))),
    termSlugs.length === 0 ? [] : db.select({ slug: taxonomyTerms.slug })
      .from(contentTerms)
      .innerJoin(taxonomyTerms, eq(contentTerms.taxonomyTermId, taxonomyTerms.id))
      .where(and(eq(contentTerms.contentId, page.id), inArray(taxonomyTerms.slug, termSlugs))),
  ]);

  for (const row of taxonomyRows) values.set(`taxonomy:${row.slug}`, row.slug);
  for (const row of termRows) values.set(`term:${row.slug}`, row.slug);

  return parsed.map(([param, value]) => {
    if (param === 'content_type') return page.contentTypeSlug;
    if (param === 'content_slug') return page.slug;
    if (param === 'post_status') return page.status.toLowerCase();
    if (param === 'user_role' || param === 'template') return null;
    return values.get(`${param}:${value}`) ?? null;
  });
}

// Type alias for the resolved field type group structure using ResolvedFieldNode from field-type-merger
type ResolvedFieldTypeGroup = {
  id: string;
  name: string;
  slug: string;
  key: string;
  position: string;
  style: string;
  active: boolean;
  locationRules: unknown;
  meta: unknown;
  fields: ResolvedFieldNode[];
};

async function resolveFieldTypeGroupsForContent(page: ContentPage): Promise<Array<ResolvedFieldTypeGroup>> {
  const groups = await db.query.fieldTypeGroups.findMany({
    where: eq(fieldTypeGroups.active, true),
  });
  const ruleValueLoader = createDataLoader<string, string | null>(async (keys) => {
    return resolveRuleValuesSSR(keys, page);
  });

  const resolved: ResolvedFieldTypeGroup[] = [];

  for (const group of groups) {
    const rules = group.locationRules as Array<Array<{ param: string; operator: string; value: string }>>;
    let matches = true;

    for (const ruleGroup of rules) {
      let groupMatches = false;

      const values = await Promise.all(ruleGroup.map((rule) => ruleValueLoader.load(JSON.stringify([rule.param, rule.value]))));
      for (const [index, rule] of ruleGroup.entries()) {
        const value = values[index];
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
      // Clean cut: build the field tree from the normalized tables;
      // no longer reads the legacy JSONB `group.fields`.
      const resolvedFields = await resolveFieldGroupTree(group.id);
      resolved.push({
        id: group.id,
        name: group.name,
        slug: group.slug,
        key: group.key,
        position: group.position,
        style: group.style,
        active: group.active,
        locationRules: group.locationRules,
        meta: group.meta,
        fields: resolvedFields,
      });
    }
  }

  return resolved;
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

  // The themes table is the source of truth for the active theme (same source
  // used by SSR). Fall back to the option for databases without theme rows.
  let activeTheme: string | null = null;
  try {
    const activeRow = await db.query.themes.findFirst({
      where: eq(themes.status, 'ACTIVE'),
      columns: { slug: true },
    });
    activeTheme = activeRow?.slug ?? null;
  } catch {
    // Keep the option fallback when the themes table is unavailable.
  }

  return {
    title: (settingsMap.get('site_title') as string) || 'OkCMS',
    tagline: (settingsMap.get('site_tagline') as string) || '',
    url: (settingsMap.get('site_url') as string) || process.env.APP_URL || 'http://localhost:3000',
    adminUrl: (settingsMap.get('admin_url') as string) || '/admin',
    theme: activeTheme || (settingsMap.get('active_theme') as string) || 'default',
    themeConfig: (settingsMap.get('theme_config') as Record<string, unknown>) || {},
    defaultLocale: (settingsMap.get('default_locale') as string) || 'en',
    activeLocales: (settingsMap.get('active_locales') as string[]) || ['en'],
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
