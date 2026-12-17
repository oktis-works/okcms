import { db, closePool } from '../server/db';
import { 
  users, roles, permissions, userRoles, rolePermissions,
  contentTypes, taxonomies, options, locales, themes,
  fieldTypeExtensions, contentTypeTaxonomy, content
} from '../server/db/schema';
import { hashPassword } from '../server/utils/password';
import { eq } from 'drizzle-orm';
import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// The marker follows the package version: every release runs the idempotent
// seed once and refreshes it.
const SEED_VERSION = JSON.parse(
  readFileSync(resolve(__dirname, '../../package.json'), 'utf-8')
).version as string;
const SEED_VERSION_KEY = 'seed.version';

async function seed(ifEmpty?: boolean) {
  console.log('🌱 Seeding database...');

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
        locale: 'pt-BR',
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
      { optionKey: 'default_locale', optionValue: 'pt-BR', group: 'i18n', type: 'string', visibility: 'admin' },
      { optionKey: 'active_locales', optionValue: ['pt-BR', 'en'], group: 'i18n', type: 'json', visibility: 'admin' },
      { optionKey: 'locale_in_url', optionValue: true, group: 'i18n', type: 'boolean', visibility: 'admin' },
      { optionKey: 'timezone', optionValue: 'UTC', group: 'general', type: 'string', visibility: 'admin' },
      { optionKey: 'date_format', optionValue: 'DD/MM/YYYY', group: 'general', type: 'string', visibility: 'admin' },
      { optionKey: 'time_format', optionValue: 'HH:mm', group: 'general', type: 'string', visibility: 'admin' },
      { optionKey: 'posts_per_page', optionValue: 10, group: 'reading', type: 'number', visibility: 'admin' },
      { optionKey: 'active_theme', optionValue: 'default', group: 'theme', type: 'string', visibility: 'admin' },
      { optionKey: 'theme_config', optionValue: {}, group: 'theme', type: 'json', visibility: 'admin' },
      { optionKey: 'home_page_id', optionValue: null, group: 'reading', type: 'json', visibility: 'admin' },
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

    // 9. Create default theme entry
    console.log('  Creating default theme entry...');
    let defaultTheme = await tx.query.themes.findFirst({
      where: eq(themes.slug, 'default'),
    });
    if (!defaultTheme) {
      await tx.insert(themes).values({
        name: 'Default Theme',
        slug: 'default',
        status: 'ACTIVE',
        engine: 'react',
        config: {},
        manifest: {},
        build: {},
        activatedAt: new Date(),
      }).onConflictDoNothing();
      defaultTheme = await tx.query.themes.findFirst({
        where: eq(themes.slug, 'default'),
      });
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
      { type: 'taxonomy', label: 'Taxonomy', category: 'relational', icon: 'Tag', configSchema: { type: 'object', properties: { taxonomy: { type: 'string' }, fieldType: { type: 'string', enum: ['select', 'checkbox', 'radio', 'multi_select'] }, allowNull: { type: 'boolean' }, addTerm: { type: 'boolean' }, saveTerms: { type: 'boolean' }, loadTerms: { type: 'boolean' }, returnFormat: { type: 'string', enum: ['array', 'object', 'id'] } } }, supportsConditions: true },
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
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exitCode = 1;
  } finally {
    // Close the pool so the CLI exits right away instead of waiting for the
    // idle timeout of the database connections.
    await closePool().catch(() => {});
  }
}

/**
 * Seed data for default (institutional) template - English content.
 */
