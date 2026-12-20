import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  DateTimeSettings,
  DEFAULT_DATETIME_SETTINGS,
  formatDatePattern,
  formatDate,
  formatTime,
  formatDateTime,
  zonedWallTimeToUtc,
  utcToZonedWallTime,
} from './datetime';

const fixedInstant = '2026-06-15T12:00:00.000Z';

describe('datetime engine', () => {
  const originalTZ = process.env.TZ;

  beforeEach(() => {
    delete process.env.TZ;
  });

  afterEach(() => {
    if (originalTZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTZ;
    }
  });

  describe('formatDateTime', () => {
    it('renders presets for a fixed instant in UTC', () => {
      const settings: DateTimeSettings = {
        timezone: 'UTC',
        dateFormat: 'YYYY-MM-DD',
        timeFormat: 'HH:mm',
      };
      expect(formatDateTime(fixedInstant, settings)).toBe('2026-06-15 12:00');
    });

    it('renders presets for a fixed instant in America/Sao_Paulo', () => {
      const settings: DateTimeSettings = {
        timezone: 'America/Sao_Paulo',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'hh:mm a',
      };
      expect(formatDateTime(fixedInstant, settings)).toBe('15/06/2026 09:00 AM');
    });

    it('renders in the configured timezone, not the runtime timezone', () => {
      // Force a different runtime TZ; output must not change because we pass timeZone explicitly.
      process.env.TZ = 'Asia/Tokyo';
      const settings: DateTimeSettings = {
        timezone: 'America/Sao_Paulo',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'hh:mm a',
      };
      expect(formatDateTime(fixedInstant, settings)).toBe('15/06/2026 09:00 AM');
    });

    it('the same instant renders different wall times per configured timezone', () => {
      const instant = '2026-01-01T02:00:00.000Z';
      const utc = formatDateTime(instant, {
        timezone: 'UTC',
        dateFormat: 'YYYY-MM-DD',
        timeFormat: 'HH:mm',
      });
      expect(utc).toBe('2026-01-01 02:00');

      const kiribati = formatDateTime(instant, {
        timezone: 'Pacific/Kiritimati',
        dateFormat: 'YYYY-MM-DD',
        timeFormat: 'HH:mm',
      });
      expect(kiribati).toBe('2026-01-01 16:00');

      const midway = formatDateTime(instant, {
        timezone: 'Pacific/Midway',
        dateFormat: 'YYYY-MM-DD',
        timeFormat: 'HH:mm',
      });
      expect(midway).toBe('2025-12-31 15:00');
    });

    it('falls back to default dateFormat on unsupported tokens and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const settings: DateTimeSettings = {
        timezone: 'UTC',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'HH:mm',
      };
      const result = formatDatePattern(
        fixedInstant,
        'DD.MM.YYYY o clock',
        settings.timezone
      );
      expect(result).toBe(formatDatePattern(fixedInstant, settings.dateFormat, settings.timezone));
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    it('rejects an invalid timezone by falling back to UTC', () => {
      const settings: DateTimeSettings = {
        timezone: 'Mars/Olympus',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'HH:mm',
      };
      const invalid = formatDateTime(fixedInstant, settings);
      const valid = formatDateTime(fixedInstant, { ...settings, timezone: 'UTC' });
      expect(invalid).toBe(valid);
    });
  });

  describe('formatDate / formatTime', () => {
    it('formatDate returns date only', () => {
      expect(formatDate(fixedInstant, { timezone: 'UTC', dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm' })).toBe(
        '2026-06-15'
      );
    });

    it('formatTime returns time only', () => {
      expect(formatTime(fixedInstant, { timezone: 'UTC', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm' })).toBe(
        '12:00'
      );
    });

    it('uses DEFAULT_DATETIME_SETTINGS when no settings passed', () => {
      expect(formatDateTime(fixedInstant)).toBe(
        formatDateTime(fixedInstant, DEFAULT_DATETIME_SETTINGS)
      );
    });
  });

  describe('zonedWallTimeToUtc / utcToZonedWallTime round-trip', () => {
    it('round-trips wall time through UTC for each preset timezone', () => {
      const zones = ['UTC', 'America/Sao_Paulo', 'America/New_York', 'Europe/London', 'Asia/Kathmandu'];
      const wallTimes = ['2026-06-15T09:30', '2026-12-31T23:59', '2026-01-01T00:00'];
      for (const tz of zones) {
        for (const w of wallTimes) {
          expect(utcToZonedWallTime(zonedWallTimeToUtc(w, tz), tz)).toBe(w);
        }
      }
    });

    it('resolves a spring-forward gap deterministically', () => {
      // 2026-03-08 02:30 ET does not exist; pre-transition offset -05:00 -> 07:30Z
      const result = zonedWallTimeToUtc('2026-03-08T02:30', 'America/New_York');
      expect(result.toISOString()).toBe('2026-03-08T07:30:00.000Z');
    });

    it('resolves a fall-back ambiguity to the first occurrence', () => {
      // 2026-11-01 01:30 ET occurs twice; pre-transition offset -04:00 (first occurrence) -> 05:30Z
      const result = zonedWallTimeToUtc('2026-11-01T01:30', 'America/New_York');
      expect(result.toISOString()).toBe('2026-11-01T05:30:00.000Z');
    });

    it('rejects malformed input', () => {
      expect(() => zonedWallTimeToUtc('not-a-date', 'UTC')).toThrow();
    });
  });
});
