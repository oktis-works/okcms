import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean,
  jsonb,
  integer,
  index,
  uniqueIndex,
  pgEnum,
  AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const contentStatusEnum = pgEnum('content_status', ['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']);
export const userStatusEnum = pgEnum('user_status', ['ACTIVE', 'INACTIVE']);
export const commentStatusEnum = pgEnum('comment_status', ['PENDING', 'APPROVED', 'SPAM', 'TRASHED']);
export const themeStatusEnum = pgEnum('theme_status', ['INSTALLED', 'ACTIVE', 'INACTIVE']);
export const pluginStatusEnum = pgEnum('plugin_status', ['INSTALLED', 'ACTIVE', 'INACTIVE']);
export const sessionTypeEnum = pgEnum('session_type', ['refresh', 'access', 'customer']);
export const localeDirectionEnum = pgEnum('locale_direction', ['ltr', 'rtl']);
export const optionVisibilityEnum = pgEnum('option_visibility', ['public', 'admin', 'internal', 'secret']);
export const optionTypeEnum = pgEnum('option_type', ['string', 'number', 'boolean', 'json', 'secret']);
export const webhookAuthTypeEnum = pgEnum('webhook_auth_type', ['none', 'bearer', 'basic', 'api_key', 'hmac_sha256']);

// Users & Auth
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }),
  avatarUrl: varchar('avatar_url', { length: 500 }),
  status: userStatusEnum('status').default('ACTIVE').notNull(),
  locale: varchar('locale', { length: 10 }).default('en').notNull(),
  timezone: varchar('timezone', { length: 50 }).default('UTC').notNull(),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  settings: jsonb('settings').default({}).notNull(),
  meta: jsonb('meta').default({}).notNull(),
});

export const roles = pgTable('roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  description: text('description'),
  isSystem: boolean('is_system').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const permissions = pgTable('permissions', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  resource: varchar('resource', { length: 50 }).notNull(),
  action: varchar('action', { length: 50 }).notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userRoles = pgTable('user_roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  roleId: uuid('role_id').notNull().references(() => roles.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userRoleIdx: uniqueIndex('idx_user_roles_user_role').on(table.userId, table.roleId),
}));

export const rolePermissions = pgTable('role_permissions', {
  id: uuid('id').primaryKey().defaultRandom(),
  roleId: uuid('role_id').notNull().references(() => roles.id, { onDelete: 'cascade' }),
  permissionId: uuid('permission_id').notNull().references(() => permissions.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  rolePermissionIdx: uniqueIndex('idx_role_permissions_role_permission').on(table.roleId, table.permissionId),
}));

export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  type: sessionTypeEnum('type').default('refresh').notNull(),
  data: jsonb('data').default({}).notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_sessions_user').on(table.userId),
  expiresIdx: index('idx_sessions_expires').on(table.expiresAt),
}));

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  action: varchar('action', { length: 100 }).notNull(),
  entityType: varchar('entity_type', { length: 100 }).notNull(),
  entityId: varchar('entity_id', { length: 100 }),
  metadata: jsonb('metadata').default({}).notNull(),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: varchar('user_agent', { length: 500 }),
  requestId: varchar('request_id', { length: 100 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_audit_logs_user').on(table.userId),
  entityIdx: index('idx_audit_logs_entity').on(table.entityType, table.entityId),
  createdIdx: index('idx_audit_logs_created').on(table.createdAt),
}));

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: varchar('type', { length: 100 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  body: text('body'),
  entityType: varchar('entity_type', { length: 100 }),
  entityId: varchar('entity_id', { length: 100 }),
  readAt: timestamp('read_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_notifications_user').on(table.userId),
  unreadIdx: index('idx_notifications_unread').on(table.userId, table.readAt),
  createdIdx: index('idx_notifications_created').on(table.createdAt),
}));

