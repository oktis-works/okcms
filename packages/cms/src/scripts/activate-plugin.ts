import { db } from '../server/db';
import { plugins } from '../server/db/schema';
import { eq } from 'drizzle-orm';
import { resolve } from 'path';
import { importPluginCatalog } from '../server/modules/i18n-service';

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

  const manifest = (target.manifest ?? {}) as Record<string, unknown>;

  await db.update(plugins)
    .set({ enabled: true, status: 'ACTIVE', updatedAt: new Date() })
    .where(eq(plugins.id, target.id));

  console.log(`Plugin "${plugin}" activated`);

  // Best effort: a broken catalog file must never block activation.
  try {
    const rawMeta = target.meta ?? {};
    const meta = typeof rawMeta === 'string' ? JSON.parse(rawMeta) : rawMeta;
    const installPath =
      (meta.installPath as string) || resolve(process.cwd(), 'plugins', plugin);
    const { imported, warnings } = await importPluginCatalog(installPath, {
      updatedBy: 'plugin-activation',
    });
    for (const warning of warnings) console.warn(`i18n: ${warning}`);
    if (imported > 0) console.log(`i18n: imported ${imported} strings`);
  } catch (error) {
    console.warn(`i18n: import failed: ${(error as Error).message}`);
  }
}
