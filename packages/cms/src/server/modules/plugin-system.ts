import { Hono } from 'hono';

/**
 * plugin-system.ts previously duplicated the plugin CRUD routes already defined
 * in modules/plugins.ts (mounted at /api/v1/plugins). All plugin lifecycle
 * endpoints (list, install, activate, deactivate, config, uninstall, build)
 * now live exclusively in plugins.ts. This file keeps an empty router exported
 * so the mount at /api/v1/plugin-system in api.ts remains valid without
 * duplicating any route.
 */
export const pluginSystemRoutes = new Hono();