// Content Types & Content
export const contentTypes = pgTable('content_types', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  pluralLabel: varchar('plural_label', { length: 100 }),
  singularLabel: varchar('singular_label', { length: 100 }),
  hasArchive: boolean('has_archive').default(false).notNull(),
  singleton: boolean('singleton').default(false).notNull(),
  supports: jsonb('supports').default({}).notNull(),
  defaultFields: jsonb('default_fields').default({}).notNull(),
  meta: jsonb('meta').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const content = pgTable('content', {
  id: uuid('id').primaryKey().defaultRandom(),
  contentTypeId: uuid('content_type_id').notNull().references(() => contentTypes.id, { onDelete: 'restrict' }),
  authorId: uuid('author_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  parentId: uuid('parent_id').references((): AnyPgColumn => content.id, { onDelete: 'set null' }),
  locale: varchar('locale', { length: 10 }).default('en').notNull(),
  title: varchar('title', { length: 500 }).notNull(),
  slug: varchar('slug', { length: 500 }).notNull(),
  excerpt: text('excerpt'),
  body: jsonb('body').default({}).notNull(),
  status: contentStatusEnum('status').default('DRAFT').notNull(),
  seo: jsonb('seo').default({}).notNull(),
  featuredImageId: uuid('featured_image_id').references(() => media.id, { onDelete: 'set null' }),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  meta: jsonb('meta').default({}).notNull(),
}, (table) => ({
  slugUnique: uniqueIndex('idx_content_slug_type').on(table.slug, table.contentTypeId),
  authorIdx: index('idx_content_author').on(table.authorId),
  parentIdx: index('idx_content_parent').on(table.parentId),
  statusIdx: index('idx_content_status').on(table.status),
  publishedIdx: index('idx_content_published').on(table.publishedAt),
}));

export const contentLocks = pgTable('content_locks', {
  contentId: uuid('content_id').primaryKey().references(() => content.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  acquiredAt: timestamp('acquired_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_content_locks_user').on(table.userId),
  expiryIdx: index('idx_content_locks_expiry').on(table.expiresAt),
}));

export const contentMeta = pgTable('content_meta', {
  id: uuid('id').primaryKey().defaultRandom(),
  contentId: uuid('content_id').notNull().references(() => content.id, { onDelete: 'cascade' }),
  contentTypeId: uuid('content_type_id').notNull().references(() => contentTypes.id, { onDelete: 'cascade' }),
  metaKey: varchar('meta_key', { length: 100 }).notNull(),
  metaValue: jsonb('meta_value').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  contentKeyIdx: uniqueIndex('idx_content_meta_content_key').on(table.contentId, table.metaKey),
  contentIdx: index('idx_content_meta_content').on(table.contentId),
}));

export const contentRevisions = pgTable('content_revisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  contentId: uuid('content_id').notNull().references(() => content.id, { onDelete: 'cascade' }),
  authorId: uuid('author_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  title: varchar('title', { length: 500 }),
  body: jsonb('body').notNull(),
  meta: jsonb('meta').default({}).notNull(),
  seo: jsonb('seo').default({}).notNull(),
  status: varchar('status', { length: 20 }).notNull(),
  changeSummary: varchar('change_summary', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  contentIdx: index('idx_content_revisions_content').on(table.contentId),
  createdIdx: index('idx_content_revisions_created').on(table.createdAt),
}));

export const contentSchedules = pgTable('content_schedules', {
  id: uuid('id').primaryKey().defaultRandom(),
  contentId: uuid('content_id').notNull().references(() => content.id, { onDelete: 'cascade' }),
  action: varchar('action', { length: 20 }).notNull(),
  scheduledAt: timestamp('scheduled_at').notNull(),
  recurrence: jsonb('recurrence'),
  status: varchar('status', { length: 20 }).default('pending').notNull(),
  attempts: integer('attempts').default(0).notNull(),
  lastAttemptAt: timestamp('last_attempt_at'),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  contentIdx: index('idx_content_schedules_content').on(table.contentId),
  statusIdx: index('idx_content_schedules_status').on(table.status),
  scheduledIdx: index('idx_content_schedules_scheduled').on(table.scheduledAt),
}));

// Taxonomies
export const taxonomies = pgTable('taxonomies', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  hierarchical: boolean('hierarchical').default(false).notNull(),
  labels: jsonb('labels').default({}).notNull(),
  meta: jsonb('meta').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const taxonomyTerms = pgTable('taxonomy_terms', {
  id: uuid('id').primaryKey().defaultRandom(),
  taxonomyId: uuid('taxonomy_id').notNull().references(() => taxonomies.id, { onDelete: 'cascade' }),
  parentId: uuid('parent_id').references((): AnyPgColumn => taxonomyTerms.id, { onDelete: 'set null' }),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description'),
  sortOrder: integer('sort_order').default(0).notNull(),
  meta: jsonb('meta').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  slugUnique: uniqueIndex('idx_taxonomy_terms_slug_taxonomy').on(table.slug, table.taxonomyId),
  parentIdx: index('idx_taxonomy_terms_parent').on(table.parentId),
  taxonomyIdx: index('idx_taxonomy_terms_taxonomy').on(table.taxonomyId),
}));

export const contentTypeTaxonomy = pgTable('content_type_taxonomy', {
  id: uuid('id').primaryKey().defaultRandom(),
  contentTypeId: uuid('content_type_id').notNull().references(() => contentTypes.id, { onDelete: 'cascade' }),
  taxonomyId: uuid('taxonomy_id').notNull().references(() => taxonomies.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  typeTaxonomyIdx: uniqueIndex('idx_content_type_taxonomy').on(table.contentTypeId, table.taxonomyId),
}));

export const contentTerms = pgTable('content_terms', {
  id: uuid('id').primaryKey().defaultRandom(),
  contentId: uuid('content_id').notNull().references(() => content.id, { onDelete: 'cascade' }),
  taxonomyTermId: uuid('taxonomy_term_id').notNull().references(() => taxonomyTerms.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  contentTermIdx: uniqueIndex('idx_content_terms_content_term').on(table.contentId, table.taxonomyTermId),
}));

// Menus
export const menus = pgTable('menus', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  location: varchar('location', { length: 100 }),
  settings: jsonb('settings').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const menuItems = pgTable('menu_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  menuId: uuid('menu_id').notNull().references(() => menus.id, { onDelete: 'cascade' }),
  contentId: uuid('content_id').references(() => content.id, { onDelete: 'set null' }),
  label: varchar('label', { length: 255 }).notNull(),
  url: varchar('url', { length: 500 }),
  itemType: varchar('item_type', { length: 50 }).notNull(),
  orderPosition: integer('order_position').default(0).notNull(),
  parentId: uuid('parent_id').references((): AnyPgColumn => menuItems.id, { onDelete: 'cascade' }),
  meta: jsonb('meta').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  menuIdx: index('idx_menu_items_menu').on(table.menuId),
  parentIdx: index('idx_menu_items_parent').on(table.parentId),
  orderIdx: index('idx_menu_items_order').on(table.orderPosition),
}));

