import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { plugins, pluginDependencies, pluginSlots } from '../db/schema';
import { eq, desc, count, inArray } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { fireWebhookEvent } from '../utils/webhook-events';
import { requirePermission } from '../middleware/auth';
import { promises as fs } from 'fs';
import { isAbsolute, join, resolve } from 'path';
import semver from 'semver';
import type { PluginManifest } from '../../plugin-sdk';
import { $ } from 'bun';
import { withSpan } from '../tracing';
import { PACKAGE_ROOT } from '../config';
import {
  namespaceForPlugin,
  cleanupNamespace,
  importPluginCatalog,
} from './i18n-service';

export async function downloadNpmPackage(packageSpec: string, version?: string): Promise<string> {
  const tempDir = await fs.mkdtemp(join(resolve('/tmp'), 'okcms-plugin-'));
  const fullSpec = version ? `${packageSpec}@${version}` : packageSpec;
  
  try {
    // Use bun to install the package in the temp directory
    await $`cd ${tempDir} && bun add ${fullSpec}`.quiet();
    
    // Find the package directory in node_modules
    const packageName = packageSpec.split('/').pop() || packageSpec;
    const moduleDir = join(tempDir, 'node_modules', packageName);
    
    if (!await fs.access(moduleDir).then(() => true).catch(() => false)) {
      // Try to find it with scoped package names
      const entries = await fs.readdir(join(tempDir, 'node_modules'), { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const scopedPath = join(tempDir, 'node_modules', entry.name, packageName);
          if (await fs.access(scopedPath).then(() => true).catch(() => false)) {
            return join(tempDir, 'node_modules', entry.name, packageName);
          }
        }
      }
    }
    
    return moduleDir;
  } catch (error) {
    await fs.rm(tempDir, { recursive: true, force: true });
    throw new Error(`Failed to download npm package ${packageSpec}: ${(error as Error).message}`);
  }
}

export async function downloadGitHubRepo(repo: string, branch: string): Promise<string> {
  const tempDir = await fs.mkdtemp(join(resolve('/tmp'), 'okcms-plugin-'));
  
  try {
    // Clone the repository
    await $`git clone --depth 1 --branch ${branch} https://github.com/${repo}.git ${tempDir}`.quiet();
    
    // If it's a monorepo, look for plugin.json in subdirectories
    const entries = await fs.readdir(tempDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name !== '.git' && entry.name !== 'node_modules') {
        const subPath = join(tempDir, entry.name, 'plugin.json');
        if (await fs.access(subPath).then(() => true).catch(() => false)) {
          return join(tempDir, entry.name);
        }
      }
    }
    
    return tempDir;
  } catch (error) {
    await fs.rm(tempDir, { recursive: true, force: true });
    throw new Error(`Failed to download GitHub repo ${repo}: ${(error as Error).message}`);
  }
}

const pluginManifestSchema = z.object({
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(100),
  version: z.string().min(1).max(50),
  description: z.string().optional(),
  author: z.string().optional(),
  license: z.string().optional(),
  i18nNamespace: z.string().min(1).max(100).optional(),
  locales: z.array(z.string()).optional(),
  permissions: z.array(z.string()).optional(),
  entrypoints: z.record(z.string(), z.string()).optional(),
  compatibility: z.object({
    cms: z.string().optional(),
    php: z.string().optional(),
  }).passthrough().optional(),
  dependencies: z.array(z.object({
    plugin: z.string(),
    versionRange: z.string(),
  }).passthrough()).optional(),
  admin: z.object({
    sidebar: z.object({
      pages: z.array(z.object({
        slug: z.string(),
        label: z.string(),
        component: z.string(),
        icon: z.string().optional(),
        permission: z.string().optional(),
      }).passthrough()).optional(),
    }).passthrough().optional(),
    dashboardWidgets: z.array(z.object({
      componentId: z.string(),
      label: z.string(),
      columnsSpan: z.number().min(1).max(12).optional(),
    }).passthrough()).optional(),
    metaBoxes: z.array(z.object({
      componentId: z.string(),
      label: z.string(),
      screens: z.array(z.string()).optional(),
      context: z.string().optional(),
      priority: z.string().optional(),
    }).passthrough()).optional(),
  }).passthrough().optional(),
  settings: z.object({
    fields: z.array(z.object({
      key: z.string(),
      label: z.string(),
      type: z.string(),
      required: z.boolean().optional(),
      default: z.unknown().optional(),
    }).passthrough()).optional(),
  }).passthrough().optional(),
}).passthrough();

const pluginQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

const pluginInstallSchema = z.object({
  source: z.string(), // npm package name, github url, or local path
  version: z.string().optional(),
});

export const pluginsRoutes = new Hono()

  // GET /api/v1/plugins - List plugins
  .get('/', requirePermission('plugins:read'), zValidator('query', pluginQuerySchema), async (c) => {
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const [items, totalResult] = await Promise.all([
      db.select({
        id: plugins.id,
        name: plugins.name,
        slug: plugins.slug,
        version: plugins.version,
        status: plugins.status,
        enabled: plugins.enabled,
        manifest: plugins.manifest,
        compatibility: plugins.compatibility,
        meta: plugins.meta,
        createdAt: plugins.createdAt,
        updatedAt: plugins.updatedAt,
      })
      .from(plugins)
      .orderBy(desc(plugins.createdAt))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(plugins),
    ]);

    const total = totalResult[0]?.count || 0;

    // Fetch dependencies and slots for each plugin
    const pluginIds = items.map(p => p.id);
    const [deps, slots] = await Promise.all([
      pluginIds.length > 0
        ? db.select().from(pluginDependencies).where(inArray(pluginDependencies.pluginId, pluginIds))
        : [],
      pluginIds.length > 0
        ? db.select().from(pluginSlots).where(inArray(pluginSlots.pluginId, pluginIds))
        : [],
    ]);

    const depsByPlugin = new Map<string, typeof deps>();
    for (const d of deps) {
      const existing = depsByPlugin.get(d.pluginId) || [];
      existing.push(d);
      depsByPlugin.set(d.pluginId, existing);
    }

    const slotsByPlugin = new Map<string, typeof slots>();
    for (const s of slots) {
      const existing = slotsByPlugin.get(s.pluginId) || [];
      existing.push(s);
      slotsByPlugin.set(s.pluginId, existing);
    }

    const data = items.map(plugin => ({
      ...plugin,
      dependencies: depsByPlugin.get(plugin.id) || [],
      slots: slotsByPlugin.get(plugin.id) || [],
    }));

    return c.json({
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // POST /api/v1/plugins/install - Install plugin
  .post('/install', requirePermission('plugins:write'), zValidator('json', pluginInstallSchema), async (c) => {
    const { source, version } = c.req.valid('json');
    const requestId = c.get('requestId');

    try {
      // Get CMS version from the okcms package, not from the project's own
      // package.json (its version is the project version).
      const pkgJsonPath = resolve(PACKAGE_ROOT, 'package.json');
      const pkgJsonContent = await fs.readFile(pkgJsonPath, 'utf-8');
      const pkgJson = JSON.parse(pkgJsonContent);
      const cmsVersion = pkgJson.version || '1.0.0';

      let pluginPath: string;
      let manifest: PluginManifest = {} as PluginManifest;
      let tempDir: string | null = null;

      if (source.startsWith('./') || source.startsWith('/')) {
        // Local path, resolved against the project directory
        pluginPath = isAbsolute(source) ? source : resolve(process.cwd(), source);
        const manifestPath = join(pluginPath, 'plugin.json');
        const manifestContent = await fs.readFile(manifestPath, 'utf-8');
        manifest = JSON.parse(manifestContent) as PluginManifest;
      } else if (source.startsWith('github:')) {
        // GitHub repository: github:owner/repo[#branch]
        const ghSource = source.replace('github:', '');
        const [repo, branch = 'main'] = ghSource.split('#');
        tempDir = await withSpan(
          'plugin.install.download',
          { attributes: { 'okcms.plugin.source': 'github' } },
          () => downloadGitHubRepo(repo, branch)
        );
        pluginPath = tempDir;
        const manifestPath = join(pluginPath, 'plugin.json');
        const manifestContent = await fs.readFile(manifestPath, 'utf-8');
        manifest = JSON.parse(manifestContent) as PluginManifest;
      } else {
        // npm package: package-name[@version]
        const npmPackage = source;
        tempDir = await withSpan(
          'plugin.install.download',
          { attributes: { 'okcms.plugin.source': 'npm' } },
          () => downloadNpmPackage(npmPackage, version)
        );
        pluginPath = tempDir;
        const manifestPath = join(pluginPath, 'plugin.json');
        const manifestContent = await fs.readFile(manifestPath, 'utf-8');
        manifest = JSON.parse(manifestContent) as PluginManifest;
      }

      // Validate the complete install manifest before touching the database.
      const manifestValidation = pluginManifestSchema.safeParse(manifest);
      if (!manifestValidation.success) {
        return c.json({ error: 'Invalid plugin manifest', details: manifestValidation.error.format() }, 400);
      }
      manifest = { ...manifest, ...manifestValidation.data } as PluginManifest;

      // Check compatibility
      const compat = manifest.compatibility as Record<string, unknown> | undefined;
      if (compat?.cms) {
        const range = compat.cms as string;
        if (!semver.satisfies(cmsVersion, range)) {
          return c.json({
            error: `Plugin ${manifest.name} requires CMS version ${range}, but current version is ${cmsVersion}`,
          }, 400);
        }
      }

      // Persist the plugin files under plugins/<slug> so activation can load
      // entrypoints, admin bundles and locale catalogs.
      const sourceDir = resolve(pluginPath);
      const pluginsRoot = resolve(process.cwd(), 'plugins');
      const destinationDir = resolve(pluginsRoot, manifest.slug as string);
      if (sourceDir !== destinationDir) {
        await fs.mkdir(pluginsRoot, { recursive: true });
        await fs.rm(destinationDir, { recursive: true, force: true });
        await fs.cp(sourceDir, destinationDir, { recursive: true });
      }

      const existing = await db.query.plugins.findFirst({
        where: eq(plugins.slug, manifest.slug as string),
      });

      let pluginId: string;

      if (existing) {
        // Update existing
        await db.update(plugins)
          .set({
            version: manifest.version as string,
            manifest,
            status: 'INSTALLED',
            updatedAt: new Date(),
          })
          .where(eq(plugins.id, existing.id));
        pluginId = existing.id;
      } else {
        // Create new
        const [newPlugin] = await db.insert(plugins).values({
          name: manifest.name as string,
          slug: manifest.slug as string,
          version: manifest.version as string,
          status: 'INSTALLED',
          enabled: false,
          manifest,
          compatibility: compat || {},
          meta: {},
        }).returning();
        pluginId = newPlugin.id;
      }

      // Register dependencies
      if (manifest.dependencies) {
        await db.delete(pluginDependencies).where(eq(pluginDependencies.pluginId, pluginId));
        await db.insert(pluginDependencies).values(
          (manifest.dependencies as Array<{ plugin: string; versionRange: string }>).map(dep => ({
            pluginId,
            dependsOnPluginId: dep.plugin, // Would need to resolve to actual plugin ID
            versionRange: dep.versionRange,
          }))
        );
      }

      // Check plugin dependency version ranges
      if (manifest.dependencies) {
        for (const dep of manifest.dependencies as Array<{ plugin: string; versionRange: string }>) {
          const depPlugin = await db.query.plugins.findFirst({
            where: eq(plugins.slug, dep.plugin),
          });
          if (depPlugin && depPlugin.version) {
            if (!semver.satisfies(depPlugin.version, dep.versionRange)) {
              return c.json({
                error: `Plugin ${manifest.name} depends on ${dep.plugin}@${dep.versionRange}, but installed version is ${depPlugin.version}`,
              }, 400);
            }
          }
        }
      }

      // Register slots
      if (manifest.admin) {
        await db.delete(pluginSlots).where(eq(pluginSlots.pluginId, pluginId));
        const slotEntries: typeof pluginSlots.$inferInsert[] = [];

        if (manifest.admin.sidebar?.pages) {
          for (const page of manifest.admin.sidebar.pages) {
            slotEntries.push({
              pluginId,
              slotName: 'sidebar',
              componentId: page.component,
              config: { slug: page.slug, label: page.label },
            });
          }
        }

        if (manifest.admin.dashboardWidgets) {
          for (const widget of manifest.admin.dashboardWidgets) {
            slotEntries.push({
              pluginId,
              slotName: 'dashboardWidget',
              componentId: widget.componentId,
              config: { label: widget.label, columnsSpan: widget.columnsSpan },
            });
          }
        }

        if (manifest.admin.metaBoxes) {
          for (const box of manifest.admin.metaBoxes) {
            slotEntries.push({
              pluginId,
              slotName: 'metaBox',
              componentId: box.componentId,
              config: { label: box.label, screens: box.screens, context: box.context, priority: box.priority },
            });
          }
        }

        if (slotEntries.length > 0) {
          await db.insert(pluginSlots).values(slotEntries);
        }
      }

      logger.info('plugin.installed', 'Plugin installed', { pluginId, slug: manifest.slug, requestId });

      // Cleanup temp directory
      if (tempDir) {
        await fs.rm(tempDir, { recursive: true, force: true });
      }

      return c.json({ success: true, pluginId });
    } catch (error) {
      logger.error('plugin.install', 'Plugin install failed', error as Error, { requestId });
      return c.json({ error: 'Install failed' }, 500);
    }
  })

  // POST /api/v1/plugins/:id/activate - Activate plugin
  .post('/:id/activate', requirePermission('plugins:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const plugin = await db.query.plugins.findFirst({
      where: eq(plugins.id, id),
      with: {
        dependencies: {
          with: { dependsOn: true },
        },
      },
    });

    if (!plugin) {
      return c.json({ error: 'Plugin not found' }, 404);
    }

    // Check dependencies
    for (const dep of plugin.dependencies) {
      const depPlugin = await db.query.plugins.findFirst({
        where: eq(plugins.id, dep.dependsOnPluginId),
      });
      if (!depPlugin || !depPlugin.enabled) {
        return c.json({ error: `Dependency ${dep.dependsOnPluginId} not satisfied` }, 400);
      }
    }

    await db.update(plugins)
      .set({ enabled: true, status: 'ACTIVE', updatedAt: new Date() })
      .where(eq(plugins.id, id));

    // Best effort: plugin packages may ship XLIFF/JSON catalogs, and a broken
    // file must never block activation.
    try {
      const rawMeta = plugin.meta ?? {};
      const meta = typeof rawMeta === 'string' ? JSON.parse(rawMeta) : rawMeta;
      const installPath =
        (meta.installPath as string) || resolve(process.cwd(), 'plugins', plugin.slug);
      const { imported, warnings } = await importPluginCatalog(installPath, {
        updatedBy: 'plugin-activation',
      });
      for (const warning of warnings) {
        logger.warn('plugin.i18n', warning, { pluginId: id, requestId });
      }
      if (imported > 0) {
        logger.info('plugin.i18n', 'Plugin translations imported', {
          pluginId: id,
          imported,
          requestId,
        });
      }
    } catch (error) {
      logger.warn('plugin.i18n', 'Plugin translation import failed', {
        pluginId: id,
        requestId,
        error: (error as Error).message,
      });
    }

    await fireWebhookEvent('plugin.activated', { pluginId: id });
    logger.info('plugin.activated', 'Plugin activated', { pluginId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/plugins/:id/deactivate - Deactivate plugin
  .post('/:id/deactivate', requirePermission('plugins:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const plugin = await db.query.plugins.findFirst({
      where: eq(plugins.id, id),
    });

    if (!plugin) {
      return c.json({ error: 'Plugin not found' }, 404);
    }

    // Check if other plugins depend on this
    const dependents = await db.query.pluginDependencies.findMany({
      where: eq(pluginDependencies.dependsOnPluginId, id),
      with: { plugin: true },
    });

    const activeDependents = dependents.filter(d => d.plugin.enabled);
    if (activeDependents.length > 0) {
      return c.json({ 
        error: 'Cannot deactivate: other active plugins depend on this',
        dependents: activeDependents.map(d => d.plugin.slug),
      }, 400);
    }

    await db.update(plugins)
      .set({ enabled: false, status: 'INSTALLED', updatedAt: new Date() })
      .where(eq(plugins.id, id));

    try {
      const manifest = (plugin.manifest ?? {}) as Record<string, unknown>;
      const namespace = typeof manifest.i18nNamespace === 'string' && manifest.i18nNamespace.trim()
        ? manifest.i18nNamespace.trim()
        : namespaceForPlugin(plugin.slug);
      await cleanupNamespace(namespace, {});
    } catch (error) {
      logger.warn('plugin.i18n', 'Could not mark plugin translations as obsolete', {
        pluginId: id,
        error: (error as Error).message,
      });
    }

    await fireWebhookEvent('plugin.deactivated', { pluginId: id });
    logger.info('plugin.deactivated', 'Plugin deactivated', { pluginId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/plugins/:id - Get plugin detail with full manifest
  // Accepts either UUID id or unique slug
  .get('/:id', requirePermission('plugins:read'), async (c) => {
    const idOrSlug = c.req.param('id');

    // Try to find by UUID first, then by slug
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    const plugin = isUuid
      ? await db.query.plugins.findFirst({ where: eq(plugins.id, idOrSlug) })
      : await db.query.plugins.findFirst({ where: eq(plugins.slug, idOrSlug) });

    if (!plugin) {
      return c.json({ error: 'Plugin not found' }, 404);
    }

    // Fetch dependencies and slots
    const [deps, slots] = await Promise.all([
      db.select().from(pluginDependencies).where(eq(pluginDependencies.pluginId, plugin.id)),
      db.select().from(pluginSlots).where(eq(pluginSlots.pluginId, plugin.id)),
    ]);

    return c.json({
      data: {
        ...plugin,
        dependencies: deps,
        slots: slots,
      },
    });
  })

  // GET /api/v1/plugins/:id/config - Get plugin config
  .get('/:id/config', requirePermission('plugins:read'), async (c) => {
    const id = c.req.param('id');

    const plugin = await db.query.plugins.findFirst({
      where: eq(plugins.id, id),
    });

    if (!plugin) {
      return c.json({ error: 'Plugin not found' }, 404);
    }

    return c.json({ config: plugin.meta });
  })

  // PUT /api/v1/plugins/:id/config - Update plugin config
  .put('/:id/config', requirePermission('plugins:write'), zValidator('json', z.object({
    config: z.record(z.string(), z.unknown()),
  })), async (c) => {
    const id = c.req.param('id');
    const { config } = c.req.valid('json');
    const requestId = c.get('requestId');

    const plugin = await db.query.plugins.findFirst({
      where: eq(plugins.id, id),
    });

    if (!plugin) {
      return c.json({ error: 'Plugin not found' }, 404);
    }

    await db.update(plugins)
      .set({ meta: config, updatedAt: new Date() })
      .where(eq(plugins.id, id));

    logger.info('plugin.config_updated', 'Plugin config updated', { pluginId: id, requestId });

    return c.json({ success: true });
  })

  // DELETE /api/v1/plugins/:id - Uninstall plugin
  .delete('/:id', requirePermission('plugins:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const plugin = await db.query.plugins.findFirst({
      where: eq(plugins.id, id),
    });

    if (!plugin) {
      return c.json({ error: 'Plugin not found' }, 404);
    }

    if (plugin.enabled) {
      return c.json({ error: 'Cannot uninstall active plugin. Deactivate first.' }, 400);
    }

    await db.delete(plugins).where(eq(plugins.id, id));

    try {
      const manifest = (plugin.manifest ?? {}) as Record<string, unknown>;
      const namespace = typeof manifest.i18nNamespace === 'string' && manifest.i18nNamespace.trim()
        ? manifest.i18nNamespace.trim()
        : namespaceForPlugin(plugin.slug);
      await cleanupNamespace(namespace, {});
    } catch (error) {
      logger.warn('plugin.i18n', 'Could not mark plugin translations as obsolete', {
        pluginId: id,
        error: (error as Error).message,
      });
    }

    logger.info('plugin.uninstalled', 'Plugin uninstalled', { pluginId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/plugins/:id/build - Build plugin admin bundle
  .post('/:id/build', requirePermission('plugins:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const plugin = await db.query.plugins.findFirst({
      where: eq(plugins.id, id),
    });

    if (!plugin) {
      return c.json({ error: 'Plugin not found' }, 404);
    }

    logger.info('plugin.build_started', 'Plugin build started', { pluginId: id, pluginSlug: plugin.slug, requestId });

    try {
      // Run build in background (non-blocking)
      const { buildPlugin } = await import('../../scripts/build-plugin');

      // Execute build asynchronously inside its own span so background work is traceable
      void withSpan(
        'plugin.build',
        { attributes: { 'okcms.plugin.slug': plugin.slug } },
        () => buildPlugin(plugin.slug)
      )
        .then(() => {
          logger.info('plugin.build_completed', 'Plugin build completed', { pluginId: id, pluginSlug: plugin.slug });
        })
        .catch((error) => {
          logger.error('plugin.build_failed', 'Plugin build failed', error as Error, { pluginId: id, pluginSlug: plugin.slug });
        });

      await db.update(plugins)
        .set({ meta: { ...(plugin.meta as Record<string, unknown>), lastBuiltAt: new Date().toISOString() }, updatedAt: new Date() })
        .where(eq(plugins.id, id));

      return c.json({ success: true, message: 'Build iniciado em background. Verifique os logs para acompanhar o progresso.' });
    } catch (error) {
      logger.error('plugin.build_failed', 'Plugin build failed', error as Error, { pluginId: id, pluginSlug: plugin.slug });
      return c.json({ error: 'Build failed' }, 500);
    }
  });
