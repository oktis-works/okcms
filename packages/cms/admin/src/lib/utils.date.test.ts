import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  configureDateTime,
  DEFAULT_DATETIME_SETTINGS,
  getDateTimeSettings,
} from '@/lib/datetime';
import { formatDate, formatDateTime } from '@/lib/utils';

describe('admin utils date formatting', () => {
  beforeEach(() => {
    configureDateTime(DEFAULT_DATETIME_SETTINGS);
  });

  afterEach(() => {
    configureDateTime(DEFAULT_DATETIME_SETTINGS);
  });

  it('formats dates with the configured timezone and pattern', () => {
    configureDateTime({
      timezone: 'America/Sao_Paulo',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: 'HH:mm',
    });
    expect(formatDateTime('2026-06-15T12:00:00Z')).toBe('15/06/2026 09:00');
    expect(getDateTimeSettings().timezone).toBe('America/Sao_Paulo');
  });

  it('formatDate uses configured dateFormat', () => {
    configureDateTime({ timezone: 'UTC', dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm' });
    expect(formatDate('2026-06-15T12:00:00Z')).toBe('2026-06-15');
  });
});