// Media
export const media = pgTable('media', {
  id: uuid('id').primaryKey().defaultRandom(),
  uploadedBy: uuid('uploaded_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
  filename: varchar('filename', { length: 500 }).notNull(), // Storage key (with UUID suffix)
  originalFilename: varchar('original_filename', { length: 255 }).notNull(),
  mimeType: varchar('mime_type', { length: 100 }).notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  url: varchar('url', { length: 500 }).notNull(),
  title: varchar('title', { length: 255 }),
  altText: varchar('alt_text', { length: 255 }),
  caption: varchar('caption', { length: 500 }),
  description: text('description'),
  metadata: jsonb('metadata').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  uploadedIdx: index('idx_media_uploaded').on(table.uploadedBy),
  mimeIdx: index('idx_media_mime').on(table.mimeType),
}));

export const mediaMeta = pgTable('media_meta', {
  id: uuid('id').primaryKey().defaultRandom(),
  mediaId: uuid('media_id').notNull().references(() => media.id, { onDelete: 'cascade' }),
  metaKey: varchar('meta_key', { length: 100 }).notNull(),
  metaValue: jsonb('meta_value').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  mediaKeyIdx: uniqueIndex('idx_media_meta_media_key').on(table.mediaId, table.metaKey),
}));

// Comments
export const comments = pgTable('comments', {
  id: uuid('id').primaryKey().defaultRandom(),
  contentId: uuid('content_id').notNull().references(() => content.id, { onDelete: 'cascade' }),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  authorName: varchar('author_name', { length: 255 }).notNull(),
  authorEmail: varchar('author_email', { length: 255 }).notNull(),
  content: text('content').notNull(),
  status: commentStatusEnum('status').default('PENDING').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  contentIdx: index('idx_comments_content').on(table.contentId),
  statusIdx: index('idx_comments_status').on(table.status),
}));

// Options (Settings)
export const options = pgTable('options', {
  id: uuid('id').primaryKey().defaultRandom(),
  optionKey: varchar('option_key', { length: 100 }).notNull().unique(),
  optionValue: jsonb('option_value').notNull(),
  group: varchar('group', { length: 50 }).default('general').notNull(),
  type: optionTypeEnum('type').default('string').notNull(),
  visibility: optionVisibilityEnum('visibility').default('admin').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  groupIdx: index('idx_options_group').on(table.group),
}));

export const optionHistory = pgTable('option_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  optionId: uuid('option_id').notNull().references(() => options.id, { onDelete: 'cascade' }),
  oldValue: jsonb('old_value').notNull(),
  newValue: jsonb('new_value').notNull(),
  changedBy: uuid('changed_by').references(() => users.id, { onDelete: 'set null' }),
  changedAt: timestamp('changed_at').defaultNow().notNull(),
}, (table) => ({
  optionIdx: index('idx_option_history_option').on(table.optionId),
}));

// Themes
export const themes = pgTable('themes', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  status: themeStatusEnum('status').default('INSTALLED').notNull(),
  engine: varchar('engine', { length: 20 }).default('react').notNull(),
  config: jsonb('config').default({}).notNull(),
  manifest: jsonb('manifest').default({}).notNull(),
  build: jsonb('build').default({}).notNull(),
  activatedAt: timestamp('activated_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const themeConfigHistory = pgTable('theme_config_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  themeId: uuid('theme_id').notNull().references(() => themes.id, { onDelete: 'cascade' }),
  configSnapshot: jsonb('config_snapshot').notNull(),
  changeSummary: varchar('change_summary', { length: 500 }),
  changedBy: uuid('changed_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  themeIdx: index('idx_theme_config_history_theme').on(table.themeId),
}));

