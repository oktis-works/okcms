import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { themes, themeConfigHistory, previewTokens, options } from '../db/schema';
import { eq, desc, count } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { fireWebhookEvent } from '../utils/webhook-events';
import { requirePermission } from '../middleware/auth';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { randomUUID } from 'crypto';
import {
  importNamespaceFromDirectory,
  namespaceForTheme,
  cleanupNamespace,
} from './i18n-service';

const themeQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(20),
});

const themeConfigSchema = z.object({
  config: z.object({
    colors: z.object({
      primary: z.string().optional(),
      secondary: z.string().optional(),
      accent: z.string().optional(),
      background: z.string().optional(),
      text: z.string().optional(),
    }).optional(),
    typography: z.object({
      fontFamily: z.string().optional(),
      fontSize: z.string().optional(),
      lineHeight: z.string().optional(),
    }).optional(),
    spacing: z.object({
      unit: z.string().optional(),
    }).optional(),
    layout: z.object({
      containerWidth: z.string().optional(),
      sidebarWidth: z.string().optional(),
    }).optional(),
    custom: z.record(z.string(), z.unknown()).optional(),
  }).optional(),
  // Allow any additional properties for flexibility
}).passthrough();

export const themesRoutes = new Hono()

  // GET /api/v1/themes - List themes
  .get('/', requirePermission('themes:read'), zValidator('query', themeQuerySchema), async (c) => {
    const { page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const [items, totalResult] = await Promise.all([
      db.select().from(themes).orderBy(desc(themes.activatedAt), desc(themes.createdAt)).limit(limit).offset(offset),
      db.select({ count: count() }).from(themes),
    ]);

    const total = totalResult[0]?.count || 0;

    return c.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // POST /api/v1/themes/sync - Sync themes from filesystem
  .post('/sync', requirePermission('themes:write'), async (c) => {
    const requestId = c.get('requestId');
    const themesDir = join(process.cwd(), 'themes');

    try {
      const entries = await fs.readdir(themesDir, { withFileTypes: true });
      const themeDirs = entries.filter(e => e.isDirectory()).map(e => e.name);

      for (const dirName of themeDirs) {
        const themePath = join(themesDir, dirName);
        const manifestPath = join(themePath, 'theme.json');

        let manifest: { render?: { engine?: string }; name?: string } = {};
        try {
          const manifestContent = await fs.readFile(manifestPath, 'utf-8');
          manifest = JSON.parse(manifestContent);
        } catch {
          // No manifest, skip
          continue;
        }

        const existing = await db.query.themes.findFirst({
          where: eq(themes.slug, dirName),
        });

        if (existing) {
          await db.update(themes)
            .set({ manifest, updatedAt: new Date() })
            .where(eq(themes.id, existing.id));
        } else {
          await db.insert(themes).values({
            name: manifest.name as string || dirName,
            slug: dirName,
            status: 'INSTALLED',
            engine: (manifest.render?.engine as string) || 'react',
            manifest,
            config: {},
          });
        }
      }

      logger.info('themes.synced', 'Themes synced from filesystem', { count: themeDirs.length, requestId });

      return c.json({ success: true, synced: themeDirs.length });
    } catch (error) {
      logger.error('themes.sync', 'Theme sync failed', error as Error, { requestId });
      return c.json({ error: 'Sync failed' }, 500);
    }
  })

  // DELETE /api/v1/themes/:id - Delete theme
  .delete('/:id', requirePermission('themes:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    await db.delete(themes).where(eq(themes.id, id));

    logger.info('theme.deleted', 'Theme deleted', { themeId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/themes/:id - Get theme
  .get('/:id', requirePermission('themes:read'), async (c) => {
    const id = c.req.param('id');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    return c.json({ data: theme });
  })

  // POST /api/v1/themes/:id/activate - Activate theme
  .post('/:id/activate', requirePermission('themes:write'), async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    // Import translations before mutating state so a broken catalog does not
    // leave the theme active with a half-imported namespace.
    try {
      const manifest = (theme.manifest ?? {}) as Record<string, unknown>;
      const namespace = typeof manifest.i18nNamespace === 'string' && manifest.i18nNamespace.trim()
        ? manifest.i18nNamespace.trim()
        : namespaceForTheme(theme.slug);
      await importNamespaceFromDirectory(namespace, resolve(process.cwd(), 'themes', theme.slug));
    } catch (error) {
      logger.error('theme.i18n', 'Could not import theme translations', error as Error, {
        themeId: id,
      });
      return c.json({ error: 'Theme translations import failed', details: (error as Error).message }, 500);
    }

    // Deactivate current active theme
    await db.update(themes)
      .set({ status: 'INSTALLED' })
      .where(eq(themes.status, 'ACTIVE'));

    // Activate new theme
    await db.update(themes)
      .set({ status: 'ACTIVE', activatedAt: new Date(), updatedAt: new Date() })
      .where(eq(themes.id, id));

    // Keep the active_theme option aligned with the themes table.
    await db.insert(options).values({
      optionKey: 'active_theme',
      optionValue: theme.slug,
      group: 'theme',
      type: 'string',
      visibility: 'admin',
    }).onConflictDoUpdate({
      target: options.optionKey,
      set: { optionValue: theme.slug, updatedAt: new Date() },
    });

    await fireWebhookEvent('theme.activated', { themeId: id });
    logger.info('theme.activated', 'Theme activated', { themeId: id, userId: user.id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/themes/:id/deactivate - Deactivate theme
  .post('/:id/deactivate', requirePermission('themes:write'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    await db.update(themes)
      .set({ status: 'INSTALLED', activatedAt: null, updatedAt: new Date() })
      .where(eq(themes.id, id));

    try {
      const manifest = (theme.manifest ?? {}) as Record<string, unknown>;
      const namespace = typeof manifest.i18nNamespace === 'string' && manifest.i18nNamespace.trim()
        ? manifest.i18nNamespace.trim()
        : namespaceForTheme(theme.slug);
      await cleanupNamespace(namespace, {});
    } catch (error) {
      logger.warn('theme.i18n', 'Could not mark theme translations as obsolete', {
        themeId: id,
        error: (error as Error).message,
      });
    }

    logger.info('theme.deactivated', 'Theme deactivated', { themeId: id, requestId });

    return c.json({ success: true });
  })

  // PATCH /api/v1/themes/:id/config - Update theme config
  .patch('/:id/config', requirePermission('themes:write'), zValidator('json', themeConfigSchema), async (c) => {
    const id = c.req.param('id');
    const { config } = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    // Record history
    await db.insert(themeConfigHistory).values({
      themeId: theme.id,
      configSnapshot: theme.config,
      changeSummary: 'Theme configuration updated',
      changedBy: user.id,
    });

    await db.update(themes)
      .set({ config, updatedAt: new Date() })
      .where(eq(themes.id, id));

    logger.info('theme.config_updated', 'Theme config updated', { themeId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/themes/:id/preview-token - Generate preview token
  .post('/:id/preview-token', requirePermission('themes:read'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');
    const user = c.get('user');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const contentId = body.contentId as string | undefined;
    const expiresInMinutes = body.expiresInMinutes as number | undefined;
    const isMultiUse = body.isMultiUse as boolean | undefined;

    const token = randomUUID();
    const expiresAt = new Date(Date.now() + (expiresInMinutes || 30) * 60 * 1000);

    await db.insert(previewTokens).values({
      token,
      themeId: id,
      contentId: contentId || null,
      userId: user.id,
      type: 'preview',
      expiresAt,
      isMultiUse: isMultiUse || false,
    });

    logger.info('theme.preview_token', 'Preview token generated', { themeId: id, token, expiresAt, requestId });

    return c.json({ 
      token, 
      url: `/preview/${token}`,
      expiresAt: expiresAt.toISOString(),
      isMultiUse: isMultiUse || false,
    });
  })

  // GET /api/v1/themes/:id/config/export - Export theme config
  .get('/:id/config/export', requirePermission('themes:read'), async (c) => {
    const id = c.req.param('id');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    return c.json({ config: theme.config });
  })

  // POST /api/v1/themes/:id/config/import - Import theme config
  .post('/:id/config/import', requirePermission('themes:write'), zValidator('json', themeConfigSchema), async (c) => {
    const id = c.req.param('id');
    const { config } = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const theme = await db.query.themes.findFirst({
      where: eq(themes.id, id),
    });

    if (!theme) {
      return c.json({ error: 'Theme not found' }, 404);
    }

    await db.insert(themeConfigHistory).values({
      themeId: theme.id,
      configSnapshot: theme.config,
      changeSummary: 'Theme configuration imported',
      changedBy: user.id,
    });

    await db.update(themes)
      .set({ config, updatedAt: new Date() })
      .where(eq(themes.id, id));

    logger.info('theme.config_imported', 'Theme config imported', { themeId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/themes/:id/config/history - Get theme config history
  .get('/:id/config/history', requirePermission('themes:read'), async (c) => {
    const id = c.req.param('id');

    const history = await db.query.themeConfigHistory.findMany({
      where: eq(themeConfigHistory.themeId, id),
      with: {
        changedBy: {
          columns: { id: true, name: true, email: true },
        },
      },
      orderBy: desc(themeConfigHistory.createdAt),
      limit: 50,
    });

    return c.json({ data: history });
  });