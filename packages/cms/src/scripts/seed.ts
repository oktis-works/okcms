import { db, closePool } from '../server/db';
import {
  users, roles, permissions, userRoles, rolePermissions,
  contentTypes, taxonomies, options, locales, localeFallback, themes,
  fieldTypeExtensions, contentTypeTaxonomy, taxonomyTerms, contentTerms, content,
  contentMeta, localeStrings,
} from '../server/db/schema';
import {
  DEFAULT_FALLBACKS,
  namespaceForPlugin,
  checksumOf,
} from '../server/modules/i18n-service';
import { closeI18nCache } from '../server/middleware/i18n-cache';
import { hashPassword } from '../server/utils/password';
import { and, eq } from 'drizzle-orm';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// The marker follows the package version: every release runs the idempotent
// seed once and refreshes it.
const SEED_VERSION = JSON.parse(
  readFileSync(resolve(__dirname, '../../package.json'), 'utf-8')
).version as string;
const SEED_VERSION_KEY = 'seed.version';
const TEMPLATE_THEMES: Record<string, string> = {
  default: 'default',
  blog: 'blog',
  ecommerce: 'ecommerce',
  minimal: 'minimal',
};

/**
 * Resolve the template from the project theme directory. Scaffolded projects
 * only contain the theme of their template (or only the headless marker), so
 * the theme manifest identifies the seed safely on every `db:seed` run.
 */
function detectTemplate(): string {
  const envTemplate = process.env.OKCMS_TEMPLATE;
  if (envTemplate && TEMPLATE_THEMES[envTemplate]) return envTemplate;

  const themesDir = resolve(process.cwd(), 'themes');
  if (!existsSync(themesDir)) return 'minimal';

  const publicThemes: string[] = [];
  let hasHeadless = false;
  let hasThemeDirectory = false;

  for (const entry of readdirSync(themesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = resolve(themesDir, entry.name, 'theme.json');
    if (!existsSync(manifestPath)) continue;
    hasThemeDirectory = true;
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
      if (manifest.headless === true) {
        hasHeadless = true;
        continue;
      }
      const slug = typeof manifest.slug === 'string' ? manifest.slug : entry.name;
      if (TEMPLATE_THEMES[slug]) publicThemes.push(slug);
    } catch {
      // Ignore malformed manifests here; theme build reports them.
    }
  }

  if (publicThemes.length > 0) {
    for (const known of ['default', 'blog', 'ecommerce']) {
      if (publicThemes.includes(known)) return known;
    }
    return 'default';
  }
  if (hasHeadless || !hasThemeDirectory) return 'minimal';
  return 'default';
}