// Plugins
export const plugins = pgTable('plugins', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  version: varchar('version', { length: 20 }).notNull(),
  status: pluginStatusEnum('status').default('INSTALLED').notNull(),
  enabled: boolean('enabled').default(false).notNull(),
  manifest: jsonb('manifest').default({}).notNull(),
  compatibility: jsonb('compatibility').default({}).notNull(),
  meta: jsonb('meta').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const pluginDependencies = pgTable('plugin_dependencies', {
  id: uuid('id').primaryKey().defaultRandom(),
  pluginId: uuid('plugin_id').notNull().references(() => plugins.id, { onDelete: 'cascade' }),
  dependsOnPluginId: uuid('depends_on_plugin_id').notNull().references(() => plugins.id, { onDelete: 'cascade' }),
  versionRange: varchar('version_range', { length: 50 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  pluginDepIdx: uniqueIndex('idx_plugin_dependencies').on(table.pluginId, table.dependsOnPluginId),
}));

export const pluginSlots = pgTable('plugin_slots', {
  id: uuid('id').primaryKey().defaultRandom(),
  pluginId: uuid('plugin_id').notNull().references(() => plugins.id, { onDelete: 'cascade' }),
  slotName: varchar('slot_name', { length: 100 }).notNull(),
  componentId: varchar('component_id', { length: 200 }).notNull(),
  config: jsonb('config').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  pluginSlotIdx: index('idx_plugin_slots_plugin').on(table.pluginId),
}));

// Field Types
export const fieldTypeGroups = pgTable('field_type_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  key: varchar('key', { length: 100 }).notNull().unique(),
  position: varchar('position', { length: 20 }).default('normal').notNull(),
  style: varchar('style', { length: 20 }).default('standard').notNull(),
  active: boolean('active').default(true).notNull(),
  locationRules: jsonb('location_rules').default([]).notNull(),
  // Default ContentPage fields hidden when this field group is applied to a content type.
  // Extensible by plugins via field type extensions registering additional hidable fields.
  hiddenDefaultFields: text('hidden_default_fields').array().default([]).notNull(),
  meta: jsonb('meta').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const fieldTypeExtensions = pgTable('field_type_extensions', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: varchar('type', { length: 100 }).notNull().unique(),
  label: varchar('label', { length: 100 }).notNull(),
  category: varchar('category', { length: 50 }).notNull(),
  icon: varchar('icon', { length: 50 }),
  adminComponentId: varchar('admin_component_id', { length: 200 }),
  adminComponentPath: varchar('admin_component_path', { length: 500 }),
  adminRendererPath: varchar('admin_renderer_path', { length: 500 }),
  configSchema: jsonb('config_schema').default({}).notNull(),
  valueSchema: jsonb('value_schema').default({}).notNull(),
  version: integer('version').default(1).notNull(),
  supportsConditions: boolean('supports_conditions').default(false).notNull(),
  supportsChildren: boolean('supports_children').default(false).notNull(),
  maxNestingDepth: integer('max_nesting_depth'),
  isPluginType: boolean('is_plugin_type').default(false).notNull(),
  pluginName: varchar('plugin_name', { length: 100 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Field Group Fields (subfields / fields / choices / layouts)
// Replaces the flat JSONB `fields` array on field_type_groups with normalized,
// hierarchy-aware, orderable tables. IDs are stable UUIDs and never change on
// move / duplicate / reorder. sort_order is scoped per sibling group.
export const fieldGroupFields = pgTable('field_group_fields', {
  id: uuid('id').primaryKey().defaultRandom(),
  fieldGroupId: uuid('field_group_id')
    .notNull()
    .references(() => fieldTypeGroups.id, { onDelete: 'cascade' }),
  parentFieldId: uuid('parent_field_id'),
  layoutId: uuid('layout_id'),
  name: varchar('name', { length: 255 }).notNull(),
  fieldName: varchar('field_name', { length: 255 }).notNull(),
  type: varchar('type', { length: 100 }).notNull(),
  category: varchar('category', { length: 50 }),
  config: jsonb('config').default({}).notNull(),
  validation: jsonb('validation').default({}).notNull(),
  conditionalLogic: jsonb('conditional_logic').default([]).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  isRequired: boolean('is_required').default(false).notNull(),
  instructions: text('instructions'),
  placeholder: text('placeholder'),
  wrapperWidth: varchar('wrapper_width', { length: 20 }),
  wrapperClass: varchar('wrapper_class', { length: 255 }),
  fieldVisibility: varchar('field_visibility', { length: 20 }).default('visible').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  fieldGroupIdx: index('idx_field_group_fields_group').on(table.fieldGroupId),
  parentFieldIdx: index('idx_field_group_fields_parent').on(table.parentFieldId),
  layoutIdx: index('idx_field_group_fields_layout').on(table.layoutId),
  sortOrderIdx: index('idx_field_group_fields_sort').on(table.fieldGroupId, table.parentFieldId, table.layoutId, table.sortOrder),
  fieldNameScopeIdx: index('idx_field_group_fields_name_scope').on(table.fieldGroupId, table.parentFieldId, table.layoutId, table.fieldName),
}));

export const fieldGroupFieldLayouts = pgTable('field_group_field_layouts', {
  id: uuid('id').primaryKey().defaultRandom(),
  fieldGroupId: uuid('field_group_id')
    .notNull()
    .references(() => fieldTypeGroups.id, { onDelete: 'cascade' }),
  parentFieldId: uuid('parent_field_id')
    .notNull()
    .references(() => fieldGroupFields.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  label: varchar('label', { length: 255 }).notNull(),
  display: varchar('display', { length: 50 }).default('default').notNull(),
  min: integer('min'),
  max: integer('max'),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  fieldGroupIdx: index('idx_field_group_field_layouts_group').on(table.fieldGroupId),
  parentFieldIdx: index('idx_field_group_field_layouts_parent').on(table.parentFieldId),
  sortOrderIdx: index('idx_field_group_field_layouts_sort').on(table.fieldGroupId, table.parentFieldId, table.sortOrder),
}));

export const fieldGroupFieldChoices = pgTable('field_group_field_choices', {
  id: uuid('id').primaryKey().defaultRandom(),
  fieldId: uuid('field_id')
    .notNull()
    .references(() => fieldGroupFields.id, { onDelete: 'cascade' }),
  label: varchar('label', { length: 255 }).notNull(),
  value: text('value').notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  fieldIdx: index('idx_field_group_field_choices_field').on(table.fieldId),
  sortOrderIdx: index('idx_field_group_field_choices_sort').on(table.fieldId, table.sortOrder),
}));

// i18n
export const locales = pgTable('locales', {
  code: varchar('code', { length: 10 }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  nativeName: varchar('native_name', { length: 100 }).notNull(),
  direction: localeDirectionEnum('direction').default('ltr').notNull(),
  dateFormat: varchar('date_format', { length: 50 }),
  timeFormat: varchar('time_format', { length: 50 }),
  numberFormat: varchar('number_format', { length: 50 }),
  currency: varchar('currency', { length: 3 }),
  isActive: boolean('is_active').default(true).notNull(),
  isRtl: boolean('is_rtl').default(false).notNull(),
  pluralRules: jsonb('plural_rules').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// i18n string catalog (database is the source of truth)
export const localeStrings = pgTable('locale_strings', {
  id: uuid('id').primaryKey().defaultRandom(),
  namespace: text('namespace').notNull(), // 'cms' | 'theme.<slug>' | 'plugin.<slug>'
  key: text('key').notNull(), // full callable key, e.g. 'cms.auth.signIn'
  locale: varchar('locale', { length: 20 }).notNull(),
  value: text('value').notNull(), // ICU MessageFormat
  description: text('description'),
  context: text('context'),
  pluralRule: text('plural_rule'),
  isObsolete: boolean('is_obsolete').default(false).notNull(),
  checksum: text('checksum').notNull(),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  uniqueIdx: uniqueIndex('locale_strings_namespace_key_locale_unique').on(table.namespace, table.key, table.locale),
  namespaceIdx: index('locale_strings_namespace_idx').on(table.namespace),
  localeIdx: index('locale_strings_locale_idx').on(table.locale),
  obsoleteIdx: index('locale_strings_obsolete_idx').on(table.isObsolete),
  namespaceLocaleIdx: index('locale_strings_namespace_locale_idx').on(table.namespace, table.locale),
}));

export const localeFallback = pgTable('locale_fallback', {
  id: uuid('id').primaryKey().defaultRandom(),
  locale: varchar('locale', { length: 20 }).notNull(),
  fallbackLocale: varchar('fallback_locale', { length: 20 }).notNull(),
  priority: integer('priority').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  localeIdx: index('locale_fallback_locale_idx').on(table.locale),
  uniqueIdx: uniqueIndex('locale_fallback_locale_priority_unique').on(table.locale, table.priority),
}));

export const localeConflicts = pgTable('locale_conflicts', {
  id: uuid('id').primaryKey().defaultRandom(),
  namespace: text('namespace').notNull(),
  key: text('key').notNull(),
  locale: varchar('locale', { length: 20 }).notNull(),
  cmsValue: text('cms_value'),
  incomingValue: text('incoming_value').notNull(),
  source: varchar('source', { length: 50 }).default('weblate').notNull(),
  status: varchar('status', { length: 20 }).default('pending').notNull(), // 'pending' | 'resolved'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
  resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
}, (table) => ({
  statusIdx: index('locale_conflicts_status_idx').on(table.status),
  localeIdx: index('locale_conflicts_locale_idx').on(table.locale),
  uniquePendingIdx: uniqueIndex('locale_conflicts_pending_unique').on(table.namespace, table.key, table.locale, table.status),
}));

// Webhooks
export const webhooks = pgTable(
  'webhooks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 100 }).notNull(),
    url: varchar('url', { length: 500 }).notNull().unique(),
    events: jsonb('events').default([]).notNull(),
    authType: webhookAuthTypeEnum('auth_type').default('none').notNull(),
    authConfig: jsonb('auth_config').default({}).notNull(),
    active: boolean('active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    activeIdx: index('idx_webhooks_active').on(table.active),
  })
);

export const webhookLogs = pgTable('webhook_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  webhookId: uuid('webhook_id').notNull().references(() => webhooks.id, { onDelete: 'cascade' }),
  event: varchar('event', { length: 100 }).notNull(),
  status: varchar('status', { length: 20 }).default('delivered').notNull(),
  attempts: integer('attempts').default(1).notNull(),
  statusCode: integer('status_code'),
  responseBody: text('response_body'),
  errorMessage: text('error_message'),
  payload: jsonb('payload').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  webhookIdx: index('idx_webhook_logs_webhook').on(table.webhookId),
  statusIdx: index('idx_webhook_logs_status').on(table.status),
}));

// Preview Tokens
export const previewTokens = pgTable('preview_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  token: varchar('token', { length: 255 }).notNull().unique(),
  contentId: uuid('content_id').references(() => content.id, { onDelete: 'cascade' }),
  themeId: uuid('theme_id').references(() => themes.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  type: varchar('type', { length: 20 }).default('preview').notNull(), // preview, draft
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  isMultiUse: boolean('is_multi_use').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  tokenIdx: uniqueIndex('idx_preview_tokens_token').on(table.token),
  contentIdx: index('idx_preview_tokens_content').on(table.contentId),
  themeIdx: index('idx_preview_tokens_theme').on(table.themeId),
  userIdx: index('idx_preview_tokens_user').on(table.userId),
  expiresIdx: index('idx_preview_tokens_expires').on(table.expiresAt),
}));

