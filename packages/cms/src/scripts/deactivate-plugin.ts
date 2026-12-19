import { db } from '../server/db';
import { plugins, pluginDependencies } from '../server/db/schema';
import { eq } from 'drizzle-orm';
import { namespaceForPlugin, cleanupNamespace } from '../server/modules/i18n-service';

export async function deactivatePlugin(plugin: string) {
  const target = await db.query.plugins.findFirst({
    where: eq(plugins.slug, plugin),
  });

  if (!target) {
    console.error(`Plugin "${plugin}" not found`);
    process.exit(1);
  }

  // Check if other active plugins depend on this one
  const dependents = await db.query.pluginDependencies.findMany({
    where: eq(pluginDependencies.dependsOnPluginId, target.id),
    with: { plugin: true },
  });

  const activeDependents = dependents.filter(d => d.plugin.enabled);
  if (activeDependents.length > 0) {
    console.error(
      `Cannot deactivate "${plugin}": active plugins depend on it: ` +
      activeDependents.map(d => d.plugin.slug).join(', ')
    );
    process.exit(1);
  }

  await db.update(plugins)
    .set({ enabled: false, status: 'INSTALLED', updatedAt: new Date() })
    .where(eq(plugins.id, target.id));

  try {
    const manifest = (target.manifest ?? {}) as Record<string, unknown>;
    const namespace = typeof manifest.i18nNamespace === 'string' && manifest.i18nNamespace.trim()
      ? manifest.i18nNamespace.trim()
      : namespaceForPlugin(target.slug);
    await cleanupNamespace(namespace, {});
  } catch (error) {
    console.warn(`Could not mark translations as obsolete for plugin "${plugin}": ${(error as Error).message}`);
  }

  console.log(`Plugin "${plugin}" deactivated`);
}
