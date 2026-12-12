import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import semver from 'semver';
import { db } from '../db';
import { version as cmsVersion } from '../../../package.json' with { type: 'json' };
import { plugins, pluginDependencies, pluginSlots } from '../db/schema';
import { eq, desc, count, and, inArray } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';

import type { PluginManifest } from '../../plugin-sdk';
import { downloadNpmPackage, downloadGitHubRepo } from './plugins';

const pluginQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(20),
  status: z.enum(['INSTALLED', 'ACTIVE', 'INACTIVE']).optional(),
});

const pluginInstallSchema = z.object({
  source: z.string(), // npm package name, github url, or local path
  version: z.string().optional(),
});

const pluginConfigSchema = z.object({
  config: z.record(z.string(), z.unknown()),
});

export const pluginSystemRoutes = new Hono()

  // GET /api/v1/plugins - List plugins
  .get('/', requirePermission('plugins:read'), zValidator('query', pluginQuerySchema), async (c) => {
    const { page, limit, status } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];
    if (status) {
      conditions.push(eq(plugins.status, status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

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
      .where(whereClause)
      .orderBy(desc(plugins.createdAt))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(plugins).where(whereClause),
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
      let pluginPath: string;
      let manifest: PluginManifest = {} as PluginManifest;
      let tempDir: string | null = null;

      if (source.startsWith('./') || source.startsWith('/')) {
        // Local path
        pluginPath = resolve(source);
        const manifestPath = join(pluginPath, 'plugin.json');
        const manifestContent = await fs.readFile(manifestPath, 'utf-8');
        manifest = JSON.parse(manifestContent);
      } else if (source.startsWith('github:')) {
        // github:owner/repo[#branch]
        const ghSource = source.replace('github:', '');
        const [repo, branch = 'main'] = ghSource.split('#');
        tempDir = await downloadGitHubRepo(repo, branch);
        pluginPath = tempDir;
        const manifestContent = await fs.readFile(join(pluginPath, 'plugin.json'), 'utf-8');
        manifest = JSON.parse(manifestContent);
      } else {
        // npm package: package-name[@version]
        tempDir = await downloadNpmPackage(source, version);
        pluginPath = tempDir;
        const manifestContent = await fs.readFile(join(pluginPath, 'plugin.json'), 'utf-8');
        manifest = JSON.parse(manifestContent);
      }

      // Check compatibility
      const compat = manifest.compatibility as Record<string, unknown> | undefined;
      if (compat?.cms) {
        const range = String(compat.cms);
        if (!semver.satisfies(cmsVersion, range)) {
          return c.json({
            error: `Plugin requires CMS version "${range}", but running "${cmsVersion}"`,
          }, 400);
        }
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

      // Register slots
      if (manifest.admin) {
        await db.delete(pluginSlots).where(eq(pluginSlots.pluginId, pluginId));
        const slotEntries = [];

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

    logger.info('plugin.deactivated', 'Plugin deactivated', { pluginId: id, requestId });

    return c.json({ success: true });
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
  .put('/:id/config', requirePermission('plugins:write'), zValidator('json', pluginConfigSchema), async (c) => {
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
      
      // Execute build asynchronously
      buildPlugin(plugin.slug)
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
      logger.error('plugin.build_failed', 'Plugin build failed', error as Error, { pluginId: id, requestId });
      return c.json({ error: 'Build failed' }, 500);
    }
  });