// Password reset tokens
export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_password_reset_user').on(table.userId),
  expiresIdx: index('idx_password_reset_expires').on(table.expiresAt),
}));

// API Keys
export const apiKeys = pgTable('api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  keyPrefix: varchar('key_prefix', { length: 20 }).notNull().unique(),
  keyHash: varchar('key_hash', { length: 255 }).notNull().unique(),
  oneTime: boolean('one_time').default(false).notNull(),
  expiresAt: timestamp('expires_at'),
  useCount: integer('use_count').default(0).notNull(),
  lastUsedAt: timestamp('last_used_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_api_keys_user').on(table.userId),
}));

export const apiKeyLogs = pgTable('api_key_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  apiKeyId: uuid('api_key_id').notNull().references(() => apiKeys.id, { onDelete: 'cascade' }),
  endpoint: varchar('endpoint', { length: 200 }).notNull(),
  statusCode: integer('status_code').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  apiKeyIdx: index('idx_api_key_logs_key').on(table.apiKeyId),
}));

// Customer Users (public customer auth - independent from admin users)
export const customerUsers = pgTable('customer_users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }),
  avatarUrl: varchar('avatar_url', { length: 500 }),
  locale: varchar('locale', { length: 10 }).default('en').notNull(),
  timezone: varchar('timezone', { length: 50 }).default('UTC').notNull(),
  status: userStatusEnum('status').default('ACTIVE').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  emailIdx: index('idx_customer_users_email').on(table.email),
  statusIdx: index('idx_customer_users_status').on(table.status),
}));

