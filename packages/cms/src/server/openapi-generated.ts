import { z } from 'zod';

export const API_VERSION = 'v1';
export const API_PREFIX = `/api/${API_VERSION}`;

const uuid = () => z.string().uuid();
const json = () => z.record(z.string(), z.unknown());
const anyValue = () => z.unknown();
const byId = z.object({ id: uuid() });
const byKey = z.object({ key: z.string() });
const byLocale = z.object({ locale: z.string().min(2).max(10) });

/** Zod sources used to generate every request schema in the public contract. */
export const openApiSchemas = {
  LoginRequest: z.object({ email: z.string().email(), password: z.string().min(1), rememberMe: z.boolean().optional() }),
  RegisterRequest: z.object({ email: z.string().email(), password: z.string().min(8), name: z.string().min(1).max(255).optional() }),
  ProfileUpdateRequest: z.object({ name: z.string().min(1).max(255).optional(), avatarUrl: z.string().url().max(2048).nullable().optional(), locale: z.string().min(2).max(10).optional(), timezone: z.string().min(1).max(100).optional() }),
  PasswordChangeRequest: z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8) }),
  PasswordResetRequest: z.object({ email: z.string().email() }),
  PasswordResetConfirmRequest: z.object({ token: z.string(), password: z.string().min(8) }),
  ContentQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), search: z.string().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional(), contentType: z.string().optional(), author: z.string().optional(), dateFrom: z.string().datetime().optional(), dateTo: z.string().datetime().optional(), sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'publishedAt']).default('createdAt'), sortOrder: z.enum(['asc', 'desc']).default('desc') }),
  ContentCreateRequest: z.object({ contentTypeId: uuid(), title: z.string().min(1).max(500), slug: z.string().min(1).max(500).optional(), excerpt: z.string().optional(), body: json().default({}), status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).default('DRAFT'), seo: json().default({}), featuredImageId: uuid().optional(), parentId: uuid().optional(), locale: z.string().default('pt-BR'), meta: json().default({}), termIds: z.array(uuid()).optional() }),
  ContentUpdateRequest: z.object({ contentTypeId: uuid().optional(), title: z.string().min(1).max(500).optional(), slug: z.string().min(1).max(500).optional(), excerpt: z.string().optional(), body: json().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional(), seo: json().optional(), featuredImageId: uuid().optional(), parentId: uuid().optional(), locale: z.string().optional(), meta: json().optional(), termIds: z.array(uuid()).optional() }),
  ContentBulkRequest: z.object({ ids: z.array(uuid()).min(1).max(100), action: z.enum(['publish', 'draft', 'trash']) }),
  TranslationRequest: z.object({ title: z.string().min(1).max(500).optional(), slug: z.string().min(1).max(500).optional(), excerpt: z.string().nullable().optional(), body: json().optional(), seo: json().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional(), meta: json().optional() }),
  TranslateRequest: z.object({ locale: z.string().min(2).max(10), copyContent: z.boolean().default(true), syncNonTranslatable: z.boolean().default(true) }),
  FieldTranslationRequest: z.object({ field: z.enum(['title', 'excerpt', 'body', 'seo', 'meta']), value: anyValue() }),
  ContentTypeCreateRequest: z.object({ name: z.string().min(1).max(100), slug: z.string().min(1).max(100), pluralLabel: z.string().optional(), singularLabel: z.string().optional(), hasArchive: z.boolean().default(false), singleton: z.boolean().default(false), supports: json().default({}), defaultFields: json().default({}), meta: json().default({}) }),
  ContentTypeUpdateRequest: z.object({ name: z.string().min(1).max(100).optional(), slug: z.string().min(1).max(100).optional(), pluralLabel: z.string().optional(), singularLabel: z.string().optional(), hasArchive: z.boolean().optional(), singleton: z.boolean().optional(), supports: json().optional(), defaultFields: json().optional(), meta: json().optional() }),
  MediaQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), search: z.string().optional(), mimeType: z.string().optional(), dateFrom: z.string().datetime().optional(), dateTo: z.string().datetime().optional(), sortBy: z.enum(['createdAt', 'filename', 'sizeBytes']).default('createdAt'), sortOrder: z.enum(['asc', 'desc']).default('desc') }),
  MediaUpdateRequest: z.object({ title: z.string().optional(), altText: z.string().optional(), caption: z.string().optional(), description: z.string().optional(), meta: json().optional() }),
  MediaMigrationRequest: z.object({ from: z.string().min(1), to: z.string().min(1), batchSize: z.number().min(1).max(1000).default(100), dryRun: z.boolean().default(false) }),
  MediaBulkDeleteRequest: z.object({ ids: z.array(uuid()).min(1).max(100) }),
  StorageConfigRequest: z.object({ driver: z.string().default('local'), fallback: z.array(z.string()).default(['local']), drivers: z.record(z.string(), json()).default({}) }),
  StorageTestRequest: z.object({ driver: z.string() }),
  UserQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), search: z.string().optional(), status: z.enum(['ACTIVE', 'INACTIVE']).optional(), role: z.string().optional(), createdFrom: z.string().datetime().optional(), createdTo: z.string().datetime().optional(), sortBy: z.enum(['createdAt', 'email', 'name', 'lastLoginAt']).default('createdAt'), sortOrder: z.enum(['asc', 'desc']).default('desc') }),
  UserCreateRequest: z.object({ email: z.string().email(), password: z.string().min(8), name: z.string().min(1).max(255).optional(), status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'), locale: z.string().default('pt-BR'), timezone: z.string().default('UTC'), roleIds: z.array(uuid()).optional() }),
  UserUpdateRequest: z.object({ email: z.string().email().optional(), name: z.string().min(1).max(255).optional(), status: z.enum(['ACTIVE', 'INACTIVE']).optional(), locale: z.string().optional(), timezone: z.string().optional(), roleIds: z.array(uuid()).optional() }),
  UserPasswordRequest: z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8) }),
  UserBulkRequest: z.object({ ids: z.array(uuid()).min(1).max(100), action: z.enum(['activate', 'deactivate', 'delete']) }),
  RoleRequest: z.object({ name: z.string().min(1).max(100), slug: z.string().min(1).max(100), description: z.string().optional(), permissionIds: z.array(uuid()).optional() }),
  RoleUpdateRequest: z.object({ name: z.string().min(1).max(100).optional(), slug: z.string().min(1).max(100).optional(), description: z.string().optional(), permissionIds: z.array(uuid()).optional() }),
  OptionQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(50), group: z.string().optional(), search: z.string().optional(), visibility: z.enum(['public', 'admin', 'internal', 'secret']).optional() }),
  OptionCreateRequest: z.object({ optionKey: z.string().min(1).max(100), optionValue: anyValue(), group: z.string().default('general'), type: z.enum(['string', 'number', 'boolean', 'json', 'secret']).default('string'), visibility: z.enum(['public', 'admin', 'internal', 'secret']).default('admin') }),
  OptionUpdateRequest: z.object({ optionValue: anyValue().optional(), group: z.string().optional(), type: z.enum(['string', 'number', 'boolean', 'json', 'secret']).optional(), visibility: z.enum(['public', 'admin', 'internal', 'secret']).optional() }),
  OptionsBulkUpdateRequest: z.object({ options: z.array(z.object({ optionKey: z.string(), optionValue: anyValue() })) }),
  ThemeQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(50).default(20) }),
  ThemeConfigRequest: z.object({ config: z.object({ colors: z.object({ primary: z.string().optional(), secondary: z.string().optional(), accent: z.string().optional(), background: z.string().optional(), text: z.string().optional() }).optional(), typography: z.object({ fontFamily: z.string().optional(), fontSize: z.string().optional(), lineHeight: z.string().optional() }).optional(), spacing: z.object({ unit: z.string().optional() }).optional(), layout: z.object({ containerWidth: z.string().optional(), sidebarWidth: z.string().optional() }).optional(), custom: json().optional() }) }),
  PluginQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20) }),
  PluginInstallRequest: z.object({ source: z.string(), version: z.string().optional() }),
  PluginConfigRequest: z.object({ config: json() }),
  WebhookQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20) }),
  WebhookCreateRequest: z.object({ name: z.string().min(1).max(100), url: z.string().url(), events: z.array(z.string()).default([]), authType: z.enum(['none', 'bearer', 'basic', 'api_key', 'hmac_sha256']).default('none'), authConfig: json().default({}) }),
  WebhookUpdateRequest: z.object({ name: z.string().min(1).max(100).optional(), url: z.string().url().optional(), events: z.array(z.string()).optional(), authType: z.enum(['none', 'bearer', 'basic', 'api_key', 'hmac_sha256']).optional(), authConfig: json().optional() }),
  LogsQuery: z.object({ limit: z.coerce.number().int().min(1).max(100).default(20), offset: z.coerce.number().int().min(0).default(0) }),
  ApiKeyQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20) }),
  ApiKeyCreateRequest: z.object({ name: z.string().min(1).max(100), expiresAt: z.string().datetime().optional(), oneTime: z.boolean().default(false) }),
  CommentQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), status: z.enum(['PENDING', 'APPROVED', 'SPAM', 'TRASHED']).optional(), contentId: uuid().optional(), search: z.string().optional() }),
  CommentCreateRequest: z.object({ contentId: uuid(), content: z.string().min(1).max(10000), authorName: z.string().min(1).max(255).optional(), authorEmail: z.string().email().optional() }),
  CommentUpdateRequest: z.object({ status: z.enum(['PENDING', 'APPROVED', 'SPAM', 'TRASHED']).optional(), content: z.string().optional() }),
  TaxonomyQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), search: z.string().optional(), type: z.string().optional() }),
  TaxonomyCreateRequest: z.object({ name: z.string().min(1).max(100), slug: z.string().min(1).max(100), hierarchical: z.boolean().default(false), labels: json().default({}), meta: json().default({}) }),
  TaxonomyUpdateRequest: z.object({ name: z.string().min(1).max(100).optional(), slug: z.string().min(1).max(100).optional(), hierarchical: z.boolean().optional(), labels: json().optional(), meta: json().optional() }),
  TaxonomyContentTypeRequest: z.object({ contentTypeId: uuid() }),
  TermQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(50), search: z.string().optional(), parentId: uuid().optional() }),
  TermCreateRequest: z.object({ taxonomyId: uuid(), name: z.string().min(1).max(255), slug: z.string().min(1).max(255), description: z.string().optional(), parentId: uuid().optional(), sortOrder: z.number().default(0), meta: json().default({}) }),
  TermUpdateRequest: z.object({ taxonomyId: uuid().optional(), name: z.string().min(1).max(255).optional(), slug: z.string().min(1).max(255).optional(), description: z.string().optional(), parentId: uuid().optional(), sortOrder: z.number().optional(), meta: json().optional() }),
  MenuQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(50).default(20) }),
  MenuCreateRequest: z.object({ name: z.string().min(1).max(100), slug: z.string().min(1).max(100), location: z.string().optional(), settings: json().optional() }),
  MenuUpdateRequest: z.object({ name: z.string().min(1).max(100).optional(), slug: z.string().min(1).max(100).optional(), location: z.string().optional(), settings: json().optional() }),
  MenuItemRequest: z.object({ menuId: uuid(), label: z.string().min(1).max(255), url: z.string().optional(), itemType: z.enum(['custom', 'home', 'page', 'post', 'content', 'archive', 'taxonomy']), contentId: uuid().optional(), orderPosition: z.number().default(0), parentId: uuid().optional(), meta: json().default({}) }),
  MenuItemUpdateRequest: z.object({ menuId: uuid().optional(), label: z.string().min(1).max(255).optional(), url: z.string().optional(), itemType: z.enum(['custom', 'home', 'page', 'post', 'content', 'archive', 'taxonomy']).optional(), contentId: uuid().optional(), orderPosition: z.number().optional(), parentId: uuid().optional(), meta: json().optional() }),
  MenuReorderRequest: z.object({ items: z.array(z.object({ id: uuid(), parentId: uuid().nullable().optional(), orderPosition: z.number() })) }),
  AuditQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(50), search: z.string().optional(), userId: uuid().optional(), entityType: z.string().optional(), entityId: z.string().optional(), action: z.string().optional(), startDate: z.string().optional(), endDate: z.string().optional() }),
  LocaleUpdateRequest: z.object({ name: z.string().optional(), nativeName: z.string().optional(), direction: z.enum(['ltr', 'rtl']).optional(), dateFormat: z.string().optional(), timeFormat: z.string().optional(), numberFormat: z.string().optional(), currency: z.string().length(3).optional(), isActive: z.boolean().optional(), isRtl: z.boolean().optional(), pluralRules: json().optional() }),
  SeoConfigRequest: z.object({ enabled: z.boolean().default(true), includeLocaleInUrl: z.boolean().default(true), defaultChangefreq: z.enum(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']).default('weekly'), defaultPriority: z.number().min(0).max(1).default(0.5), excludedContentTypes: z.array(z.string()).default([]), excludedTaxonomies: z.array(z.string()).default([]), maxUrlsPerSitemap: z.number().default(50000), pingSearchEngines: z.boolean().default(true) }),
  RobotsRequest: z.object({ rules: z.array(z.object({ userAgent: z.string(), allow: z.array(z.string()), disallow: z.array(z.string()) })), sitemap: z.string().url().optional() }),
  FieldGroupQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), search: z.string().optional(), active: z.boolean().optional() }),
  FieldGroupRequest: z.object({ name: z.string().min(1).max(255), slug: z.string().min(1).max(100), key: z.string().min(1).max(100).regex(/^[a-z_][a-z0-9_]*$/), position: z.enum(['normal', 'side', 'after_title']).default('normal'), style: z.enum(['standard', 'seamless', 'grouped']).default('standard'), active: z.boolean().default(true), locationRules: z.array(json()).default([]), fields: z.array(json()).default([]), meta: json().default({}) }),
  FieldGroupFieldRequest: z.object({ id: uuid().optional(), parentFieldId: uuid().optional().nullable(), layoutId: uuid().optional().nullable(), name: z.string().min(1).max(255), fieldName: z.string().min(1).max(255), type: z.string().min(1).max(100), category: z.string().max(50).optional().nullable(), config: json().default({}), validation: json().default({}), conditionalLogic: z.array(json()).default([]), sortOrder: z.number().int().default(0), isRequired: z.boolean().default(false), instructions: z.string().optional().nullable(), placeholder: z.string().optional().nullable(), wrapperWidth: z.string().max(20).optional().nullable(), wrapperClass: z.string().max(255).optional().nullable(), fieldVisibility: z.enum(['visible', 'hidden', 'admin_only']).default('visible'), choices: z.array(json()).default([]) }),
  FieldTypeRequest: z.object({ type: z.string().min(1).max(100).regex(/^[a-z-]+(:[a-z-]+)?$/), label: z.string().min(1).max(100), category: z.string().min(1).max(50), icon: z.string().optional(), adminComponentPath: z.string().optional(), adminRendererPath: z.string().optional(), configSchema: json().default({}), supportsConditions: z.boolean().default(false), isPluginType: z.boolean().default(false), pluginName: z.string().optional() }),
  FieldReorderRequest: z.object({ scope: json(), orderedIds: z.array(uuid()) }),
  LayoutReorderRequest: z.object({ fieldGroupId: uuid(), parentFieldId: uuid(), orderedIds: z.array(uuid()) }),
  ChoiceReorderRequest: z.object({ fieldId: uuid(), orderedIds: z.array(uuid()) }),
  RevisionQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) }),
  RestoreRevisionRequest: z.object({ revisionId: uuid() }),
  ScheduleQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), status: z.enum(['pending', 'processing', 'completed', 'failed', 'cancelled']).optional(), action: z.enum(['publish', 'unpublish']).optional(), contentId: uuid().optional() }),
  ScheduleRequest: z.object({ contentId: uuid(), action: z.enum(['publish', 'unpublish']), scheduledAt: z.string().datetime(), recurrence: z.object({ frequency: z.enum(['daily', 'weekly', 'monthly']), interval: z.number().min(1).max(365).default(1), endDate: z.string().datetime().optional(), daysOfWeek: z.array(z.number().min(0).max(6)).optional(), dayOfMonth: z.number().min(1).max(31).optional() }).optional() }),
  CollaborationConfigRequest: z.object({ enabled: z.boolean() }),
  EmailTemplateRequest: z.object({ source: z.string().min(1) }),
  NotificationQuery: z.object({ page: z.coerce.number().min(1).default(1), limit: z.coerce.number().min(1).max(100).default(20), unreadOnly: z.enum(['true', 'false']).optional() }),
  SearchQuery: z.object({ q: z.string().min(1).max(200), type: z.enum(['all', 'content', 'taxonomies', 'media']).default('all'), page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20), contentType: z.string().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional() }),
  SearchContentQuery: z.object({ q: z.string().min(1).max(200), contentType: z.string().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional(), page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20) }),
} satisfies Record<string, z.ZodTypeAny>;