async function seed(ifEmpty?: boolean, template?: string) {
  const templateName = template && TEMPLATE_THEMES[template] ? template : detectTemplate();
  console.log(`🌱 Seeding database (template: ${templateName})...`);

  try {
    // --if-empty skips only when the seed marker matches this package version.
    if (ifEmpty) {
      const marker = await db.query.options.findFirst({
        where: eq(options.optionKey, SEED_VERSION_KEY),
      });
      if (marker && marker.optionValue === SEED_VERSION) {
        console.log(`✅ Database already seeded (seed ${SEED_VERSION}), skipping (--if-empty)`);
        return;
      }
    }

    // One transaction: a failure or interruption rolls back the whole seed,
    // so the database never keeps a partial seed.
    await db.transaction(async (tx) => {
    // 1. Create permissions
    console.log('  Creating permissions...');
    const permissionList = [
      // Content permissions
      { name: 'Read Content', slug: 'content:read', resource: 'content', action: 'read' },
      { name: 'Write Content', slug: 'content:write', resource: 'content', action: 'write' },
      { name: 'Publish Content', slug: 'content:publish', resource: 'content', action: 'publish' },
      { name: 'Delete Content', slug: 'content:delete', resource: 'content', action: 'delete' },
      // Media permissions
      { name: 'Read Media', slug: 'media:read', resource: 'media', action: 'read' },
      { name: 'Write Media', slug: 'media:write', resource: 'media', action: 'write' },
      { name: 'Delete Media', slug: 'media:delete', resource: 'media', action: 'delete' },
      // User permissions
      { name: 'Read Users', slug: 'users:read', resource: 'users', action: 'read' },
      { name: 'Write Users', slug: 'users:write', resource: 'users', action: 'write' },
      { name: 'Delete Users', slug: 'users:delete', resource: 'users', action: 'delete' },
      // Settings permissions
      { name: 'Read Settings', slug: 'settings:read', resource: 'settings', action: 'read' },
      { name: 'Write Settings', slug: 'settings:write', resource: 'settings', action: 'write' },
      { name: 'Delete Settings', slug: 'settings:delete', resource: 'settings', action: 'delete' },
      // Theme permissions
      { name: 'Read Themes', slug: 'themes:read', resource: 'themes', action: 'read' },
      { name: 'Write Themes', slug: 'themes:write', resource: 'themes', action: 'write' },
      // Plugin permissions
      { name: 'Read Plugins', slug: 'plugins:read', resource: 'plugins', action: 'read' },
      { name: 'Write Plugins', slug: 'plugins:write', resource: 'plugins', action: 'write' },
      { name: 'Delete Plugins', slug: 'plugins:delete', resource: 'plugins', action: 'delete' },
      // Webhook permissions
      { name: 'Read Webhooks', slug: 'webhooks:read', resource: 'webhooks', action: 'read' },
      { name: 'Write Webhooks', slug: 'webhooks:write', resource: 'webhooks', action: 'write' },
      { name: 'Delete Webhooks', slug: 'webhooks:delete', resource: 'webhooks', action: 'delete' },
      // API Key permissions
      { name: 'Read API Keys', slug: 'api-keys:read', resource: 'api-keys', action: 'read' },
      { name: 'Write API Keys', slug: 'api-keys:write', resource: 'api-keys', action: 'write' },
      { name: 'Delete API Keys', slug: 'api-keys:delete', resource: 'api-keys', action: 'delete' },
      // Comment permissions
      { name: 'Read Comments', slug: 'comments:read', resource: 'comments', action: 'read' },
      { name: 'Write Comments', slug: 'comments:write', resource: 'comments', action: 'write' },
      { name: 'Delete Comments', slug: 'comments:delete', resource: 'comments', action: 'delete' },
      // Taxonomy permissions
      { name: 'Read Taxonomies', slug: 'taxonomies:read', resource: 'taxonomies', action: 'read' },
      { name: 'Write Taxonomies', slug: 'taxonomies:write', resource: 'taxonomies', action: 'write' },
      { name: 'Delete Taxonomies', slug: 'taxonomies:delete', resource: 'taxonomies', action: 'delete' },
      // Menu permissions
      { name: 'Read Menus', slug: 'menus:read', resource: 'menus', action: 'read' },
      { name: 'Write Menus', slug: 'menus:write', resource: 'menus', action: 'write' },
      { name: 'Delete Menus', slug: 'menus:delete', resource: 'menus', action: 'delete' },
      // Audit permissions
      { name: 'Read Audit Logs', slug: 'audit:read', resource: 'audit', action: 'read' },
      // i18n permissions
      { name: 'Read i18n', slug: 'i18n:read', resource: 'i18n', action: 'read' },
      { name: 'Write i18n', slug: 'i18n:write', resource: 'i18n', action: 'write' },
      // Field Type permissions
      { name: 'Read Field Types', slug: 'field-types:read', resource: 'field-types', action: 'read' },
      { name: 'Write Field Types', slug: 'field-types:write', resource: 'field-types', action: 'write' },
      { name: 'Delete Field Types', slug: 'field-types:delete', resource: 'field-types', action: 'delete' },
    ];

    for (const perm of permissionList) {
      await tx.insert(permissions).values(perm).onConflictDoNothing();
    }

    // 2. Create roles
    console.log('  Creating roles...');
    const roleList = [
      { name: 'Administrator', slug: 'admin', description: 'Full access to all features', isSystem: true },
      { name: 'Editor', slug: 'editor', description: 'Can manage content and media', isSystem: true },
      { name: 'Author', slug: 'author', description: 'Can create and edit own content', isSystem: true },
    ];
    for (const role of roleList) {
      await tx.insert(roles).values(role).onConflictDoNothing();
    }

    const adminRole = await tx.query.roles.findFirst({ where: eq(roles.slug, 'admin') });
    const editorRole = await tx.query.roles.findFirst({ where: eq(roles.slug, 'editor') });
    const authorRole = await tx.query.roles.findFirst({ where: eq(roles.slug, 'author') });
    if (!adminRole || !editorRole || !authorRole) {
      throw new Error('Default roles could not be created');
    }

    // 3. Assign permissions to roles
    console.log('  Assigning permissions to roles...');
    const allPermissions = await tx.query.permissions.findMany();
    const assignPermissions = async (roleId: string, permissionIds: string[]) => {
      for (const permissionId of permissionIds) {
        await tx.insert(rolePermissions).values({ roleId, permissionId }).onConflictDoNothing();
      }
    };

    // Admin gets all permissions
    await assignPermissions(adminRole.id, allPermissions.map(p => p.id));

    // Editor gets content, media, comments, taxonomies, menus
    const editorPerms = allPermissions
      .filter(p => ['content', 'media', 'comments', 'taxonomies', 'menus', 'settings'].includes(p.resource))
      .map(p => p.id);
    await assignPermissions(editorRole.id, editorPerms);

    // Author gets content:read, content:write (own), media:read, media:write (own)
    const authorPerms = allPermissions
      .filter(p => ['content:read', 'content:write', 'media:read', 'media:write', 'comments:read'].includes(p.slug))
      .map(p => p.id);
    await assignPermissions(authorRole.id, authorPerms);

    // 4. Create admin user
    console.log('  Creating admin user...');
    let adminUser = await tx.query.users.findFirst({
      where: eq(users.email, 'admin@okcms.local'),
    });
    if (!adminUser) {
      const passwordHash = await hashPassword('admin123');
      await tx.insert(users).values({
        email: 'admin@okcms.local',
        passwordHash,
        name: 'Admin User',
        status: 'ACTIVE',
        locale: 'en',
        timezone: 'UTC',
      }).onConflictDoNothing();
      adminUser = await tx.query.users.findFirst({
        where: eq(users.email, 'admin@okcms.local'),
      });
    }
    if (!adminUser) {
      throw new Error('Admin user could not be created');
    }

    // Assign admin role to admin user
    await tx.insert(userRoles).values({ userId: adminUser.id, roleId: adminRole.id }).onConflictDoNothing();

    // 5. Create default content types
    console.log('  Creating content types...');
    
    // Post type
    let postType = await tx.query.contentTypes.findFirst({
      where: eq(contentTypes.slug, 'post'),
    });
    if (!postType) {
      await tx.insert(contentTypes).values({
        name: 'Post',
        slug: 'post',
        pluralLabel: 'Posts',
        singularLabel: 'Post',
        hasArchive: true,
        singleton: false,
        supports: { title: true, editor: true, excerpt: true, featuredImage: true, seo: true, revisions: true, customFields: true },
        defaultFields: {},
        meta: {},
      }).onConflictDoNothing();
      postType = await tx.query.contentTypes.findFirst({
        where: eq(contentTypes.slug, 'post'),
      });
    }
    if (!postType) {
      throw new Error('Content type post could not be created');
    }

    // Page type
    let pageType = await tx.query.contentTypes.findFirst({
      where: eq(contentTypes.slug, 'page'),
    });
    if (!pageType) {
      await tx.insert(contentTypes).values({
        name: 'Page',
        slug: 'page',
        pluralLabel: 'Pages',
        singularLabel: 'Page',
        hasArchive: false,
        singleton: false,
        supports: { title: true, editor: true, featuredImage: true, seo: true, revisions: true, customFields: true },
        defaultFields: {},
        meta: {},
      }).onConflictDoNothing();
      pageType = await tx.query.contentTypes.findFirst({
        where: eq(contentTypes.slug, 'page'),
      });
    }
    if (!pageType) {
      throw new Error('Content type page could not be created');
    }

    // 6. Create default taxonomies
    console.log('  Creating taxonomies...');
    let categoryTax = await tx.query.taxonomies.findFirst({
      where: eq(taxonomies.slug, 'category'),
    });
    if (!categoryTax) {
      await tx.insert(taxonomies).values({
        name: 'Category',
        slug: 'category',
        hierarchical: true,
        labels: { singular: 'Category', plural: 'Categories' },
        meta: {},
      }).onConflictDoNothing();
      categoryTax = await tx.query.taxonomies.findFirst({
        where: eq(taxonomies.slug, 'category'),
      });
    }
    if (!categoryTax) {
      throw new Error('Taxonomy category could not be created');
    }

    let tagTax = await tx.query.taxonomies.findFirst({
      where: eq(taxonomies.slug, 'tag'),
    });
    if (!tagTax) {
      await tx.insert(taxonomies).values({
        name: 'Tag',
        slug: 'tag',
        hierarchical: false,
        labels: { singular: 'Tag', plural: 'Tags' },
        meta: {},
      }).onConflictDoNothing();
      tagTax = await tx.query.taxonomies.findFirst({
        where: eq(taxonomies.slug, 'tag'),
      });
    }
    if (!tagTax) {
      throw new Error('Taxonomy tag could not be created');
    }

    // Attach taxonomies to post type
    for (const tax of [categoryTax, tagTax]) {
      await tx.insert(contentTypeTaxonomy).values({
        contentTypeId: postType.id,
        taxonomyId: tax.id,
      }).onConflictDoNothing();
    }

    // 7. Create default options
    console.log('  Creating default options...');
    const defaultOptions: Array<{
      optionKey: string;
      optionValue: unknown;
      group: string;
      type: 'string' | 'number' | 'boolean' | 'json' | 'secret';
      visibility: 'public' | 'admin' | 'secret';
    }> = [
      { optionKey: 'site_title', optionValue: 'OkCMS', group: 'general', type: 'string', visibility: 'public' },
      { optionKey: 'site_tagline', optionValue: 'Headless CMS with Admin SPA, SSR Themes, Plugins, i18n', group: 'general', type: 'string', visibility: 'public' },
      { optionKey: 'site_url', optionValue: process.env.APP_URL || 'http://localhost:3000', group: 'general', type: 'string', visibility: 'public' },
      { optionKey: 'admin_url', optionValue: '/admin', group: 'general', type: 'string', visibility: 'admin' },
      { optionKey: 'default_locale', optionValue: 'en', group: 'i18n', type: 'string', visibility: 'admin' },
      { optionKey: 'active_locales', optionValue: ['en'], group: 'i18n', type: 'json', visibility: 'admin' },
      { optionKey: 'locale_in_url', optionValue: true, group: 'i18n', type: 'boolean', visibility: 'admin' },
      { optionKey: 'timezone', optionValue: 'UTC', group: 'general', type: 'string', visibility: 'public' },
      { optionKey: 'date_format', optionValue: 'DD/MM/YYYY', group: 'general', type: 'string', visibility: 'public' },
      { optionKey: 'time_format', optionValue: 'HH:mm', group: 'general', type: 'string', visibility: 'public' },
      { optionKey: 'posts_per_page', optionValue: 10, group: 'reading', type: 'number', visibility: 'admin' },
      { optionKey: 'active_theme', optionValue: templateName, group: 'theme', type: 'string', visibility: 'admin' },
      { optionKey: 'theme_config', optionValue: {}, group: 'theme', type: 'json', visibility: 'admin' },
      { optionKey: 'seo.config', optionValue: { enabled: true, includeLocaleInUrl: true, defaultChangefreq: 'weekly', defaultPriority: 0.5, excludedContentTypes: [], excludedTaxonomies: [], maxUrlsPerSitemap: 50000, pingSearchEngines: true }, group: 'seo', type: 'json', visibility: 'admin' },
      { optionKey: 'seo.robots', optionValue: { rules: [{ userAgent: '*', allow: ['/'], disallow: ['/admin/', '/api/'] }], sitemap: '' }, group: 'seo', type: 'json', visibility: 'admin' },
      { optionKey: 'media.storage', optionValue: { driver: 'local', fallback: ['local'], drivers: { local: { path: './storage/media', url: '/storage/media' } } }, group: 'media', type: 'json', visibility: 'secret' },
    ];

    for (const opt of defaultOptions) {
      // `null` marks an optional option that is not configured yet; the
      // column is NOT NULL, so it is simply not persisted.
      if (opt.optionValue === null) continue;

      await tx.insert(options).values(opt).onConflictDoNothing();
    }

    // 7.1. Seed core storage translation strings (drivers + field labels)
    console.log('  Seeding storage translation strings...');
    const storageStrings: Array<{ key: string; value: string }> = [
      { key: 'storageDriver.local', value: 'Local' },
      { key: 'storageDriver.s3', value: 'S3' },
      { key: 'storageDriver.r2', value: 'R2' },
      { key: 'storageDriver.minio', value: 'MinIO' },
      { key: 'storageDriver.spaces', value: 'Spaces' },
      { key: 'storageDriver.wasabi', value: 'Wasabi' },
      { key: 'storageDriver.b2', value: 'Backblaze B2' },
      { key: 'storageDriver.gcs', value: 'Google Cloud Storage' },
      { key: 'storageDriver.azure', value: 'Azure Blob Storage' },
      { key: 'storageField.directory', value: 'Directory' },
      { key: 'storageField.publicUrl', value: 'Public URL' },
      { key: 'storageField.bucket', value: 'Bucket' },
      { key: 'storageField.region', value: 'Region' },
      { key: 'storageField.accessKeyId', value: 'Access Key ID' },
      { key: 'storageField.secretAccessKey', value: 'Secret Access Key' },
      { key: 'storageField.endpointR2', value: 'Endpoint (R2)' },
      { key: 'storageField.endpoint', value: 'Endpoint' },
      { key: 'storageField.accessKey', value: 'Access Key' },
      { key: 'storageField.secretKey', value: 'Secret Key' },
      { key: 'storageField.publicUrlCdn', value: 'Public URL (CDN)' },
      { key: 'storageField.endpointS3', value: 'Endpoint (S3-compatible)' },
      { key: 'storageField.keyId', value: 'Key ID' },
      { key: 'storageField.applicationKey', value: 'Application Key' },
      { key: 'storageField.projectId', value: 'Project ID' },
      { key: 'storageField.credentialsJson', value: 'Credentials JSON' },
      { key: 'storageField.accountName', value: 'Account Name' },
      { key: 'storageField.accountKey', value: 'Account Key' },
      { key: 'storageField.container', value: 'Container' },
    ];

    const storageLocales = ['en', 'pt-BR'];
    for (const locale of storageLocales) {
      for (const str of storageStrings) {
        await tx.insert(localeStrings).values({
          namespace: 'cms',
          key: str.key,
          locale,
          value: str.value,
          description: 'Storage settings UI string',
          isObsolete: false,
          checksum: checksumOf(str.value),
        }).onConflictDoNothing();
      }
    }

    // 8. Initialize locales
    console.log('  Initializing locales...');
    const defaultLocales: Array<{
      code: string;
      name: string;
      nativeName: string;
      direction: 'ltr' | 'rtl';
      dateFormat: string;
      timeFormat: string;
      numberFormat: string;
      currency: string;
      isActive: boolean;
      isRtl: boolean;
      pluralRules: Record<string, string>;
    }> = [
      { code: 'pt-BR', name: 'Portuguese (Brazil)', nativeName: 'Portuguese (Brazil)', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'pt-BR', currency: 'BRL', isActive: true, isRtl: false, pluralRules: { zero: 'nenhum', one: 'um', other: 'outros' } },
      { code: 'en', name: 'English (US)', nativeName: 'English', direction: 'ltr', dateFormat: 'MM/DD/YYYY', timeFormat: 'hh:mm a', numberFormat: 'en-US', currency: 'USD', isActive: true, isRtl: false, pluralRules: { zero: 'none', one: 'one', other: 'other' } },
      { code: 'es-ES', name: 'Spanish (Spain)', nativeName: 'Español', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'es-ES', currency: 'EUR', isActive: false, isRtl: false, pluralRules: { zero: 'ninguno', one: 'uno', other: 'otros' } },
      { code: 'fr-FR', name: 'French (France)', nativeName: 'Français', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'fr-FR', currency: 'EUR', isActive: false, isRtl: false, pluralRules: { zero: 'aucun', one: 'un', other: 'autres' } },
      { code: 'de-DE', name: 'German (Germany)', nativeName: 'Deutsch', direction: 'ltr', dateFormat: 'DD.MM.YYYY', timeFormat: 'HH:mm', numberFormat: 'de-DE', currency: 'EUR', isActive: false, isRtl: false, pluralRules: { zero: 'keine', one: 'eine', other: 'andere' } },
      { code: 'it-IT', name: 'Italian (Italy)', nativeName: 'Italiano', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'it-IT', currency: 'EUR', isActive: false, isRtl: false, pluralRules: { zero: 'nessuno', one: 'uno', other: 'altri' } },
      { code: 'pt-PT', name: 'Portuguese (Portugal)', nativeName: 'Portuguese (Portugal)', direction: 'ltr', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'pt-PT', currency: 'EUR', isActive: false, isRtl: false, pluralRules: { zero: 'nenhum', one: 'um', other: 'outros' } },
      { code: 'ru-RU', name: 'Russian (Russia)', nativeName: 'Русский', direction: 'ltr', dateFormat: 'DD.MM.YYYY', timeFormat: 'HH:mm', numberFormat: 'ru-RU', currency: 'RUB', isActive: false, isRtl: false, pluralRules: { zero: 'нет', one: 'один', other: 'другие' } },
      { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '中文 (简体)', direction: 'ltr', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'zh-CN', currency: 'CNY', isActive: false, isRtl: false, pluralRules: { other: '其他' } },
      { code: 'ja-JP', name: 'Japanese (Japan)', nativeName: '日本語', direction: 'ltr', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'ja-JP', currency: 'JPY', isActive: false, isRtl: false, pluralRules: { other: '他' } },
      { code: 'ko-KR', name: 'Korean (Korea)', nativeName: '한국어', direction: 'ltr', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'ko-KR', currency: 'KRW', isActive: false, isRtl: false, pluralRules: { other: '다른' } },
      { code: 'ar-SA', name: 'Arabic (Saudi Arabia)', nativeName: 'العربية', direction: 'rtl', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'ar-SA', currency: 'SAR', isActive: false, isRtl: true, pluralRules: { zero: 'لا شيء', one: 'واحد', two: 'اثنان', few: 'بضع', many: 'كثير', other: 'أخرى' } },
      { code: 'he-IL', name: 'Hebrew (Israel)', nativeName: 'עברית', direction: 'rtl', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm', numberFormat: 'he-IL', currency: 'ILS', isActive: false, isRtl: true, pluralRules: { one: 'אחד', two: 'שניים', other: 'אחרים' } },
      { code: 'fa-IR', name: 'Persian (Iran)', nativeName: 'فارسی', direction: 'rtl', dateFormat: 'YYYY/MM/DD', timeFormat: 'HH:mm', numberFormat: 'fa-IR', currency: 'IRR', isActive: false, isRtl: true, pluralRules: { zero: 'هیچ', one: 'یک', other: 'دیگر' } },
    ];

    for (const locale of defaultLocales) {
      await tx.insert(locales).values(locale).onConflictDoNothing();
    }

    // 8.1. Seed the default i18n fallback chains
    console.log('  Initializing i18n fallback chains...');
    for (const [locale, fallbacks] of Object.entries(DEFAULT_FALLBACKS)) {
      for (const [index, fallbackLocale] of fallbacks.entries()) {
        await tx.insert(localeFallback).values({
          locale,
          fallbackLocale,
          priority: index + 1,
        }).onConflictDoNothing();
      }
    }

    // 9. Create template theme entry (headless marker for minimal)
    console.log(`  Creating theme entry (${templateName})...`);
    const themeNames: Record<string, string> = {
      default: 'Default Theme',
      blog: 'Blog Editorial Theme',
      ecommerce: 'E-commerce Theme',
      minimal: 'Minimal Headless Theme',
    };
    let templateTheme = await tx.query.themes.findFirst({
      where: eq(themes.slug, templateName),
    });
    if (!templateTheme) {
      await tx.insert(themes).values({
        name: themeNames[templateName] || templateName,
        slug: templateName,
        status: 'ACTIVE',
        engine: templateName === 'minimal' ? 'headless' : 'react',
        config: {},
        manifest: templateName === 'minimal' ? { headless: true } : {},
        build: {},
        activatedAt: new Date(),
      }).onConflictDoNothing();
      templateTheme = await tx.query.themes.findFirst({
        where: eq(themes.slug, templateName),
      });
    }

    // 9.1. Template content, home page and reading settings
    console.log(`  Seeding ${templateName} content...`);
    const seededHome = await seedTemplateContent(tx, templateName, {
      adminUserId: adminUser.id,
      defaultLocale: adminUser.locale || 'en',
      postType,
      pageType,
    });

    // Connect the seeded home page to the reading setting used by `/`.
    if (seededHome?.id) {
      const homeOption = await tx.query.options.findFirst({
        where: eq(options.optionKey, 'home_page_id'),
      });
      const configured = homeOption?.optionValue as { id?: string } | string | null | undefined;
      const configuredId = typeof configured === 'string' ? configured : configured?.id;
      if (!configuredId) {
        await tx.insert(options).values({
          optionKey: 'home_page_id',
          optionValue: { id: seededHome.id },
          group: 'reading',
          type: 'json',
          visibility: 'admin',
        }).onConflictDoUpdate({
          target: options.optionKey,
          set: { optionValue: { id: seededHome.id }, updatedAt: new Date() },
        });
      }
    }

    // 10. Register core field types (ACF-inspired: 35 types across 6 categories)
    console.log('  Registering core field types...');
    const coreFieldTypes = [
      // --- Basic (7) ---
      { type: 'text', label: 'Text', category: 'basic', icon: 'Type', configSchema: { type: 'object', properties: { defaultValue: { type: 'string' }, placeholder: { type: 'string' }, prepend: { type: 'string' }, append: { type: 'string' }, characterLimit: { type: 'boolean' }, maximumLength: { type: 'number' }, minimumLength: { type: 'number' } } }, supportsConditions: true },
      { type: 'textarea', label: 'Textarea', category: 'basic', icon: 'Type', configSchema: { type: 'object', properties: { defaultValue: { type: 'string' }, placeholder: { type: 'string' }, rows: { type: 'number' }, newLines: { type: 'string', enum: ['wp_auto_p', 'br', 'nl2br', 'preserve'] }, characterLimit: { type: 'boolean' }, maximumLength: { type: 'number' }, minimumLength: { type: 'number' } } }, supportsConditions: true },
      { type: 'number', label: 'Number', category: 'basic', icon: 'Hash', configSchema: { type: 'object', properties: { defaultValue: { type: 'number' }, placeholder: { type: 'string' }, minimumValue: { type: 'number' }, maximumValue: { type: 'number' }, stepSize: { type: 'number' }, prepend: { type: 'string' }, append: { type: 'string' } } }, supportsConditions: true },
      { type: 'range', label: 'Range', category: 'basic', icon: 'Target', configSchema: { type: 'object', properties: { defaultValue: { type: 'number' }, minimumValue: { type: 'number' }, maximumValue: { type: 'number' }, stepSize: { type: 'number' }, prepend: { type: 'string' }, append: { type: 'string' } } }, supportsConditions: true },
      { type: 'email', label: 'Email', category: 'basic', icon: 'Mail', configSchema: { type: 'object', properties: { defaultValue: { type: 'string' }, placeholder: { type: 'string' }, prepend: { type: 'string' }, append: { type: 'string' } } }, supportsConditions: true },
      { type: 'url', label: 'URL', category: 'basic', icon: 'Link', configSchema: { type: 'object', properties: { defaultValue: { type: 'string' }, placeholder: { type: 'string' }, prepend: { type: 'string' }, append: { type: 'string' } } }, supportsConditions: true },
      { type: 'password', label: 'Password', category: 'basic', icon: 'Lock', configSchema: { type: 'object', properties: { placeholder: { type: 'string' }, characterLimit: { type: 'boolean' }, minimumLength: { type: 'number' }, maximumLength: { type: 'number' } } }, supportsConditions: false },

      // --- Choice (5) ---
      { type: 'select', label: 'Select', category: 'choice', icon: 'ChevronDown', configSchema: { type: 'object', properties: { choices: { type: 'array' }, defaultValue: { type: 'string' }, allowNull: { type: 'boolean' }, multiple: { type: 'boolean' }, ui: { type: 'string', enum: ['select', 'radio'] }, placeholder: { type: 'string' }, returnFormat: { type: 'string', enum: ['value', 'label', 'both'] }, selectSize: { type: 'number' } } }, supportsConditions: true },
      { type: 'checkbox', label: 'Checkbox', category: 'choice', icon: 'CheckSquare', configSchema: { type: 'object', properties: { choices: { type: 'array' }, defaultValue: { type: 'array' }, layout: { type: 'string', enum: ['vertical', 'horizontal'] }, toggle: { type: 'boolean' }, allowCustom: { type: 'boolean' }, saveCustom: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['value', 'label', 'both'] } } }, supportsConditions: true },
      { type: 'radio', label: 'Radio Button', category: 'choice', icon: 'Circle', configSchema: { type: 'object', properties: { choices: { type: 'array' }, defaultValue: { type: 'string' }, layout: { type: 'string', enum: ['vertical', 'horizontal'] }, otherChoice: { type: 'boolean' }, saveOther: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['value', 'label', 'both'] } } }, supportsConditions: true },
      { type: 'button_group', label: 'Button Group', category: 'choice', icon: 'LayoutList', configSchema: { type: 'object', properties: { choices: { type: 'array' }, defaultValue: { type: 'string' }, layout: { type: 'string', enum: ['vertical', 'horizontal'] }, allowNull: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['value', 'label', 'both'] } } }, supportsConditions: true },
      { type: 'true_false', label: 'True / False', category: 'choice', icon: 'ToggleRight', configSchema: { type: 'object', properties: { message: { type: 'string' }, defaultValue: { type: 'boolean' }, ui: { type: 'boolean' }, uiOnText: { type: 'string' }, uiOffText: { type: 'string' } } }, supportsConditions: true },

      // --- Content (5) ---
      { type: 'image', label: 'Image', category: 'content', icon: 'Image', configSchema: { type: 'object', properties: { returnFormat: { type: 'string', enum: ['array', 'url', 'id'] }, previewSize: { type: 'string' }, library: { type: 'string', enum: ['all', 'image'] }, minimumWidth: { type: 'number' }, minimumHeight: { type: 'number' }, maximumWidth: { type: 'number' }, maximumHeight: { type: 'number' }, minimumFileSize: { type: 'number' }, maximumFileSize: { type: 'number' }, allowedFileTypes: { type: 'array', items: { type: 'string' } } } }, supportsConditions: false },
      { type: 'file', label: 'File', category: 'content', icon: 'File', configSchema: { type: 'object', properties: { returnFormat: { type: 'string', enum: ['array', 'url', 'id'] }, library: { type: 'string', enum: ['all'] }, minimumFileSize: { type: 'number' }, maximumFileSize: { type: 'number' }, allowedFileTypes: { type: 'array', items: { type: 'string' } } } }, supportsConditions: false },
      { type: 'oembed', label: 'oEmbed', category: 'content', icon: 'Link', configSchema: { type: 'object', properties: { width: { type: 'number' }, height: { type: 'number' } } }, supportsConditions: false },
      { type: 'wysiwyg', label: 'WYSIWYG Editor', category: 'content', icon: 'FileText', configSchema: { type: 'object', properties: { tabs: { type: 'string', enum: ['all', 'visual', 'text'] }, toolbar: { type: 'string', enum: ['full', 'basic'] }, mediaUpload: { type: 'boolean' }, delayInitialization: { type: 'boolean' } } }, supportsConditions: false },
      { type: 'gallery', label: 'Gallery', category: 'content', icon: 'Images', configSchema: { type: 'object', properties: { returnFormat: { type: 'string', enum: ['array', 'url', 'id'] }, previewSize: { type: 'string' }, library: { type: 'string', enum: ['all', 'image'] }, minimum: { type: 'number' }, maximum: { type: 'number' }, minimumWidth: { type: 'number' }, minimumHeight: { type: 'number' }, maximumWidth: { type: 'number' }, maximumHeight: { type: 'number' }, minimumFileSize: { type: 'number' }, maximumFileSize: { type: 'number' }, allowedFileTypes: { type: 'array', items: { type: 'string' } } } }, supportsConditions: false },

      // --- jQuery (6) ---
      { type: 'color_picker', label: 'Color Picker', category: 'jquery', icon: 'Palette', configSchema: { type: 'object', properties: { defaultValue: { type: 'string' }, enableOpacity: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['hex', 'hexrgba', 'rgb'] } } }, supportsConditions: true },
      { type: 'date_picker', label: 'Date Picker', category: 'jquery', icon: 'Calendar', configSchema: { type: 'object', properties: { displayFormat: { type: 'string' }, returnFormat: { type: 'string', enum: ['Ymd', 'F j, Y', 'Y-m-d', 'd/m/Y', 'm/d/Y'] }, firstDay: { type: 'number', enum: [0, 1, 2, 3, 4, 5, 6] } } }, supportsConditions: true },
      { type: 'date_time_picker', label: 'Date Time Picker', category: 'jquery', icon: 'Clock', configSchema: { type: 'object', properties: { displayFormat: { type: 'string' }, returnFormat: { type: 'string', enum: ['Ymd H:i', 'F j, Y g:i a', 'Y-m-d H:i'] }, firstDay: { type: 'number', enum: [0, 1, 2, 3, 4, 5, 6] } } }, supportsConditions: true },
      { type: 'time_picker', label: 'Time Picker', category: 'jquery', icon: 'Clock', configSchema: { type: 'object', properties: { displayFormat: { type: 'string' }, returnFormat: { type: 'string', enum: ['H:i', 'g:i a', 'h:i A'] } } }, supportsConditions: true },
      { type: 'google_map', label: 'Google Map', category: 'jquery', icon: 'MapPin', configSchema: { type: 'object', properties: { centerLatitude: { type: 'number' }, centerLongitude: { type: 'number' }, zoom: { type: 'number' }, height: { type: 'number' } } }, supportsConditions: false },
      { type: 'icon_picker', label: 'Icon Picker', category: 'jquery', icon: 'Image', configSchema: { type: 'object', properties: { iconLibrary: { type: 'string', enum: ['fontawesome', 'material', 'lucide'] }, returnFormat: { type: 'string', enum: ['name', 'html', 'both'] } } }, supportsConditions: false },

      // --- Relational (6) ---
      { type: 'link', label: 'Link', category: 'relational', icon: 'Link', configSchema: { type: 'object', properties: { returnFormat: { type: 'string', enum: ['array', 'url'] }, allowArchives: { type: 'boolean' }, allowExternalUrls: { type: 'boolean' }, allowTarget: { type: 'boolean' } } }, supportsConditions: true },
      { type: 'page_link', label: 'Page Link', category: 'relational', icon: 'FileText', configSchema: { type: 'object', properties: { postType: { type: 'string' }, allowArchives: { type: 'boolean' }, allowTaxonomies: { type: 'boolean' }, multiple: { type: 'boolean' }, allowNull: { type: 'boolean' }, allowSave: { type: 'boolean' } } }, supportsConditions: true },
      { type: 'post_object', label: 'Post Object', category: 'relational', icon: 'FileText', configSchema: { type: 'object', properties: { postType: { type: 'string' }, taxonomy: { type: 'string' }, allowNull: { type: 'boolean' }, multiple: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['array', 'object', 'id'] }, filters: { type: 'string', enum: ['search', 'post_type', 'none'] }, bidirectional: { type: 'boolean' } } }, supportsConditions: true },
      { type: 'relationship', label: 'Relationship', category: 'relational', icon: 'Link', configSchema: { type: 'object', properties: { postType: { type: 'string' }, taxonomy: { type: 'string' }, filters: { type: 'string', enum: ['search', 'post_type', 'none'] }, elements: { type: 'array', items: { type: 'string' } }, minimum: { type: 'number' }, maximum: { type: 'number' }, returnFormat: { type: 'string', enum: ['array', 'object', 'id'] }, bidirectional: { type: 'boolean' } } }, supportsConditions: true },
      { type: 'taxonomy', label: 'Taxonomy', category: 'relational', icon: 'Tag', configSchema: { type: 'object', properties: { taxonomy: { type: 'string' }, fieldType: { type: 'string', enum: ['select', 'checkbox', 'radio', 'multi_select'] }, allowNull: { type: 'boolean' }, addTerm: { type: 'boolean' }, multiple: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['array', 'object', 'id'] } } }, supportsConditions: true },
      { type: 'user', label: 'User', category: 'relational', icon: 'User', configSchema: { type: 'object', properties: { role: { type: 'string' }, allowNull: { type: 'boolean' }, multiple: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['array', 'object', 'id'] }, bidirectional: { type: 'boolean' } } }, supportsConditions: true },

      // --- Layout (6) ---
      { type: 'accordion', label: 'Accordion', category: 'layout', icon: 'Layout', configSchema: { type: 'object', properties: { open: { type: 'boolean' }, multiExpand: { type: 'boolean' }, endpoint: { type: 'string' } } }, supportsConditions: false },
      { type: 'tab', label: 'Tab', category: 'layout', icon: 'LayoutList', configSchema: { type: 'object', properties: { placement: { type: 'string', enum: ['top', 'bottom', 'left', 'right'] }, endpoint: { type: 'string' } } }, supportsConditions: false },
      { type: 'group', label: 'Group', category: 'layout', icon: 'Folder', configSchema: { type: 'object', properties: { layout: { type: 'string', enum: ['block', 'table', 'row'] }, returnFormat: { type: 'string', enum: ['array', 'block'] } } }, supportsConditions: false },
      { type: 'repeater', label: 'Repeater', category: 'layout', icon: 'Copy', configSchema: { type: 'object', properties: { minimumRows: { type: 'number' }, maximumRows: { type: 'number' }, layout: { type: 'string', enum: ['table', 'row', 'block'] }, buttonLabel: { type: 'string' }, collapsed: { type: 'boolean' } } }, supportsConditions: false },
      { type: 'flexible_content', label: 'Flexible Content', category: 'layout', icon: 'Layout', configSchema: { type: 'object', properties: { buttonLabel: { type: 'string' }, minimumLayouts: { type: 'number' }, maximumLayouts: { type: 'number' } } }, supportsConditions: false },
      { type: 'clone', label: 'Clone', category: 'layout', icon: 'Copy', configSchema: { type: 'object', properties: { fields: { type: 'array' }, display: { type: 'string', enum: ['group', 'seamless'] }, prefixFieldLabels: { type: 'boolean' }, prefixFieldNames: { type: 'boolean' }, cloneSource: { type: 'string' } } }, supportsConditions: false },

      // --- Extras (kept for backwards compatibility; not part of the 35 ACF types) ---
      { type: 'multiselect', label: 'Multiselect', category: 'choice', icon: 'CheckSquare', configSchema: { type: 'object', properties: { choices: { type: 'array' }, allowNull: { type: 'boolean' } } }, supportsConditions: true },
      { type: 'rich_text', label: 'Rich Text', category: 'content', icon: 'FileText', configSchema: { type: 'object', properties: { toolbar: { type: 'string' } } }, supportsConditions: false },
      { type: 'code', label: 'Code Editor', category: 'jquery', icon: 'Code', configSchema: { type: 'object', properties: { language: { type: 'string' } } }, supportsConditions: false },

    ];

    for (const ft of coreFieldTypes) {
      await tx.insert(fieldTypeExtensions).values({
        ...ft,
        isPluginType: false,
      }).onConflictDoNothing();
    }

    // 11. Record the seed marker last: a rolled-back seed never looks complete.
    await tx.insert(options).values({
      optionKey: SEED_VERSION_KEY,
      optionValue: SEED_VERSION,
      group: 'system',
      type: 'string',
      visibility: 'internal',
    }).onConflictDoUpdate({
      target: options.optionKey,
      set: { optionValue: SEED_VERSION, updatedAt: new Date() },
    });

    console.log('✅ Database seeded successfully!');
    console.log('');
    console.log('Default admin credentials:');
    console.log('  Email: admin@okcms.local');
    console.log('  Password: admin123');
    console.log('');
    console.log('⚠️  Please change the default password after first login!');
    });

    // Import plugin seed catalogs into the database (JSON files are
    // only seed sources; runtime always reads from `locale_strings`).
    await seedTranslationCatalogs(templateName);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exitCode = 1;
  } finally {
    // Close cache connections and the pool so the CLI exits right away instead
    // of waiting for idle timeouts.
    await closeI18nCache().catch(() => {});
    await closePool().catch(() => {});
  }
}