export const customerSessions = pgTable('customer_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => customerUsers.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  type: sessionTypeEnum('type').default('customer').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_customer_sessions_user').on(table.userId),
  tokenIdx: index('idx_customer_sessions_token').on(table.token),
  expiresIdx: index('idx_customer_sessions_expires').on(table.expiresAt),
}));

export const customerPasswordResetTokens = pgTable('customer_password_reset_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => customerUsers.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_customer_password_reset_user').on(table.userId),
  tokenIdx: index('idx_customer_password_reset_token').on(table.tokenHash),
  expiresIdx: index('idx_customer_password_reset_expires').on(table.expiresAt),
}));

// Relations
export const usersRelations = relations(users, ({ many, one: _one }) => ({
  userRoles: many(userRoles),
  content: many(content),
  media: many(media),
  comments: many(comments),
  auditLogs: many(auditLogs),
  sessions: many(sessions),
  apiKeys: many(apiKeys),
  optionHistory: many(optionHistory),
  themeConfigHistory: many(themeConfigHistory),
  previewTokens: many(previewTokens),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  userRoles: many(userRoles),
  rolePermissions: many(rolePermissions),
}));

export const permissionsRelations = relations(permissions, ({ many }) => ({
  rolePermissions: many(rolePermissions),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, { fields: [userRoles.userId], references: [users.id] }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
  permission: one(permissions, { fields: [rolePermissions.permissionId], references: [permissions.id] }),
}));

export const customerUsersRelations = relations(customerUsers, ({ many }) => ({
  sessions: many(customerSessions),
  passwordResetTokens: many(customerPasswordResetTokens),
}));

export const customerSessionsRelations = relations(customerSessions, ({ one }) => ({
  user: one(customerUsers, { fields: [customerSessions.userId], references: [customerUsers.id] }),
}));

export const customerPasswordResetTokensRelations = relations(customerPasswordResetTokens, ({ one }) => ({
  user: one(customerUsers, { fields: [customerPasswordResetTokens.userId], references: [customerUsers.id] }),
}));

export const contentTypesRelations = relations(contentTypes, ({ many }) => ({
  content: many(content),
  contentMeta: many(contentMeta),
  taxonomies: many(contentTypeTaxonomy),
}));

export const contentRelations = relations(content, ({ one, many }) => ({
  contentType: one(contentTypes, { fields: [content.contentTypeId], references: [contentTypes.id] }),
  author: one(users, { fields: [content.authorId], references: [users.id] }),
  parent: one(content, { fields: [content.parentId], references: [content.id] }),
  meta: many(contentMeta),
  revisions: many(contentRevisions),
  schedules: many(contentSchedules),
  previewTokens: many(previewTokens),
  terms: many(contentTerms),
  comments: many(comments),
  lock: one(contentLocks, { fields: [content.id], references: [contentLocks.contentId] }),
  featuredImage: one(media, { fields: [content.featuredImageId], references: [media.id] }),
}));

export const contentLocksRelations = relations(contentLocks, ({ one }) => ({
  content: one(content, { fields: [contentLocks.contentId], references: [content.id] }),
  user: one(users, { fields: [contentLocks.userId], references: [users.id] }),
}));

export const contentMetaRelations = relations(contentMeta, ({ one }) => ({
  content: one(content, { fields: [contentMeta.contentId], references: [content.id] }),
  contentType: one(contentTypes, { fields: [contentMeta.contentTypeId], references: [contentTypes.id] }),
}));

export const contentRevisionsRelations = relations(contentRevisions, ({ one }) => ({
  content: one(content, { fields: [contentRevisions.contentId], references: [content.id] }),
  author: one(users, { fields: [contentRevisions.authorId], references: [users.id] }),
}));

export const contentSchedulesRelations = relations(contentSchedules, ({ one }) => ({
  content: one(content, { fields: [contentSchedules.contentId], references: [content.id] }),
}));

export const taxonomiesRelations = relations(taxonomies, ({ many }) => ({
  terms: many(taxonomyTerms),
  contentTypes: many(contentTypeTaxonomy),
}));

