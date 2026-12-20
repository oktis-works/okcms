/**
 * Server-side datetime settings reader and input parser.
 *
 * Reads the timezone / date_format / time_format trio from the options table
 * (now visibility = 'public', served by GET /api/v1/settings/groups/public),
 * merges over DEFAULT_DATETIME_SETTINGS, and never throws.
 *
 * parseDateTimeInput converts incoming datetime strings to UTC instants:
 * - naive 'YYYY-MM-DDTHH:mm' → interpreted in the configured timezone
 * - 'Z' or ±hh:mm offset → taken as-is
 * - anything else → throws (handler turns it into a 400)
 *
 * Timezone/date format are completely isolated from locale/translation —
 * nothing here reads useTranslation, locale state or translation catalogs.
 */

import { db } from '../db';
import { options } from '../db/schema';
import { inArray } from 'drizzle-orm';
import {
  DateTimeSettings,
  DEFAULT_DATETIME_SETTINGS,
  zonedWallTimeToUtc,
} from '../../lib/datetime';

const DATE_TIME_KEYS = ['timezone', 'date_format', 'time_format'] as const;

const naiveDateTimeRe = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;
const offsetDateTimeRe = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

/** Reads the trio from the options table, merges over defaults. Never throws. */
export async function getDateTimeSettings(): Promise<DateTimeSettings> {
  const result: DateTimeSettings = { ...DEFAULT_DATETIME_SETTINGS };

  try {
    const rows = await db
      .select({ optionKey: options.optionKey, optionValue: options.optionValue })
      .from(options)
      .where(inArray(options.optionKey, DATE_TIME_KEYS));

    const values: Record<string, unknown> = {};
    for (const row of rows) {
      values[row.optionKey] = row.optionValue;
    }

    // timezone: must be a valid IANA name; otherwise keep the current/default.
    if (typeof values.timezone === 'string' && values.timezone.length > 0) {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: values.timezone });
        result.timezone = values.timezone;
      } catch {
        // Invalid timezone → keep default.
      }
    }

    // date_format / time_format: must be strings; otherwise keep defaults.
    if (typeof values.date_format === 'string' && values.date_format.length > 0) {
      result.dateFormat = values.date_format;
    }
    if (typeof values.time_format === 'string' && values.time_format.length > 0) {
      result.timeFormat = values.time_format;
    }
  } catch {
    // DB unavailable or query failed → return defaults. Never throws.
  }

  return result;
}

/**
 * Parses an incoming datetime string into a UTC instant.
 * - naive 'YYYY-MM-DDTHH:mm' → interpreted in the configured timezone
 * - 'Z' or ±hh:mm offset → taken as-is
 * - anything else → throws Error('Invalid datetime input: ...')
 */
export async function parseDateTimeInput(value: string): Promise<Date> {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Invalid datetime input: ${value}`);
  }

  // Explicit offset (Z or ±hh:mm): trust it as-is.
  if (offsetDateTimeRe.test(value)) {
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) {
      throw new Error(`Invalid datetime input: ${value}`);
    }
    return parsed;
  }

  // Naive wall time: interpret in the configured timezone.
  if (naiveDateTimeRe.test(value)) {
    const settings = await getDateTimeSettings();
    return zonedWallTimeToUtc(value, settings.timezone);
  }

  throw new Error(`Invalid datetime input: ${value}`);
}