type SchemaName = keyof typeof openApiSchemas;
type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Route = { method: Method; path: string; tag: string; summary: string; query?: SchemaName; body?: SchemaName; params?: z.ZodTypeAny };

const r = (method: Method, path: string, tag: string, summary: string, options: Omit<Route, 'method' | 'path' | 'tag' | 'summary'> = {}): Route => ({ method, path, tag, summary, ...options });
const id = (name: string) => z.object({ [name]: uuid() });
const textParam = (name: string) => z.object({ [name]: z.string() });
const crud = (tag: string, label: string, query?: SchemaName, create?: SchemaName, update?: SchemaName): Route[] => [
  r('get', `/${tag}`, tag, `List ${tag}`, { query }),
  r('post', `/${tag}`, tag, `Create ${label}`, { body: create }),
  r('get', `/${tag}/{id}`, tag, `Get ${label}`, { params: byId }),
  r('put', `/${tag}/{id}`, tag, `Update ${label}`, { params: byId, body: update }),
  r('delete', `/${tag}/{id}`, tag, `Delete ${label}`, { params: byId }),
];

export const openApiRoutes: Route[] = [
  r('post', '/auth/login', 'auth', 'Authenticate a user', { body: 'LoginRequest' }), r('post', '/auth/logout', 'auth', 'End the current session'), r('post', '/auth/refresh', 'auth', 'Refresh the current session'), r('get', '/auth/me', 'auth', 'Get the current user'), r('patch', '/auth/me', 'auth', 'Update the current profile', { body: 'ProfileUpdateRequest' }), r('post', '/auth/me/password', 'auth', 'Change the current password', { body: 'PasswordChangeRequest' }), r('post', '/auth/register', 'auth', 'Register a user', { body: 'RegisterRequest' }), r('post', '/auth/forgot-password', 'auth', 'Request a password reset', { body: 'PasswordResetRequest' }), r('post', '/auth/reset-password', 'auth', 'Reset a password', { body: 'PasswordResetConfirmRequest' }),
  r('get', '/content', 'content', 'List content', { query: 'ContentQuery' }), r('get', '/content/{id}', 'content', 'Get content', { params: byId }), r('post', '/content', 'content', 'Create content', { body: 'ContentCreateRequest' }), r('put', '/content/{id}', 'content', 'Update content', { params: byId, body: 'ContentUpdateRequest' }), r('patch', '/content/bulk', 'content', 'Apply a bulk content action', { body: 'ContentBulkRequest' }), r('get', '/content/{id}/lock', 'content', 'Get the content lock', { params: byId }), r('post', '/content/{id}/lock', 'content', 'Lock content', { params: byId }), r('delete', '/content/{id}/lock', 'content', 'Release a content lock', { params: byId }), r('get', '/content/{id}/translations', 'content', 'List content translations', { params: byId }), r('post', '/content/{id}/translate', 'content', 'Create a translation', { params: byId, body: 'TranslateRequest' }), r('post', '/content/{id}/publish', 'content', 'Publish content', { params: byId }), r('post', '/content/{id}/unpublish', 'content', 'Unpublish content', { params: byId }), r('delete', '/content/{id}', 'content', 'Delete content', { params: byId }), r('get', '/content/types/list', 'content', 'List content types'), r('get', '/content/types/{id}', 'content', 'Get a content type', { params: byId }), r('post', '/content/types', 'content', 'Create a content type', { body: 'ContentTypeCreateRequest' }), r('put', '/content/types/{id}', 'content', 'Update a content type', { params: byId, body: 'ContentTypeUpdateRequest' }), r('delete', '/content/types/{id}', 'content', 'Delete a content type', { params: byId }), r('get', '/content/types/{id}/taxonomies', 'content', 'List content type taxonomies', { params: byId }), r('get', '/content/{id}/preview-tokens', 'content', 'List preview tokens', { params: byId }), r('post', '/content/{id}/preview-token', 'content', 'Create a preview token', { params: byId }), r('delete', '/content/preview-tokens/{id}', 'content', 'Delete a preview token', { params: byId }),
  r('get', '/media', 'media', 'List media', { query: 'MediaQuery' }), r('get', '/media/{id}', 'media', 'Get media', { params: byId }), r('post', '/media/upload', 'media', 'Upload media'), r('put', '/media/{id}', 'media', 'Update media metadata', { params: byId, body: 'MediaUpdateRequest' }), r('put', '/media/{id}/file', 'media', 'Replace a media file', { params: byId }), r('delete', '/media/{id}', 'media', 'Delete media', { params: byId }), r('post', '/media/bulk-delete', 'media', 'Delete multiple media items', { body: 'MediaBulkDeleteRequest' }), r('post', '/media/migrate', 'media', 'Start a media migration', { body: 'MediaMigrationRequest' }), r('get', '/media/migrate/{jobId}', 'media', 'Get a media migration', { params: textParam('jobId') }), r('delete', '/media/migrate/{jobId}', 'media', 'Cancel a media migration', { params: textParam('jobId') }), r('get', '/media/storage/drivers', 'media', 'List storage drivers'), r('get', '/media/storage/config', 'media', 'Get storage configuration'), r('put', '/media/storage/config', 'media', 'Update storage configuration', { body: 'StorageConfigRequest' }), r('post', '/media/storage/test', 'media', 'Test a storage driver', { body: 'StorageTestRequest' }), r('get', '/media/storage/stats', 'media', 'Get storage statistics'),
  ...crud('users', 'user', 'UserQuery', 'UserCreateRequest', 'UserUpdateRequest'), r('patch', '/users/bulk', 'users', 'Apply a bulk user action', { body: 'UserBulkRequest' }), r('post', '/users/{id}/password', 'users', 'Change a user password', { params: byId, body: 'UserPasswordRequest' }), r('get', '/users/roles/list', 'users', 'List roles'), r('get', '/users/permissions/list', 'users', 'List permissions'), r('post', '/users/roles', 'users', 'Create a role', { body: 'RoleRequest' }), r('put', '/users/roles/{id}', 'users', 'Update a role', { params: byId, body: 'RoleUpdateRequest' }), r('delete', '/users/roles/{id}', 'users', 'Delete a role', { params: byId }),
  r('get', '/settings', 'settings', 'List settings', { query: 'OptionQuery' }), r('get', '/settings/groups/public', 'settings', 'Get public settings'), r('get', '/settings/{key}', 'settings', 'Get a setting', { params: byKey }), r('post', '/settings', 'settings', 'Create a setting', { body: 'OptionCreateRequest' }), r('put', '/settings/{key}', 'settings', 'Update a setting', { params: byKey, body: 'OptionUpdateRequest' }), r('patch', '/settings/bulk', 'settings', 'Update multiple settings', { body: 'OptionsBulkUpdateRequest' }), r('delete', '/settings/{key}', 'settings', 'Delete a setting', { params: byKey }), r('get', '/settings/history/{key}', 'settings', 'Get setting history', { params: byKey }), r('get', '/settings/groups/list', 'settings', 'List setting groups'),
  r('get', '/themes', 'themes', 'List themes', { query: 'ThemeQuery' }), r('post', '/themes/sync', 'themes', 'Synchronize themes'), r('delete', '/themes/{id}', 'themes', 'Delete a theme', { params: byId }), r('get', '/themes/{id}', 'themes', 'Get a theme', { params: byId }), r('post', '/themes/{id}/activate', 'themes', 'Activate a theme', { params: byId }), r('post', '/themes/{id}/deactivate', 'themes', 'Deactivate a theme', { params: byId }), r('patch', '/themes/{id}/config', 'themes', 'Update theme configuration', { params: byId, body: 'ThemeConfigRequest' }), r('post', '/themes/{id}/preview-token', 'themes', 'Create a theme preview token', { params: byId }), r('get', '/themes/{id}/config/export', 'themes', 'Export theme configuration', { params: byId }), r('post', '/themes/{id}/config/import', 'themes', 'Import theme configuration', { params: byId, body: 'ThemeConfigRequest' }), r('get', '/themes/{id}/config/history', 'themes', 'Get theme configuration history', { params: byId }),
  r('get', '/plugins', 'plugins', 'List plugins', { query: 'PluginQuery' }), r('post', '/plugins/install', 'plugins', 'Install a plugin', { body: 'PluginInstallRequest' }), r('post', '/plugins/{id}/activate', 'plugins', 'Activate a plugin', { params: byId }), r('post', '/plugins/{id}/deactivate', 'plugins', 'Deactivate a plugin', { params: byId }), r('get', '/plugins/{id}', 'plugins', 'Get a plugin', { params: byId }), r('get', '/plugins/{id}/config', 'plugins', 'Get plugin configuration', { params: byId }), r('put', '/plugins/{id}/config', 'plugins', 'Update plugin configuration', { params: byId, body: 'PluginConfigRequest' }), r('delete', '/plugins/{id}', 'plugins', 'Delete a plugin', { params: byId }), r('post', '/plugins/{id}/build', 'plugins', 'Build a plugin admin bundle', { params: byId }),
  r('get', '/webhooks', 'webhooks', 'List webhooks', { query: 'WebhookQuery' }), r('get', '/webhooks/dead-letter', 'webhooks', 'List failed webhook deliveries', { query: 'WebhookQuery' }), r('post', '/webhooks/dead-letter/{id}/retry', 'webhooks', 'Retry a failed webhook delivery', { params: byId }), r('get', '/webhooks/{id}', 'webhooks', 'Get a webhook', { params: byId }), r('post', '/webhooks', 'webhooks', 'Create a webhook', { body: 'WebhookCreateRequest' }), r('put', '/webhooks/{id}', 'webhooks', 'Update a webhook', { params: byId, body: 'WebhookUpdateRequest' }), r('delete', '/webhooks/{id}', 'webhooks', 'Delete a webhook', { params: byId }), r('post', '/webhooks/{id}/test', 'webhooks', 'Send a webhook test', { params: byId }), r('get', '/webhooks/{id}/logs', 'webhooks', 'List webhook logs', { params: byId, query: 'LogsQuery' }), r('get', '/webhooks/events/list', 'webhooks', 'List webhook events'),
  r('get', '/api-keys', 'api-keys', 'List API keys', { query: 'ApiKeyQuery' }), r('get', '/api-keys/{id}', 'api-keys', 'Get an API key', { params: byId }), r('post', '/api-keys', 'api-keys', 'Create an API key', { body: 'ApiKeyCreateRequest' }), r('delete', '/api-keys/{id}', 'api-keys', 'Delete an API key', { params: byId }), r('get', '/api-keys/{id}/logs', 'api-keys', 'List API key logs', { params: byId, query: 'LogsQuery' }),
  ...crud('comments', 'comment', 'CommentQuery', 'CommentCreateRequest', 'CommentUpdateRequest'), r('post', '/comments/{id}/approve', 'comments', 'Approve a comment', { params: byId }), r('post', '/comments/{id}/spam', 'comments', 'Mark a comment as spam', { params: byId }),
  ...crud('taxonomies', 'taxonomy', 'TaxonomyQuery', 'TaxonomyCreateRequest', 'TaxonomyUpdateRequest'), r('post', '/taxonomies/{id}/content-types', 'taxonomies', 'Attach a content type', { params: byId, body: 'TaxonomyContentTypeRequest' }), r('delete', '/taxonomies/{id}/content-types/{contentTypeId}', 'taxonomies', 'Detach a content type', { params: z.object({ id: uuid(), contentTypeId: uuid() }) }), r('get', '/taxonomies/{id}/terms', 'taxonomies', 'List taxonomy terms', { params: byId, query: 'TermQuery' }), r('get', '/taxonomies/{id}/terms/{termId}', 'taxonomies', 'Get a taxonomy term', { params: z.object({ id: uuid(), termId: uuid() }) }), r('post', '/taxonomies/{id}/terms', 'taxonomies', 'Create a taxonomy term', { params: byId, body: 'TermCreateRequest' }), r('put', '/taxonomies/{id}/terms/{termId}', 'taxonomies', 'Update a taxonomy term', { params: z.object({ id: uuid(), termId: uuid() }), body: 'TermUpdateRequest' }), r('delete', '/taxonomies/{id}/terms/{termId}', 'taxonomies', 'Delete a taxonomy term', { params: z.object({ id: uuid(), termId: uuid() }) }),
  ...crud('menus', 'menu', 'MenuQuery', 'MenuCreateRequest', 'MenuUpdateRequest'), r('get', '/menus/location/{location}', 'menus', 'Get a menu by location', { params: textParam('location') }), r('post', '/menus/{id}/items', 'menus', 'Create a menu item', { params: byId, body: 'MenuItemRequest' }), r('put', '/menus/{id}/items/{itemId}', 'menus', 'Update a menu item', { params: z.object({ id: uuid(), itemId: uuid() }), body: 'MenuItemUpdateRequest' }), r('delete', '/menus/{id}/items/{itemId}', 'menus', 'Delete a menu item', { params: z.object({ id: uuid(), itemId: uuid() }) }), r('post', '/menus/{id}/reorder', 'menus', 'Reorder menu items', { params: byId, body: 'MenuReorderRequest' }),
  r('get', '/audit-logs', 'audit-logs', 'List audit logs', { query: 'AuditQuery' }), r('get', '/audit-logs/stats/summary', 'audit-logs', 'Get audit statistics'), r('get', '/audit-logs/export', 'audit-logs', 'Export audit logs', { query: 'AuditQuery' }), r('get', '/audit-logs/{id}', 'audit-logs', 'Get an audit log', { params: byId }),
  r('get', '/i18n/locales', 'i18n', 'List public locales'), r('get', '/i18n/locales/admin', 'i18n', 'List admin locales'), r('post', '/i18n/locales/init', 'i18n', 'Initialize locales'), r('get', '/i18n/locales/{code}', 'i18n', 'Get a locale', { params: textParam('code') }), r('put', '/i18n/locales/{code}', 'i18n', 'Update a locale', { params: textParam('code'), body: 'LocaleUpdateRequest' }), r('get', '/i18n/content/{id}/translations', 'i18n', 'List content translations', { params: byId }), r('get', '/i18n/content/{id}/translations/{locale}/fields', 'i18n', 'Get translated fields', { params: z.object({ id: uuid(), locale: z.string() }) }), r('put', '/i18n/content/{id}/translations/{locale}/fields', 'i18n', 'Update a translated field', { params: z.object({ id: uuid(), locale: z.string() }), body: 'FieldTranslationRequest' }), r('post', '/i18n/content/{id}/translate', 'i18n', 'Translate content', { params: byId, body: 'TranslateRequest' }), r('put', '/i18n/content/{id}/translations/{locale}', 'i18n', 'Update a translation', { params: z.object({ id: uuid(), locale: z.string() }), body: 'TranslationRequest' }), r('delete', '/i18n/content/{id}/translations/{locale}', 'i18n', 'Delete a translation', { params: z.object({ id: uuid(), locale: z.string() }) }), r('get', '/i18n/translations/{locale}', 'i18n', 'Get translation messages', { params: byLocale }), r('get', '/i18n/catalogs', 'i18n', 'List translation catalogs'),
  r('get', '/seo/config', 'seo', 'Get SEO configuration'), r('put', '/seo/config', 'seo', 'Update SEO configuration', { body: 'SeoConfigRequest' }), r('post', '/seo/sitemap/generate', 'seo', 'Generate a sitemap'), r('get', '/seo/robots', 'seo', 'Get robots configuration'), r('put', '/seo/robots', 'seo', 'Update robots configuration', { body: 'RobotsRequest' }),
  r('get', '/field-groups', 'field-groups', 'List field groups', { query: 'FieldGroupQuery' }), r('get', '/field-groups/{id}', 'field-groups', 'Get a field group', { params: byId }), r('get', '/field-groups/{id}/fields', 'field-groups', 'List group fields', { params: byId }), r('post', '/field-groups', 'field-groups', 'Create a field group', { body: 'FieldGroupRequest' }), r('put', '/field-groups/{id}', 'field-groups', 'Update a field group', { params: byId, body: 'FieldGroupRequest' }), r('delete', '/field-groups/{id}', 'field-groups', 'Delete a field group', { params: byId }), r('post', '/field-groups/{id}/reorder', 'field-groups', 'Reorder group fields', { params: byId, body: 'FieldReorderRequest' }), r('post', '/field-groups/{id}/fields', 'field-groups', 'Add a group field', { params: byId, body: 'FieldGroupFieldRequest' }), r('put', '/field-groups/fields/{fieldId}', 'field-groups', 'Update a group field', { params: id('fieldId'), body: 'FieldGroupFieldRequest' }), r('delete', '/field-groups/fields/{fieldId}', 'field-groups', 'Delete a group field', { params: id('fieldId') }), r('post', '/field-groups/fields/{fieldId}/duplicate', 'field-groups', 'Duplicate a group field', { params: id('fieldId') }), r('post', '/field-groups/{id}/choices/reorder', 'field-groups', 'Reorder field choices', { params: byId, body: 'ChoiceReorderRequest' }), r('post', '/field-groups/{id}/layouts/reorder', 'field-groups', 'Reorder field layouts', { params: byId, body: 'LayoutReorderRequest' }), r('get', '/field-groups/types/list', 'field-groups', 'List field types'), r('get', '/field-groups/types/{type}', 'field-groups', 'Get a field type', { params: textParam('type') }), r('post', '/field-groups/types', 'field-groups', 'Create a field type', { body: 'FieldTypeRequest' }), r('get', '/field-groups/resolve/{contentId}', 'field-groups', 'Resolve fields for content', { params: id('contentId') }),
  r('get', '/revisions/content/{id}/revisions', 'revisions', 'List content revisions', { params: byId, query: 'RevisionQuery' }), r('get', '/revisions/content/revisions/{id}', 'revisions', 'Get a content revision', { params: byId }), r('get', '/revisions/content/revisions/{id}/diff', 'revisions', 'Compare a revision', { params: byId }), r('post', '/revisions/content/{id}/revisions/{revisionId}/restore', 'revisions', 'Restore a revision', { params: z.object({ id: uuid(), revisionId: uuid() }), body: 'RestoreRevisionRequest' }), r('delete', '/revisions/content/{id}/revisions/cleanup', 'revisions', 'Clean up revisions', { params: byId }),
  r('get', '/scheduling', 'scheduling', 'List scheduled actions', { query: 'ScheduleQuery' }), r('get', '/scheduling/{id}', 'scheduling', 'Get a scheduled action', { params: byId }), r('post', '/scheduling', 'scheduling', 'Create a scheduled action', { body: 'ScheduleRequest' }), r('put', '/scheduling/{id}', 'scheduling', 'Update a scheduled action', { params: byId, body: 'ScheduleRequest' }), r('delete', '/scheduling/{id}', 'scheduling', 'Delete a scheduled action', { params: byId }), r('post', '/scheduling/{id}/retry', 'scheduling', 'Retry a scheduled action', { params: byId }), r('post', '/scheduling/{id}/cancel', 'scheduling', 'Cancel a scheduled action', { params: byId }), r('get', '/scheduling/stats/overview', 'scheduling', 'Get scheduling statistics'),
  r('get', '/dashboard/stats', 'dashboard', 'Get dashboard statistics'), r('get', '/dashboard/activity', 'dashboard', 'Get dashboard activity'), r('get', '/dashboard/published', 'dashboard', 'Get published content statistics'), r('get', '/collaboration/config', 'collaboration', 'Get collaboration configuration'), r('patch', '/collaboration/config', 'collaboration', 'Update collaboration configuration', { body: 'CollaborationConfigRequest' }), r('get', '/collaboration/sessions', 'collaboration', 'List collaboration sessions'), r('post', '/collaboration/sessions/{contentId}/terminate', 'collaboration', 'Terminate a collaboration session', { params: id('contentId') }), r('get', '/collaboration/stats', 'collaboration', 'Get collaboration statistics'),

  r('get', '/email-templates', 'email-templates', 'List email templates'), r('get', '/email-templates/{name}', 'email-templates', 'Get an email template', { params: textParam('name') }), r('put', '/email-templates/{name}', 'email-templates', 'Update an email template', { params: textParam('name'), body: 'EmailTemplateRequest' }), r('delete', '/email-templates/{name}', 'email-templates', 'Delete an email template', { params: textParam('name') }), r('get', '/notifications', 'notifications', 'List notifications', { query: 'NotificationQuery' }), r('post', '/notifications/read-all', 'notifications', 'Mark all notifications as read'), r('post', '/notifications/{id}/read', 'notifications', 'Mark a notification as read', { params: byId }), r('get', '/search', 'search', 'Search the CMS', { query: 'SearchQuery' }), r('get', '/search/content', 'search', 'Search content', { query: 'SearchContentQuery' }),
];