async function seedDefault(tx: any) {
  // Content types
  await tx.insert(contentTypes).values([
    {
      name: 'Post',
      slug: 'post',
      pluralLabel: 'Posts',
      singularLabel: 'Post',
      hasArchive: true,
      singleton: false,
    },
    {
      name: 'Page',
      slug: 'page',
      pluralLabel: 'Pages',
      singularLabel: 'Page',
      hasArchive: false,
      singleton: false,
    },
  ]).onConflictDoNothing();

  // Taxonomies
  await tx.insert(taxonomies).values([
    { name: 'Category', slug: 'category' },
    { name: 'Tag', slug: 'tag' },
  ]).onConflictDoNothing();

  // Home page content
  await tx.insert(content).values([
    {
      contentTypeId: 'page-home-id',
      contentTypeSlug: 'page',
      title: 'Welcome to OkCMS',
      slug: 'home',
      body: {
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
      },
      status: 'PUBLISHED',
      locale: 'en',
    },
  ]).onConflictDoNothing();
}

/**
 * Seed data for blog (editorial) template - English content.
 */
async function seedBlog(tx: any) {
  // Content types
  await tx.insert(contentTypes).values([
    {
      name: 'Post',
      slug: 'post',
      pluralLabel: 'Posts',
      singularLabel: 'Post',
      hasArchive: true,
      singleton: false,
    },
    {
      name: 'Page',
      slug: 'page',
      pluralLabel: 'Pages',
      singularLabel: 'Page',
      hasArchive: false,
      singleton: false,
    },
  ]).onConflictDoNothing();

  // Taxonomies
  await tx.insert(taxonomies).values([
    { name: 'Category', slug: 'category' },
    { name: 'Tag', slug: 'tag' },
    { name: 'Series', slug: 'series' },
  ]).onConflictDoNothing();

  // Home page - blog editorial with featured posts
  await tx.insert(content).values([
    {
      contentTypeId: 'page-home-id',
      contentTypeSlug: 'page',
      title: 'Editorial Blog',
      slug: 'home',
      body: {
        hero: {
          title: 'Stories that matter',
          subtitle: 'An editorial blog built with OkCMS — thoughtful writing, clean design, and editorial excellence.',
          ctaText: 'Explore Articles',
          ctaLink: '/blog',
        },
        featuredPosts: [
          {
            id: 'post-1',
            title: 'Getting Started with OkCMS',
            slug: 'getting-started',
            excerpt: 'Learn how to build modern websites with OkCMS headless CMS.',
            publishedAt: new Date().toISOString(),
            author: { name: 'Editorial Team' },
            readingTime: '5 min read',
            series: { name: 'Tutorials', slug: 'tutorials' },
          },
          {
            id: 'post-2',
            title: 'Advanced Content Modeling',
            slug: 'advanced-content-modeling',
            excerpt: 'Deep dive into Field Groups and dynamic content modeling.',
            publishedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
            author: { name: 'Editorial Team' },
            readingTime: '8 min read',
            series: { name: 'Tutorials', slug: 'tutorials' },
          },
        ],
        recentPosts: [
          {
            id: 'post-3',
            title: 'Field Groups in Depth',
            slug: 'field-groups-in-depth',
            excerpt: 'Comprehensive guide to Field Groups and validation.',
            publishedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
            author: { name: 'Editorial Team' },
          },
          {
            id: 'post-4',
            title: 'Plugin Development',
            slug: 'plugin-development',
            excerpt: 'Building custom fields and Admin components for OkCMS.',
            publishedAt: new Date(Date.now() - 86400000 * 7).toISOString(),
            author: { name: 'Guest Author' },
          },
        ],
        categories: [
          { name: 'Tutorials', slug: 'tutorials', postCount: 12 },
          { name: 'Guides', slug: 'guides', postCount: 8 },
          { name: 'News', slug: 'news', postCount: 5 },
        ],
        series: [
          { name: 'Tutorials', slug: 'tutorials', description: 'Step-by-step guides for developers.' },
          { name: 'Best Practices', slug: 'best-practices', description: 'Recommended approaches and patterns.' },
        ],
      },
      status: 'PUBLISHED',
      locale: 'en',
    },
  ]).onConflictDoNothing();
}

/**
 * Seed data for ecommerce template - English content with products.
 */
