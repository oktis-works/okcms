import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { options, media } from '../db/schema';
import { eq, count, sum } from 'drizzle-orm';
import { storageService } from '../services/storage';
import { requirePermission } from '../middleware/auth';
import { logger } from '../utils/logger';

const storageConfigSchema = z.object({
  driver: z.string().default('local'),
  fallback: z.array(z.string()).default(['local']),
  drivers: z.record(z.string(), z.record(z.string(), z.unknown())).default({}),
});

export const storageRoutes = new Hono()

  // GET /api/v1/media/storage/drivers
  .get('/storage/drivers', requirePermission('media:read'), async (c) => {
    const drivers = storageService.listDrivers();
    const results = await Promise.all(
      drivers.map(async (driver) => ({
        driver,
        ...(await storageService.testDriver(driver)),
      }))
    );

    return c.json({
      data: results,
      default: storageService.getDefaultDriver(),
      fallback: storageService.getFallbackOrder(),
    });
  })

  // GET /api/v1/media/storage/config
  .get('/storage/config', requirePermission('settings:read'), async (c) => {
    const option = await db.query.options.findFirst({
      where: eq(options.optionKey, 'media.storage'),
    });

    return c.json({
      data: option?.optionValue ?? {
        driver: storageService.getDefaultDriver(),
        fallback: storageService.getFallbackOrder(),
        drivers: {},
      },
    });
  })

  // PUT /api/v1/media/storage/config
  .put('/storage/config', requirePermission('settings:write'), zValidator('json', storageConfigSchema), async (c) => {
    const data = c.req.valid('json');

    if (!data.drivers[data.driver] && data.driver !== 'local') {
      return c.json({ error: `No configuration provided for driver "${data.driver}"` }, 400);
    }

    storageService.configureFromSettings(data);

    const existing = await db.query.options.findFirst({
      where: eq(options.optionKey, 'media.storage'),
    });

    if (existing) {
      await db
        .update(options)
        .set({ optionValue: data, updatedAt: new Date() })
        .where(eq(options.id, existing.id));
    } else {
      await db.insert(options).values({
        optionKey: 'media.storage',
        optionValue: data,
        group: 'media',
        type: 'json',
        visibility: 'secret',
      });
    }

    logger.info('storage.config', 'Storage configuration updated', { driver: data.driver });

    return c.json({ success: true, default: storageService.getDefaultDriver() });
  })

  // POST /api/v1/media/storage/test
  .post('/storage/test', requirePermission('settings:write'), zValidator('json', z.object({ driver: z.string() })), async (c) => {
    const { driver } = c.req.valid('json');
    const result = await storageService.testDriver(driver);
    return c.json(result, result.success ? 200 : 400);
  })

  // GET /api/v1/media/storage/stats
  .get('/storage/stats', requirePermission('media:read'), async (c) => {
    const [totals] = await db
      .select({ files: count(), bytes: sum(media.sizeBytes) })
      .from(media);

    return c.json({
      data: {
        driver: storageService.getDefaultDriver(),
        drivers: storageService.listDrivers(),
        files: totals?.files ?? 0,
        bytes: Number(totals?.bytes ?? 0),
      },
    });
  });