export const taxonomyTermsRelations = relations(taxonomyTerms, ({ one, many }) => ({
  taxonomy: one(taxonomies, { fields: [taxonomyTerms.taxonomyId], references: [taxonomies.id] }),
  parent: one(taxonomyTerms, { fields: [taxonomyTerms.parentId], references: [taxonomyTerms.id] }),
  children: many(taxonomyTerms, { relationName: 'children' }),
  contentTerms: many(contentTerms),
}));

export const contentTypeTaxonomyRelations = relations(contentTypeTaxonomy, ({ one }) => ({
  contentType: one(contentTypes, { fields: [contentTypeTaxonomy.contentTypeId], references: [contentTypes.id] }),
  taxonomy: one(taxonomies, { fields: [contentTypeTaxonomy.taxonomyId], references: [taxonomies.id] }),
}));

export const contentTermsRelations = relations(contentTerms, ({ one }) => ({
  content: one(content, { fields: [contentTerms.contentId], references: [content.id] }),
  term: one(taxonomyTerms, { fields: [contentTerms.taxonomyTermId], references: [taxonomyTerms.id] }),
}));

export const menusRelations = relations(menus, ({ many }) => ({
  items: many(menuItems),
}));

export const menuItemsRelations = relations(menuItems, ({ one, many }) => ({
  menu: one(menus, { fields: [menuItems.menuId], references: [menus.id] }),
  content: one(content, { fields: [menuItems.contentId], references: [content.id] }),
  parent: one(menuItems, { fields: [menuItems.parentId], references: [menuItems.id], relationName: 'children' }),
  children: many(menuItems, { relationName: 'children' }),
}));

export const mediaRelations = relations(media, ({ one, many }) => ({
  uploadedBy: one(users, { fields: [media.uploadedBy], references: [users.id] }),
  meta: many(mediaMeta),
  contentFeatured: many(content, { relationName: 'featuredImage' }),
}));

export const mediaMetaRelations = relations(mediaMeta, ({ one }) => ({
  media: one(media, { fields: [mediaMeta.mediaId], references: [media.id] }),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  content: one(content, { fields: [comments.contentId], references: [content.id] }),
  author: one(users, { fields: [comments.authorId], references: [users.id] }),
}));

export const optionsRelations = relations(options, ({ many }) => ({
  history: many(optionHistory),
}));

export const optionHistoryRelations = relations(optionHistory, ({ one }) => ({
  option: one(options, { fields: [optionHistory.optionId], references: [options.id] }),
  changedBy: one(users, { fields: [optionHistory.changedBy], references: [users.id] }),
}));

export const themesRelations = relations(themes, ({ many }) => ({
  configHistory: many(themeConfigHistory),
  previewTokens: many(previewTokens),
}));

export const themeConfigHistoryRelations = relations(themeConfigHistory, ({ one }) => ({
  theme: one(themes, { fields: [themeConfigHistory.themeId], references: [themes.id] }),
  changedBy: one(users, { fields: [themeConfigHistory.changedBy], references: [users.id] }),
}));

export const pluginsRelations = relations(plugins, ({ many }) => ({
  dependencies: many(pluginDependencies, { relationName: 'dependencies' }),
  dependents: many(pluginDependencies, { relationName: 'dependents' }),
  slots: many(pluginSlots),
}));

export const pluginDependenciesRelations = relations(pluginDependencies, ({ one }) => ({
  plugin: one(plugins, { fields: [pluginDependencies.pluginId], references: [plugins.id], relationName: 'dependencies' }),
  dependsOn: one(plugins, { fields: [pluginDependencies.dependsOnPluginId], references: [plugins.id], relationName: 'dependents' }),
}));

export const pluginSlotsRelations = relations(pluginSlots, ({ one }) => ({
  plugin: one(plugins, { fields: [pluginSlots.pluginId], references: [plugins.id] }),
}));

export const fieldTypeGroupsRelations = relations(fieldTypeGroups, ({ many }) => ({
  groupFields: many(fieldGroupFields),
  layouts: many(fieldGroupFieldLayouts),
  // Relations via location rules are handled at application level
}));

export const fieldTypeExtensionsRelations = relations(fieldTypeExtensions, ({ many: _many }) => ({
  // Relations handled at application level
}));

export const fieldGroupFieldsRelations = relations(fieldGroupFields, ({ one, many }) => ({
  fieldGroup: one(fieldTypeGroups, { fields: [fieldGroupFields.fieldGroupId], references: [fieldTypeGroups.id] }),
  layout: one(fieldGroupFieldLayouts, { fields: [fieldGroupFields.layoutId], references: [fieldGroupFieldLayouts.id] }),
  choices: many(fieldGroupFieldChoices),
  // Hierarchy (parentField / subfields) is handled at the application level.
}));

export const fieldGroupFieldLayoutsRelations = relations(fieldGroupFieldLayouts, ({ one }) => ({
  fieldGroup: one(fieldTypeGroups, { fields: [fieldGroupFieldLayouts.fieldGroupId], references: [fieldTypeGroups.id] }),
  parentField: one(fieldGroupFields, { fields: [fieldGroupFieldLayouts.parentFieldId], references: [fieldGroupFields.id] }),
}));

