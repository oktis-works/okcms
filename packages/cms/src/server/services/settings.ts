import { db } from '../db';
import { options } from '../db/schema';
import { storageService } from './storage';
import { logger } from '../utils/logger';

export interface SettingsMap {
  [key: string]: unknown;
}

/** Read every option into a flat key -> value map. */
export async function getAllSettings(): Promise<SettingsMap> {
  const rows = await db.select({ key: options.optionKey, value: options.optionValue }).from(options);
  const map: SettingsMap = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

export async function getSetting<T = unknown>(key: string, fallback: T): Promise<T> {
  const row = await db.query.options.findFirst({ where: (o, { eq }) => eq(o.optionKey, key) });
  return (row?.optionValue as T) ?? fallback;
}

/**
 * Configure runtime services (storage drivers, etc.) from persisted settings.
 * Safe to call on boot and after a settings update.
 */
export async function applyRuntimeSettings(): Promise<void> {
  try {
    const settings = await getAllSettings();
    const storage = settings['media.storage'] as
      | { driver?: string; drivers?: Record<string, Record<string, unknown>>; fallback?: string[] }
      | undefined;

    if (storage) {
      storageService.configureFromSettings(storage);
    }
  } catch (error) {
    logger.warn('settings.runtime', 'Failed to apply runtime settings', {
      error: (error as Error).message,
    });
  }
}