const jsonSchema = (schema: z.ZodTypeAny): Record<string, unknown> => {
  const output = z.toJSONSchema(schema) as Record<string, unknown>;
  delete output.$schema;
  return output;
};

function schemaRef(name: string) { return { $ref: `#/components/schemas/${name}` }; }

function parametersFor(route: Route): Array<Record<string, unknown>> {
  const parameters: Array<Record<string, unknown>> = [];
  if (route.params) {
    const generated = jsonSchema(route.params);
    const properties = (generated.properties ?? {}) as Record<string, Record<string, unknown>>;
    for (const match of route.path.matchAll(/\{([^}]+)\}/g)) parameters.push({ name: match[1], in: 'path', required: true, schema: properties[match[1]] ?? { type: 'string' } });
  }
  if (route.query) {
    const generated = jsonSchema(openApiSchemas[route.query]);
    const properties = (generated.properties ?? {}) as Record<string, Record<string, unknown>>;
    const required = new Set((generated.required ?? []) as string[]);
    for (const [name, schema] of Object.entries(properties)) parameters.push({ name, in: 'query', required: required.has(name), schema });
  }
  return parameters;
}

function operationFor(route: Route): Record<string, unknown> {
  const operation: Record<string, unknown> = {
    tags: [route.tag],
    operationId: `${route.method}_${route.path.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')}`,
    summary: route.summary,
    description: `${route.summary}. This operation is part of the versioned ${API_VERSION} REST API.`,
    security: [{ cookieAuth: [] }, { bearerAuth: [] }, { apiKeyAuth: [] }],
    responses: {
      '200': { description: 'Successful response', content: { 'application/json': { schema: schemaRef('JsonResponse') } } },
      '400': { description: 'Invalid request', content: { 'application/json': { schema: schemaRef('ErrorResponse') } } },
      '401': { description: 'Authentication required', content: { 'application/json': { schema: schemaRef('ErrorResponse') } } },
      '403': { description: 'Permission denied', content: { 'application/json': { schema: schemaRef('ErrorResponse') } } },
      '404': { description: 'Resource not found', content: { 'application/json': { schema: schemaRef('ErrorResponse') } } },
    },
  };
  const parameters = parametersFor(route);
  if (parameters.length) operation.parameters = parameters;
  if (route.body) operation.requestBody = { required: true, content: { 'application/json': { schema: schemaRef(route.body) } } };
  return operation;
}