async function seedEcommerce(tx: any) {
  // Content types
  await tx.insert(contentTypes).values([
    {
      name: 'Product',
      slug: 'product',
      pluralLabel: 'Products',
      singularLabel: 'Product',
      hasArchive: true,
      singleton: false,
    },
    {
      name: 'Page',
      slug: 'page',
      pluralLabel: 'Pages',
      singularLabel: 'Page',
      hasArchive: false,
      singleton: false,
    },
  ]).onConflictDoNothing();

  // Taxonomies
  await tx.insert(taxonomies).values([
    { name: 'Category', slug: 'category' },
  ]).onConflictDoNothing();

  // Home page - ecommerce vitrine with featured products
  await tx.insert(content).values([
    {
      contentTypeId: 'page-home-id',
      contentTypeSlug: 'page',
      title: 'Premium Store',
      slug: 'home',
      body: {
        hero: {
          title: 'Premium Products for Everyone',
          subtitle: 'Discover our curated collection of quality products at great prices.',
          ctaText: 'Shop Now',
          ctaLink: '/shop',
        },
        featuredProducts: [
          {
            id: 'product-1',
            name: 'Wireless Headphones',
            slug: 'wireless-headphones',
            description: 'High-quality wireless headphones with noise cancellation.',
            price: 19900,
            image: { url: '/images/headphones.jpg', altText: 'Wireless Headphones' },
            category: 'Electronics',
          },
          {
            id: 'product-2',
            name: 'Smart Watch',
            slug: 'smart-watch',
            description: 'Fitness tracking smart watch with heart rate monitor.',
            price: 29900,
            image: { url: '/images/smartwatch.jpg', altText: 'Smart Watch' },
            category: 'Electronics',
          },
          {
            id: 'product-3',
            name: 'Coffee Maker',
            slug: 'coffee-maker',
            description: 'Programmable coffee maker with thermal carafe.',
            price: 8900,
            image: { url: '/images/coffee-maker.jpg', altText: 'Coffee Maker' },
            category: 'Home',
          },
        ],
        categories: [
          { name: 'Electronics', slug: 'electronics', productCount: 24, image: null },
          { name: 'Home', slug: 'home', productCount: 18, image: null },
          { name: 'Fashion', slug: 'fashion', productCount: 32, image: null },
        ],
        promotions: [
          {
            title: 'Summer Sale',
            description: 'Up to 50% off on selected items.',
            link: '/shop?promo=summer',
          },
        ],
      },
      status: 'PUBLISHED',
      locale: 'en',
    },
  ]).onConflictDoNothing();
}

/**
 * Seed data for minimal (headless) template - minimal data only.
 */
async function seedMinimal(tx: any) {
  // Minimal content types
  await tx.insert(contentTypes).values([
    {
      name: 'Page',
      slug: 'page',
      pluralLabel: 'Pages',
      singularLabel: 'Page',
      hasArchive: false,
      singleton: false,
    },
  ]).onConflictDoNothing();

  // Minimal home page
  await tx.insert(content).values([
    {
      contentTypeId: 'page-home-id',
      contentTypeSlug: 'page',
      title: 'OkCMS Headless',
      slug: 'home',
      body: {},
      status: 'PUBLISHED',
      locale: 'en',
    },
  ]).onConflictDoNothing();
}

/**
 * Seed entry point that dispatches to template-specific seeders.
 */