async function seedTranslationCatalogs(templateName: string): Promise<void> {
  // Themes no longer ship translation files - they use database content only.
  // Admin UI translations are handled separately in the admin layer.
  const projectRoot = process.cwd();
  const pluginsDir = resolve(projectRoot, 'plugins');
  if (!existsSync(pluginsDir)) return;
  for (const entry of readdirSync(pluginsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pluginDir = resolve(pluginsDir, entry.name);
    const manifestPath = resolve(pluginDir, 'plugin.json');
    if (!existsSync(manifestPath)) continue;
    let namespace = namespaceForPlugin(entry.name);
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
      if (typeof manifest.i18nNamespace === 'string' && manifest.i18nNamespace.trim()) {
        namespace = manifest.i18nNamespace.trim();
      }
    } catch {
      // Ignore malformed manifests; plugin install reports them.
    }
  }
}

interface SeedContentContext {
  adminUserId: string;
  defaultLocale: string;
}

interface SeedHomeContext extends SeedContentContext {
  postType: { id: string };
  pageType: { id: string };
}

async function ensureContentType(tx: any, data: {
  name: string;
  slug: string;
  pluralLabel: string;
  singularLabel: string;
  hasArchive: boolean;
  singleton: boolean;
  supports?: Record<string, boolean>;
}): Promise<{ id: string; slug: string; pluralLabel: string; name: string; createdAt: Date; updatedAt: Date; hasArchive: boolean; singleton: boolean }> {
  let contentType = await tx.query.contentTypes.findFirst({
    where: eq(contentTypes.slug, data.slug),
  });
  if (!contentType) {
    await tx.insert(contentTypes).values({
      ...data,
      supports: data.supports ?? { title: true, editor: true, excerpt: true, featuredImage: true, seo: true, revisions: true, customFields: true },
      defaultFields: {},
      meta: {},
    }).onConflictDoNothing();
    contentType = await tx.query.contentTypes.findFirst({
      where: eq(contentTypes.slug, data.slug),
    });
  }
  if (!contentType) throw new Error(`Content type ${data.slug} could not be created`);
  return contentType;
}