export function buildOpenApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of openApiRoutes) {
    const path = `${API_PREFIX}${route.path}`;
    paths[path] ??= {};
    paths[path][route.method] = operationFor(route);
  }
  const componentSchemas = Object.fromEntries(Object.entries(openApiSchemas).map(([name, schema]) => [name, jsonSchema(schema)]));
  componentSchemas.JsonResponse = { type: 'object', additionalProperties: true, description: 'JSON response returned by the route.' };
  componentSchemas.ErrorResponse = { type: 'object', required: ['error'], properties: { error: { type: 'string' }, message: { type: 'string' }, requestId: { type: 'string' } }, additionalProperties: true };
  return {
    openapi: '3.1.0',
    jsonSchemaDialect: 'https://json-schema.org/draft/2020-12/schema',
    info: { title: 'OkCMS API', version: process.env.npm_package_version || '2.4.3', description: 'Complete versioned REST API contract generated from Zod 4 request schemas and the mounted Hono route registry.' },
    servers: [{ url: '/' }],
    security: [{ cookieAuth: [] }, { bearerAuth: [] }, { apiKeyAuth: [] }],
    tags: [...new Set(openApiRoutes.map((route) => route.tag))].map((name) => ({ name })),
    paths,
    components: { schemas: componentSchemas, securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'access_token' }, bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' } } },
    'x-api-versioning': { current: API_VERSION, policy: 'New breaking contracts receive a new /api/vN prefix; v1 remains supported for the lifetime of the 2.x release line.' },
    'x-zod-generation': { library: 'zod', version: '4.x', schemaCount: Object.keys(componentSchemas).length, operationCount: openApiRoutes.length, source: 'packages/cms/src/server/openapi-generated.ts' },
  };
}

export function validateOpenApiDocument(document: ReturnType<typeof buildOpenApiDocument>): string[] {
  const errors: string[] = [];
  const paths = document.paths as Record<string, Record<string, Record<string, unknown>>>;
  const schemas = document.components.schemas as Record<string, unknown>;
  for (const [path, operations] of Object.entries(paths)) for (const [method, operation] of Object.entries(operations)) {
    if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
    if (!operation.operationId || !operation.summary || !operation.responses) errors.push(`${method.toUpperCase()} ${path} is missing operation metadata`);
    const body = operation.requestBody as { content?: Record<string, { schema?: { $ref?: string } }> } | undefined;
    const ref = body?.content?.['application/json']?.schema?.$ref;
    if (ref && !schemas[ref.replace('#/components/schemas/', '')]) errors.push(`${method.toUpperCase()} ${path} references missing schema ${ref}`);
  }
  return errors;
}
