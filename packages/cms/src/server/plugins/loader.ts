import { db } from '../db';
import { plugins } from '../db/schema';
import { eq } from 'drizzle-orm';
import { loadPluginModule, unloadPluginModule, getLoadedPlugins } from './hooks';
import { logger } from '../utils/logger';
import { resolve } from 'path';

/**
 * Load every enabled plugin from disk and register its hooks.
 * Plugin entry is resolved from `meta.installPath` + `meta.serverEntry`
 * (defaults to `<cwd>/plugins/<slug>/server/index.ts`).
 */
export async function loadActivePlugins(): Promise<string[]> {
  try {
    const active = await db
      .select()
      .from(plugins)
      .where(eq(plugins.enabled, true));

    for (const plugin of active) {
      const rawMeta = plugin.meta ?? {};
      const meta = typeof rawMeta === 'string' ? JSON.parse(rawMeta) : rawMeta;
      const installPath = (meta.installPath as string) || resolve(process.cwd(), 'plugins', plugin.slug);
      const serverEntry = (meta.entrypoints?.server as string) || 'server/index.ts';
      console.log('[loader] Loading plugin:', plugin.slug, 'from', installPath, serverEntry);
      try {
        await loadPluginModule(plugin.slug, serverEntry, installPath);
        console.log('[loader] Plugin loaded:', plugin.slug);
      } catch (err) {
        console.log('[loader] Plugin failed:', plugin.slug, err instanceof Error ? err.message : String(err));
      }
    }

    logger.info('plugins.loaded', 'Active plugins loaded', { plugins: getLoadedPlugins() });
    return getLoadedPlugins();
  } catch (error) {
    logger.error('plugins.load', 'Failed to load plugins', error as Error);
    return [];
  }
}

export async function reloadPlugins(): Promise<string[]> {
  for (const slug of getLoadedPlugins()) {
    await unloadPluginModule(slug);
  }
  return loadActivePlugins();
}