async function ensureTaxonomy(tx: any, data: {
  name: string;
  slug: string;
  hierarchical: boolean;
}): Promise<{ id: string; slug: string; name: string }> {
  let taxonomy = await tx.query.taxonomies.findFirst({
    where: eq(taxonomies.slug, data.slug),
  });
  if (!taxonomy) {
    await tx.insert(taxonomies).values({
      ...data,
      labels: { singular: data.name, plural: `${data.name}s` },
      meta: {},
    }).onConflictDoNothing();
    taxonomy = await tx.query.taxonomies.findFirst({
      where: eq(taxonomies.slug, data.slug),
    });
  }
  if (!taxonomy) throw new Error(`Taxonomy ${data.slug} could not be created`);
  return taxonomy;
}

async function ensureTerm(tx: any, taxonomyId: string, name: string, slug: string): Promise<{ id: string; slug: string; name: string }> {
  let term = await tx.query.taxonomyTerms.findFirst({
    where: and(eq(taxonomyTerms.taxonomyId, taxonomyId), eq(taxonomyTerms.slug, slug)),
  });
  if (!term) {
    await tx.insert(taxonomyTerms).values({ taxonomyId, name, slug, meta: {} }).onConflictDoNothing();
    term = await tx.query.taxonomyTerms.findFirst({
      where: and(eq(taxonomyTerms.taxonomyId, taxonomyId), eq(taxonomyTerms.slug, slug)),
    });
  }
  if (!term) throw new Error(`Term ${slug} could not be created`);
  return term;
}

