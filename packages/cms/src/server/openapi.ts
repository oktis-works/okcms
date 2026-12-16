/**
 * Public API contract for tooling that cannot inspect the Hono route tree.
 * Route groups are kept in one registry so the documented version and paths
 * cannot silently drift from the mounted API prefix.
 */
const API_VERSION = 'v1';
const API_PREFIX = `/api/${API_VERSION}`;

const routeGroups = [
  'auth', 'content', 'media', 'users', 'settings', 'themes', 'plugins', 'webhooks',
  'api-keys', 'comments', 'taxonomies', 'menus', 'audit-logs', 'i18n', 'seo',
  'field-groups', 'revisions', 'scheduling', 'dashboard', 'collaboration',
  'blocks', 'email-templates', 'notifications', 'search',
] as const;

export function buildOpenApiDocument() {
  const paths: Record<string, unknown> = Object.fromEntries(routeGroups.map((name) => [
    `${API_PREFIX}/${name}`,
    {
      get: {
        tags: [name],
        summary: `Access the ${name} API resource`,
        responses: { '200': { description: 'Successful response' }, '401': { description: 'Authentication required' } },
      },
    },
  ]));
  Object.assign(paths, {
    [`${API_PREFIX}/content/bulk`]: { patch: { tags: ['content'], summary: 'Apply a state transition to multiple content items', responses: { '200': { description: 'Items updated' } } } },
    [`${API_PREFIX}/media/bulk-delete`]: { post: { tags: ['media'], summary: 'Delete multiple media items', responses: { '200': { description: 'Items deleted' } } } },
    [`${API_PREFIX}/users/bulk`]: { patch: { tags: ['users'], summary: 'Apply a status or delete action to multiple users', responses: { '200': { description: 'Users updated' } } } },
    [`${API_PREFIX}/webhooks/dead-letter`]: { get: { tags: ['webhooks'], summary: 'List failed webhook deliveries', responses: { '200': { description: 'Dead-letter deliveries' }, '401': { description: 'Authentication required' } } } },
    [`${API_PREFIX}/webhooks/dead-letter/{id}/retry`]: { post: { tags: ['webhooks'], summary: 'Retry a failed webhook delivery', responses: { '200': { description: 'Retry queued' } } } },
  });

  return {
    openapi: '3.1.0',
    info: {
      title: 'OkCMS API',
      version: process.env.npm_package_version || '2.4.3',
      description: 'REST API contract. All versioned endpoints live under /api/v1.',
    },
    servers: [{ url: '/' }],
    security: [{ cookieAuth: [] }, { bearerAuth: [] }, { apiKeyAuth: [] }],
    tags: routeGroups.map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: {
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'access_token' },
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      },
    },
    'x-api-versioning': {
      current: API_VERSION,
      policy: 'New breaking contracts receive a new /api/vN prefix; v1 remains supported for the lifetime of the 2.x release line.',
    },
  };
}

export { API_PREFIX, API_VERSION };
