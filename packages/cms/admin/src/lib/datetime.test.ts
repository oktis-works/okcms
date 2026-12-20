import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  DateTimeSettings,
  DEFAULT_DATETIME_SETTINGS,
  configureDateTime,
  getDateTimeSettings,
  formatDate,
  formatTime,
  formatDateTime,
  formatDatePattern,
  zonedWallTimeToUtc,
  utcToZonedWallTime,
} from './datetime';

const fixedInstant = '2026-06-15T12:00:00.000Z';

describe('admin datetime engine', () => {
  beforeEach(() => {
    configureDateTime(DEFAULT_DATETIME_SETTINGS);
  });

  afterEach(() => {
    configureDateTime(DEFAULT_DATETIME_SETTINGS);
  });

  describe('engine rendering', () => {
    it('renders presets for a fixed instant in UTC', () => {
      expect(
        formatDateTime(fixedInstant, {
          timezone: 'UTC',
          dateFormat: 'YYYY-MM-DD',
          timeFormat: 'HH:mm',
        })
      ).toBe('2026-06-15 12:00');
    });

    it('renders presets for a fixed instant in America/Sao_Paulo', () => {
      expect(
        formatDateTime(fixedInstant, {
          timezone: 'America/Sao_Paulo',
          dateFormat: 'DD/MM/YYYY',
          timeFormat: 'hh:mm a',
        })
      ).toBe('15/06/2026 09:00 AM');
    });

    it('falls back to default pattern on unsupported tokens and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const result = formatDatePattern(fixedInstant, 'DD.MM.YYYY o clock', 'UTC');
      expect(result).toBe(formatDatePattern(fixedInstant, 'DD/MM/YYYY', 'UTC'));
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    it('rejects an invalid timezone by falling back to UTC', () => {
      const invalid = formatDateTime(fixedInstant, {
        timezone: 'Mars/Olympus',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'HH:mm',
      });
      const valid = formatDateTime(fixedInstant, {
        timezone: 'UTC',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'HH:mm',
      });
      expect(invalid).toBe(valid);
    });

    it('round-trips wall time through UTC for each preset timezone', () => {
      const zones = ['UTC', 'America/Sao_Paulo', 'America/New_York', 'Europe/London', 'Asia/Kathmandu'];
      const wallTimes = ['2026-06-15T09:30', '2026-12-31T23:59', '2026-01-01T00:00'];
      for (const tz of zones) {
        for (const w of wallTimes) {
          expect(utcToZonedWallTime(zonedWallTimeToUtc(w, tz), tz)).toBe(w);
        }
      }
    });
  });

  describe('configureDateTime / getDateTimeSettings', () => {
    it('configureDateTime updates subsequent renders', () => {
      const before = formatDateTime(fixedInstant, getDateTimeSettings());
      configureDateTime({ timezone: 'America/New_York', dateFormat: 'MM/DD/YYYY' });
      const after = formatDateTime(fixedInstant, getDateTimeSettings());
      expect(after).not.toBe(before);
      expect(getDateTimeSettings().timezone).toBe('America/New_York');
      expect(getDateTimeSettings().dateFormat).toBe('MM/DD/YYYY');
    });

    it('configureDateTime ignores invalid values and keeps previous config', () => {
      configureDateTime({ timezone: 'America/New_York' });
      configureDateTime({ timezone: 'Nope/Nope', dateFormat: 42 as unknown as string });
      expect(getDateTimeSettings().timezone).toBe('America/New_York');
      expect(getDateTimeSettings().dateFormat).toBe('DD/MM/YYYY');
    });

    it('getDateTimeSettings returns a copy, not the internal reference', () => {
      const s1 = getDateTimeSettings();
      const s2 = getDateTimeSettings();
      expect(s1).not.toBe(s2);
      s1.timezone = 'America/Tokyo';
      expect(getDateTimeSettings().timezone).toBe('UTC');
    });
  });

  describe('formatDate / formatTime / formatDateTime with defaults', () => {
    it('uses DEFAULT_DATETIME_SETTINGS when no settings passed', () => {
      expect(formatDateTime(fixedInstant)).toBe(
        formatDateTime(fixedInstant, DEFAULT_DATETIME_SETTINGS)
      );
    });
  });
});
