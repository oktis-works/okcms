import { resolve } from 'path';
import { db } from '../server/db';
import { plugins } from '../server/db/schema';
import { eq } from 'drizzle-orm';
import {
  importNamespaceFromDirectory,
  namespaceForPlugin,
} from '../server/modules/i18n-service';

export async function activatePlugin(plugin: string) {
  const target = await db.query.plugins.findFirst({
    where: eq(plugins.slug, plugin),
    with: {
      dependencies: {
        with: { dependsOn: true },
      },
    },
  });

  if (!target) {
    console.error(`Plugin "${plugin}" not found`);
    process.exit(1);
  }

  // Check dependencies are active
  for (const dep of target.dependencies ?? []) {
    const depPlugin = await db.query.plugins.findFirst({
      where: eq(plugins.id, dep.dependsOnPluginId),
    });
    if (!depPlugin || !depPlugin.enabled) {
      console.error(`Dependency "${dep.dependsOnPluginId}" is not active for plugin "${plugin}"`);
      process.exit(1);
    }
  }

  await db.update(plugins)
    .set({ enabled: true, status: 'ACTIVE', updatedAt: new Date() })
    .where(eq(plugins.id, target.id));

  try {
    const manifest = (target.manifest ?? {}) as Record<string, unknown>;
    const namespace = typeof manifest.i18nNamespace === 'string' && manifest.i18nNamespace.trim()
      ? manifest.i18nNamespace.trim()
      : namespaceForPlugin(target.slug);
    await importNamespaceFromDirectory(namespace, resolve(process.cwd(), 'plugins', target.slug));
  } catch (error) {
    console.warn(`Could not import translations for plugin "${plugin}": ${(error as Error).message}`);
  }

  console.log(`Plugin "${plugin}" activated`);
}
