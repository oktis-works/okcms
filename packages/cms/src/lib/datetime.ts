/**
 * Zero-dependency datetime engine.
 *
 * All timestamps are stored and exchanged as UTC. Conversion to/from the
 * configured IANA timezone happens only at the presentation/input edge.
 * This module never reads locale/translation state — timezone and date
 * format are completely isolated from i18n.
 */

export interface DateTimeSettings {
  timezone: string;
  dateFormat: string;
  timeFormat: string;
}

export const DEFAULT_DATETIME_SETTINGS: DateTimeSettings = {
  timezone: 'UTC',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: 'HH:mm',
};

// Closed token set supported by the date/time format presets.
const TOKENS = /(YYYY|MM|DD|HH|hh|mm|a)/g;
const VALID_TOKENS = new Set(['YYYY', 'MM', 'DD', 'HH', 'hh', 'mm', 'a']);

function isValidTimezone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

function resolveTimezone(timeZone: string): string {
  return isValidTimezone(timeZone) ? timeZone : 'UTC';
}

/**
 * Format a date into parts using the configured timezone, then substitute
 * parts into the pattern token-by-token. Never calls Intl without timeZone
 * so the viewer's device timezone never leaks into rendering.
 */
export function formatDatePattern(date: Date | string, pattern: string, timeZone: string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const tz = resolveTimezone(timeZone);

  // Validate that the pattern only uses supported token letters.
  // Every contiguous letter sequence must be exactly a valid token;
  // anything else (e.g. stray 'o', 'clock') is an unknown token.
  const words = pattern.match(/[A-Za-z]+/g) || [];
  const hasUnsupportedLetter = words.some((word) => !VALID_TOKENS.has(word));
  if (hasUnsupportedLetter) {
    console.warn(
      `[datetime] Unsupported tokens in pattern "${pattern}", falling back to default date format`
    );
    return formatDatePattern(d, DEFAULT_DATETIME_SETTINGS.dateFormat, tz);
  }

  const parts = new Intl.DateTimeFormat('en', {
    timeZone: tz,
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);

  const partMap: Record<string, string> = {};
  for (const part of parts) {
    if (part.type) partMap[part.type] = part.value;
  }

  return pattern.replace(TOKENS, (token) => {
    switch (token) {
      case 'YYYY':
        return partMap.year ? `20${partMap.year}` : partMap.year;
      case 'MM':
        return partMap.month;
      case 'DD':
        return partMap.day;
      case 'HH':
        return partMap.hour;
      case 'hh': {
        const hour = parseInt(partMap.hour, 10);
        return String(hour === 0 ? 12 : hour > 12 ? hour - 12 : hour).padStart(2, '0');
      }
      case 'mm':
        return partMap.minute;
      case 'a': {
        const hour = parseInt(partMap.hour, 10);
        return hour >= 12 ? 'PM' : 'AM';
      }
      default:
        return token;
    }
  });
}

/** Format using dateFormat only. */
export function formatDate(date: Date | string, settings?: DateTimeSettings): string {
  const s = settings ?? DEFAULT_DATETIME_SETTINGS;
  return formatDatePattern(date, s.dateFormat, s.timezone);
}

/** Format using timeFormat only. */
export function formatTime(date: Date | string, settings?: DateTimeSettings): string {
  const s = settings ?? DEFAULT_DATETIME_SETTINGS;
  return formatDatePattern(date, s.timeFormat, s.timezone);
}

/** Format using dateFormat + ' ' + timeFormat. */
export function formatDateTime(date: Date | string, settings?: DateTimeSettings): string {
  const s = settings ?? DEFAULT_DATETIME_SETTINGS;
  return `${formatDatePattern(date, s.dateFormat, s.timezone)} ${formatDatePattern(
    date,
    s.timeFormat,
    s.timezone
  )}`;
}

/**
 * Parse a naive wall time 'YYYY-MM-DDTHH:mm' in the given timezone to a UTC instant.
 * Single pass; pinned DST conventions:
 * - gap (spring forward): interpret with pre-transition offset, landing after the gap
 * - ambiguity (fall back): pre-transition offset, first occurrence
 */
export function zonedWallTimeToUtc(wallTime: string, timeZone: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(wallTime);
  if (!m) {
    throw new Error(`Invalid datetime input: ${wallTime}`);
  }
  const [, y, mo, d, h, mi] = m;
  const tz = resolveTimezone(timeZone);

  const guess = Date.UTC(parseInt(y, 10), parseInt(mo, 10) - 1, parseInt(d, 10), parseInt(h, 10), parseInt(mi, 10));

  // offset(instant) = Date.UTC(parts of instant in tz) - instant
  const offset = (instant: number): number => {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date(instant));
    const partMap: Record<string, string> = {};
    for (const part of parts) {
      if (part.type) partMap[part.type] = part.value;
    }
    const local = Date.UTC(
      parseInt(partMap.year, 10),
      parseInt(partMap.month, 10) - 1,
      parseInt(partMap.day, 10),
      parseInt(partMap.hour, 10),
      parseInt(partMap.minute, 10),
      parseInt(partMap.second, 10)
    );
    return local - instant;
  };

  return new Date(guess - offset(guess));
}

/** Convert a UTC instant to a 'YYYY-MM-DDTHH:mm' wall time in the given timezone. */
export function utcToZonedWallTime(date: Date | string, timeZone: string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const tz = resolveTimezone(timeZone);
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const partMap: Record<string, string> = {};
  for (const part of parts) {
    if (part.type) partMap[part.type] = part.value;
  }
  return `${partMap.year}-${partMap.month}-${partMap.day}T${partMap.hour}:${partMap.minute}`;
}