async function attachTerm(tx: any, contentId: string, taxonomyTermId: string) {
  await tx.insert(contentTerms).values({ contentId, taxonomyTermId }).onConflictDoNothing();
}

async function upsertContent(tx: any, data: {
  contentTypeId: string;
  slug: string;
  title: string;
  excerpt?: string | null;
  body?: Record<string, unknown>;
  locale: string;
  authorId: string;
  // Field Group data keyed by field group key, written to content_meta.
  meta?: Record<string, unknown>;
}) {
  const existing = await tx.query.content.findFirst({
    where: and(eq(content.slug, data.slug), eq(content.contentTypeId, data.contentTypeId)),
  });
  if (existing) {
    // Keep an already-edited TipTap body; only overwrite when the seed owns it.
    const update: Record<string, unknown> = {
      title: data.title,
      excerpt: data.excerpt ?? null,
      status: 'PUBLISHED',
      publishedAt: new Date(),
    };
    if (data.body && !isTipTapDocument(existing.body as Record<string, unknown>)) {
      update.body = data.body;
    }
    await tx.update(content).set(update).where(eq(content.id, existing.id));
    if (data.meta) {
      await upsertContentMeta(tx, existing.id, data.contentTypeId, data.meta);
    }
    return existing;
  }

  const [inserted] = await tx.insert(content).values({
    contentTypeId: data.contentTypeId,
    authorId: data.authorId,
    locale: data.locale,
    title: data.title,
    slug: data.slug,
    excerpt: data.excerpt ?? null,
    body: data.body ?? {},
    status: 'PUBLISHED',
    publishedAt: new Date(),
    meta: {},
  }).returning();

  if (data.meta) {
    await upsertContentMeta(tx, inserted.id, data.contentTypeId, data.meta);
  }
  return inserted;
}