async function seedWithTemplate(template: string, ifEmpty?: boolean) {
  console.log(`🌱 Seeding database for template: ${template}`);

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
      // 1. Create permissions (shared across all templates)
      console.log('  Creating permissions...');
      const permissionList = [
        { name: 'Read Content', slug: 'content:read', resource: 'content', action: 'read' },
        { name: 'Write Content', slug: 'content:write', resource: 'content', action: 'write' },
        { name: 'Publish Content', slug: 'content:publish', resource: 'content', action: 'publish' },
        { name: 'Delete Content', slug: 'content:delete', resource: 'content', action: 'delete' },
        { name: 'Read Media', slug: 'media:read', resource: 'media', action: 'read' },
        { name: 'Write Media', slug: 'media:write', resource: 'media', action: 'write' },
        { name: 'Delete Media', slug: 'media:delete', resource: 'media', action: 'delete' },
        { name: 'Read Users', slug: 'users:read', resource: 'users', action: 'read' },
        { name: 'Write Users', slug: 'users:write', resource: 'users', action: 'write' },
        { name: 'Delete Users', slug: 'users:delete', resource: 'users', action: 'delete' },
        { name: 'Read Settings', slug: 'settings:read', resource: 'settings', action: 'read' },
        { name: 'Write Settings', slug: 'settings:write', resource: 'settings', action: 'write' },
        { name: 'Delete Settings', slug: 'settings:delete', resource: 'settings', action: 'delete' },
        { name: 'Read Themes', slug: 'themes:read', resource: 'themes', action: 'read' },
        { name: 'Write Themes', slug: 'themes:write', resource: 'themes', action: 'write' },
        { name: 'Delete Themes', slug: 'themes:delete', resource: 'themes', action: 'delete' },
        { name: 'Read Plugins', slug: 'plugins:read', resource: 'plugins', action: 'read' },
        { name: 'Write Plugins', slug: 'plugins:write', resource: 'plugins', action: 'write' },
        { name: 'Delete Plugins', slug: 'plugins:delete', resource: 'plugins', action: 'delete' },
        { name: 'Read Users', slug: 'users:read', resource: 'users', action: 'read' },
        { name: 'Write Users', slug: 'users:write', resource: 'users', action: 'write' },
      ];

      for (const perm of permissionList) {
        await tx.insert(permissions).values(perm).onConflictDoNothing();
      }

      // 2. Create roles
      console.log('  Creating roles...');
      const adminRoleResult = await tx.insert(roles).values({
        name: 'Administrator',
        slug: 'administrator',
        description: 'Full access to all resources',
      }).returning().onConflictDoNothing();

      const editorRoleResult = await tx.insert(roles).values({
        name: 'Editor',
        slug: 'editor',
        description: 'Can create and edit content',
      }).returning().onConflictDoNothing();

      const adminRoleId = (Array.isArray(adminRoleResult) ? adminRoleResult[0] : adminRoleResult)?.id as string;
      const editorRoleId = (Array.isArray(editorRoleResult) ? editorRoleResult[0] : editorRoleResult)?.id as string;

      // 3. Create default admin user
      console.log('  Creating admin user...');
      const adminUserResult = await tx.insert(users).values({
        email: 'admin@okcms.local',
        passwordHash: await hashPassword('admin123'),
        name: 'Administrator',
      }).returning().onConflictDoNothing();

      const adminUserId = (Array.isArray(adminUserResult) ? adminUserResult[0] : adminUserResult)?.id as string;

      // 4. Assign admin role to admin user
      await tx.insert(userRoles).values({
        userId: adminUserId,
        roleId: adminRoleId,
      }).onConflictDoNothing();

      // 5. Seed content types and taxonomies based on template
      console.log(`  Seeding content for ${template}...`);
      if (template === 'default') {
        await seedDefault(tx);
      } else if (template === 'blog') {
        await seedBlog(tx);
      } else if (template === 'ecommerce') {
        await seedEcommerce(tx);
      } else if (template === 'minimal') {
        await seedMinimal(tx);
      } else {
        // Default to default template
        await seedDefault(tx);
      }

      // 6. Record the seed marker last
      console.log('  Recording seed marker...');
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
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exitCode = 1;
  } finally {
    await closePool().catch(() => {});
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const templateArg = args.find((a) => a.startsWith('--template='));
  const template = templateArg ? templateArg.split('=')[1] : 'default';
  const ifEmpty = args.includes('--if-empty');

  await seedWithTemplate(template, ifEmpty);
}

export { seed, seedWithTemplate };