export const fieldGroupFieldChoicesRelations = relations(fieldGroupFieldChoices, ({ one }) => ({
  field: one(fieldGroupFields, { fields: [fieldGroupFieldChoices.fieldId], references: [fieldGroupFields.id] }),
}));

export const webhooksRelations = relations(webhooks, ({ many }) => ({
  logs: many(webhookLogs),
}));

export const webhookLogsRelations = relations(webhookLogs, ({ one }) => ({
  webhook: one(webhooks, { fields: [webhookLogs.webhookId], references: [webhooks.id] }),
}));

export const previewTokensRelations = relations(previewTokens, ({ one }) => ({
  content: one(content, { fields: [previewTokens.contentId], references: [content.id] }),
  theme: one(themes, { fields: [previewTokens.themeId], references: [themes.id] }),
  user: one(users, { fields: [previewTokens.userId], references: [users.id] }),
}));

export const apiKeysRelations = relations(apiKeys, ({ one, many }) => ({
  user: one(users, { fields: [apiKeys.userId], references: [users.id] }),
  logs: many(apiKeyLogs),
}));

export const apiKeyLogsRelations = relations(apiKeyLogs, ({ one }) => ({
  apiKey: one(apiKeys, { fields: [apiKeyLogs.apiKeyId], references: [apiKeys.id] }),
}));

// Type exports
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Role = typeof roles.$inferSelect;
export type NewRole = typeof roles.$inferInsert;
export type Permission = typeof permissions.$inferSelect;
export type NewPermission = typeof permissions.$inferInsert;
export type ContentType = typeof contentTypes.$inferSelect;
export type NewContentType = typeof contentTypes.$inferInsert;
export type Content = typeof content.$inferSelect;
export type NewContent = typeof content.$inferInsert;
export type ContentMeta = typeof contentMeta.$inferSelect;
export type NewContentMeta = typeof contentMeta.$inferInsert;
export type ContentRevision = typeof contentRevisions.$inferSelect;
export type NewContentRevision = typeof contentRevisions.$inferInsert;
export type ContentSchedule = typeof contentSchedules.$inferSelect;
export type NewContentSchedule = typeof contentSchedules.$inferInsert;
export type Taxonomy = typeof taxonomies.$inferSelect;
export type NewTaxonomy = typeof taxonomies.$inferInsert;
export type TaxonomyTerm = typeof taxonomyTerms.$inferSelect;
export type NewTaxonomyTerm = typeof taxonomyTerms.$inferInsert;
export type Menu = typeof menus.$inferSelect;
export type NewMenu = typeof menus.$inferInsert;
export type MenuItem = typeof menuItems.$inferSelect;
export type NewMenuItem = typeof menuItems.$inferInsert;
export type Media = typeof media.$inferSelect;
export type NewMedia = typeof media.$inferInsert;
export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;
export type Option = typeof options.$inferSelect;
export type NewOption = typeof options.$inferInsert;
export type Theme = typeof themes.$inferSelect;
export type NewTheme = typeof themes.$inferInsert;
export type Plugin = typeof plugins.$inferSelect;
export type NewPlugin = typeof plugins.$inferInsert;
export type FieldTypeGroup = typeof fieldTypeGroups.$inferSelect;
export type NewFieldTypeGroup = typeof fieldTypeGroups.$inferInsert;

export type FieldGroupField = typeof fieldGroupFields.$inferSelect;
export type NewFieldGroupField = typeof fieldGroupFields.$inferInsert;
export type FieldGroupFieldLayout = typeof fieldGroupFieldLayouts.$inferSelect;
export type NewFieldGroupFieldLayout = typeof fieldGroupFieldLayouts.$inferInsert;
export type FieldGroupFieldChoice = typeof fieldGroupFieldChoices.$inferSelect;
export type NewFieldGroupFieldChoice = typeof fieldGroupFieldChoices.$inferInsert;

export type FieldTypeExtension = typeof fieldTypeExtensions.$inferSelect;
export type NewFieldTypeExtension = typeof fieldTypeExtensions.$inferInsert;
export type Locale = typeof locales.$inferSelect;
export type NewLocale = typeof locales.$inferInsert;
export type LocaleString = typeof localeStrings.$inferSelect;
export type NewLocaleString = typeof localeStrings.$inferInsert;
export type LocaleFallback = typeof localeFallback.$inferSelect;
export type NewLocaleFallback = typeof localeFallback.$inferInsert;
export type LocaleConflict = typeof localeConflicts.$inferSelect;
export type NewLocaleConflict = typeof localeConflicts.$inferInsert;
export type Webhook = typeof webhooks.$inferSelect;
export type NewWebhook = typeof webhooks.$inferInsert;
export type PreviewToken = typeof previewTokens.$inferSelect;
export type NewPreviewToken = typeof previewTokens.$inferInsert;
export type ApiKey = typeof apiKeys.$inferSelect;
export type NewApiKey = typeof apiKeys.$inferInsert;
export type CustomerUser = typeof customerUsers.$inferSelect;
export type NewCustomerUser = typeof customerUsers.$inferInsert;
export type CustomerSession = typeof customerSessions.$inferSelect;
export type NewCustomerSession = typeof customerSessions.$inferInsert;
export type CustomerPasswordResetToken = typeof customerPasswordResetTokens.$inferSelect;
export type NewCustomerPasswordResetToken = typeof customerPasswordResetTokens.$inferInsert;