function isTipTapDocument(value: Record<string, unknown>): boolean {
  return value?.type === 'doc' && Array.isArray((value as { content?: unknown }).content);
}

async function upsertContentMeta(
  tx: any,
  contentId: string,
  contentTypeId: string,
  meta: Record<string, unknown>,
) {
  for (const [metaKey, metaValue] of Object.entries(meta)) {
    await tx.insert(contentMeta)
      .values({ contentId, contentTypeId, metaKey, metaValue })
      .onConflictDoUpdate({
        target: [contentMeta.contentId, contentMeta.metaKey],
        set: { metaValue, updatedAt: new Date() },
      });
  }
}

function postSummary(item: any, extras: Record<string, unknown> = {}) {
  return {
    id: item.id,
    title: item.title,
    slug: item.slug,
    excerpt: item.excerpt ?? '',
    featuredImage: null,
    publishedAt: item.publishedAt instanceof Date ? item.publishedAt.toISOString() : item.publishedAt,
    author: { name: 'Admin User' },
    ...extras,
  };
}

/**
 * Seed content for the selected template and return the home page record so
 * the reading setting `home_page_id` can point at it.
 */
async function seedTemplateContent(tx: any, template: string, context: SeedHomeContext) {
  const { adminUserId, defaultLocale, pageType, postType } = context;

  if (template === 'minimal') {
    return upsertContent(tx, {
      contentTypeId: pageType.id,
      slug: 'home',
      title: 'OkCMS Headless',
      excerpt: null,
      body: {},
      locale: defaultLocale,
      authorId: adminUserId,
    });
  }

  if (template === 'blog') {
    const post = await ensureContentType(tx, {
      name: 'Post',
      slug: 'post',
      pluralLabel: 'Posts',
      singularLabel: 'Post',
      hasArchive: true,
      singleton: false,
    });
    const category = await ensureTaxonomy(tx, { name: 'Category', slug: 'category', hierarchical: true });
    await ensureTaxonomy(tx, { name: 'Tag', slug: 'tag', hierarchical: false });
    const series = await ensureTaxonomy(tx, { name: 'Series', slug: 'series', hierarchical: false });
    for (const tax of [category, series]) {
      await tx.insert(contentTypeTaxonomy).values({ contentTypeId: post.id, taxonomyId: tax.id }).onConflictDoNothing();
    }

    const termTutorials = await ensureTerm(tx, category.id, 'Tutorials', 'tutorials');
    const termGuides = await ensureTerm(tx, category.id, 'Guides', 'guides');
    const termNews = await ensureTerm(tx, category.id, 'News', 'news');
    const seriesTutorials = await ensureTerm(tx, series.id, 'Tutorials', 'tutorials');
    const seriesBestPractices = await ensureTerm(tx, series.id, 'Best Practices', 'best-practices');

    // Apply descriptions to series terms.
    await tx.update(taxonomyTerms)
      .set({ description: 'Step-by-step guides for developers.' })
      .where(eq(taxonomyTerms.id, seriesTutorials.id));
    await tx.update(taxonomyTerms)
      .set({ description: 'Recommended approaches and patterns.' })
      .where(eq(taxonomyTerms.id, seriesBestPractices.id));

    const demoPosts = [
      { slug: 'getting-started-with-okcms', title: 'Getting Started with OkCMS', excerpt: 'Learn how to build modern websites with OkCMS headless CMS.', category: termTutorials },
      { slug: 'advanced-content-modeling', title: 'Advanced Content Modeling', excerpt: 'Deep dive into Field Groups and dynamic content modeling.', category: termGuides },
      { slug: 'field-groups-in-depth', title: 'Field Groups in Depth', excerpt: 'Comprehensive guide to Field Groups and validation.', category: termTutorials },
      { slug: 'plugin-development', title: 'Plugin Development', excerpt: 'Building custom fields and Admin components for OkCMS.', category: termNews },
    ];

    const posts = [];
    for (const item of demoPosts) {
      const record = await upsertContent(tx, {
        contentTypeId: post.id,
        slug: item.slug,
        title: item.title,
        excerpt: item.excerpt,
        body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: item.excerpt }] }] },
        locale: defaultLocale,
        authorId: adminUserId,
        meta: {
          theme_blog_post: { reading_time: '5 min read' },
        },
      });
      await attachTerm(tx, record.id, item.category.id);
      await attachTerm(tx, record.id, seriesTutorials.id);
      posts.push(record);
    }

    const featuredPosts = posts.slice(0, 2).map((record) => postSummary(record, {
      readingTime: '5 min read',
      series: { name: 'Tutorials', slug: 'tutorials' },
    }));
    const recentPosts = posts.slice(2).map((record) => postSummary(record, { readingTime: '6 min read' }));

    return upsertContent(tx, {
      contentTypeId: pageType.id,
      slug: 'home',
      title: 'Editorial Blog',
      excerpt: 'Stories that matter',
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Stories that matter' }] }] },
      locale: defaultLocale,
      authorId: adminUserId,
      meta: {
        theme_blog_home: {
          hero: {
            title: 'Stories that matter',
            subtitle: 'An editorial blog built with OkCMS — thoughtful writing, clean design, and editorial excellence.',
            ctaText: 'Explore Articles',
            ctaLink: '/blog',
          },
          featured_posts: featuredPosts,
          recent_posts: recentPosts,
          categories: [
            { name: 'Tutorials', slug: 'tutorials', postCount: 2 },
            { name: 'Guides', slug: 'guides', postCount: 1 },
            { name: 'News', slug: 'news', postCount: 1 },
          ],
          series: [
            { name: 'Tutorials', slug: 'tutorials', description: 'Step-by-step guides for developers.' },
            { name: 'Best Practices', slug: 'best-practices', description: 'Recommended approaches and patterns.' },
          ],
        },
      },
    });
  }

  if (template === 'ecommerce') {
    const product = await ensureContentType(tx, {
      name: 'Product',
      slug: 'product',
      pluralLabel: 'Products',
      singularLabel: 'Product',
      hasArchive: true,
      singleton: false,
    });
    const category = await ensureTaxonomy(tx, { name: 'Category', slug: 'category', hierarchical: true });
    await tx.insert(contentTypeTaxonomy).values({ contentTypeId: product.id, taxonomyId: category.id }).onConflictDoNothing();

    const termElectronics = await ensureTerm(tx, category.id, 'Electronics', 'electronics');
    const termHome = await ensureTerm(tx, category.id, 'Home', 'home');
    const termFashion = await ensureTerm(tx, category.id, 'Fashion', 'fashion');

    const demoProducts = [
      { slug: 'wireless-headphones', title: 'Wireless Headphones', description: 'High-quality wireless headphones with noise cancellation.', price: 19900, category: 'Electronics', term: termElectronics, sku: 'AUD-001' },
      { slug: 'smart-watch', title: 'Smart Watch', description: 'Fitness tracking smart watch with heart rate monitor.', price: 29900, category: 'Electronics', term: termElectronics, sku: 'WCH-002' },
      { slug: 'coffee-maker', title: 'Coffee Maker', description: 'Programmable coffee maker with thermal carafe.', price: 8900, category: 'Home', term: termHome, sku: 'HOM-003' },
      { slug: 'canvas-backpack', title: 'Canvas Backpack', description: 'Durable everyday backpack with padded laptop sleeve.', price: 6900, category: 'Fashion', term: termFashion, sku: 'FAS-004' },
    ];

    const products = [];
    for (const item of demoProducts) {
      const record = await upsertContent(tx, {
        contentTypeId: product.id,
        slug: item.slug,
        title: item.title,
        excerpt: item.description,
        body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: item.description }] }] },
        locale: defaultLocale,
        authorId: adminUserId,
        meta: {
          theme_ecommerce_product: {
            price: item.price,
            sku: item.sku,
            stock: 12,
            description: item.description,
            gallery: [],
          },
        },
      });
      await attachTerm(tx, record.id, item.term.id);
      products.push({ record, item });
    }

    return upsertContent(tx, {
      contentTypeId: pageType.id,
      slug: 'home',
      title: 'Premium Store',
      excerpt: 'Discover our curated collection of quality products at great prices.',
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Premium Store' }] }] },
      locale: defaultLocale,
      authorId: adminUserId,
      meta: {
        theme_ecommerce_home: {
          hero: {
            title: 'Premium Products for Everyone',
            subtitle: 'Discover our curated collection of quality products at great prices.',
            ctaText: 'Shop Now',
            ctaLink: '/shop',
          },
          featured_products: products.map(({ record, item }) => ({
            id: record.id,
            title: item.title,
            slug: item.slug,
            excerpt: item.description,
            image: null,
            category: item.category,
          })),
          categories: [
            { name: 'Electronics', slug: 'electronics', productCount: 2, image: null },
            { name: 'Home', slug: 'home', productCount: 1, image: null },
            { name: 'Fashion', slug: 'fashion', productCount: 1, image: null },
          ],
          promotions: [
            {
              title: 'Summer Sale',
              description: 'Up to 50% off on selected items.',
              link: '/shop?promo=summer',
            },
          ],
        },
      },
    });
  }

  // Default (institutional) template.
  const category = await ensureTaxonomy(tx, { name: 'Category', slug: 'category', hierarchical: true });
  const tutorials = await ensureTerm(tx, category.id, 'Tutorials', 'tutorials');

  const demoPosts = [
    { slug: 'getting-started-with-okcms', title: 'Getting Started with OkCMS', excerpt: 'Learn how to build modern websites with OkCMS headless CMS.' },
    { slug: 'building-ssr-themes', title: 'Building SSR Themes with React Router', excerpt: 'Structure, routing and SEO for modern OkCMS themes.' },
    { slug: 'content-modeling-guide', title: 'Content Modeling Guide', excerpt: 'Model content types, taxonomies and field groups with confidence.' },
  ];

  const posts = [];
  for (const item of demoPosts) {
    const record = await upsertContent(tx, {
      contentTypeId: postType.id,
      slug: item.slug,
      title: item.title,
      excerpt: item.excerpt,
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: item.excerpt }] }] },
      locale: defaultLocale,
      authorId: adminUserId,
    });
    await attachTerm(tx, record.id, tutorials.id);
    posts.push(record);
  }

  await upsertContent(tx, {
    contentTypeId: pageType.id,
    slug: 'about',
    title: 'About OkCMS',
    excerpt: 'Institutional page built with OkCMS.',
    body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'OkCMS is a modern, API-first content platform with SSR themes, plugins and native i18n.' }] }] },
    locale: defaultLocale,
    authorId: adminUserId,
  });

  return upsertContent(tx, {
    contentTypeId: pageType.id,
    slug: 'home',
    title: 'Welcome to OkCMS',
    excerpt: 'Institutional website built with OkCMS — modern, API-first, and developer friendly.',
    body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Welcome to OkCMS' }] }] },
    locale: defaultLocale,
    authorId: adminUserId,
    meta: {
      theme_default_home: {
        hero: {
          title: 'Welcome to OkCMS',
          subtitle: 'Institutional website built with OkCMS — modern, API-first, and developer friendly.',
          ctaText: 'Get Started',
          ctaLink: '/about',
        },
        features: [
          { title: 'Modern Stack', description: 'Built with React, Tailwind, and TypeScript.' },
          { title: 'API-First', description: 'Headless CMS with REST API ready for any frontend.' },
          { title: 'SSR Ready', description: 'Server-side rendering for excellent SEO.' },
        ],
        posts: posts.map((record) => postSummary(record)),
      },
    },
  });
}

/**
 * Seed entry point that dispatches to template-specific seeders.
 */
async function seedWithTemplate(template: string, ifEmpty?: boolean) {
  await seed(ifEmpty, template);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const templateArg = args.find((a) => a.startsWith('--template='));
  const template = templateArg ? templateArg.split('=')[1] : undefined;
  const ifEmpty = args.includes('--if-empty');

  await seed(ifEmpty, template);
}

export { seed, seedWithTemplate, detectTemplate };
