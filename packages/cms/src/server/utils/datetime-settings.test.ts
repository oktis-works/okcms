import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// --- Inline factories with zero external references ---
vi.mock('../db', () => {
  const select = vi.fn();
  const from = vi.fn();
  const where = vi.fn();
  select.mockReturnValue({ from });
  from.mockReturnValue({ where });
  return {
    db: { select },
  };
});

vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    inArray: vi.fn(() => ({ __inArray: true })),
  };
});

vi.mock('../../lib/datetime', () => ({
  DEFAULT_DATETIME_SETTINGS: {
    timezone: 'UTC',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: 'HH:mm',
  },
  zonedWallTimeToUtc: vi.fn((wallTime: string) => new Date(wallTime + 'Z')),
}));

import { getDateTimeSettings, parseDateTimeInput } from './datetime-settings';
import { db } from '../db';
import { options } from '../db/schema';
import { inArray } from 'drizzle-orm';
import { zonedWallTimeToUtc } from '../../lib/datetime';

const mockedSelect = vi.mocked(db.select);
const mockedZoned = vi.mocked(zonedWallTimeToUtc);

beforeEach(() => {
  vi.resetAllMocks();
  mockedSelect.mockReturnValue({
    from: () => ({
      where: () => mockedWhereResult(),
    }),
  });
});

let whereResult: unknown[] = [];
function mockedWhereResult() {
  return Promise.resolve(whereResult);
}

function setWhereResult(rows: unknown[]) {
  whereResult = rows;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getDateTimeSettings', () => {
  it('reads the trio from the options table', async () => {
    setWhereResult([
      { optionKey: 'timezone', optionValue: 'America/Sao_Paulo' },
      { optionKey: 'date_format', optionValue: 'MM/DD/YYYY' },
      { optionKey: 'time_format', optionValue: 'hh:mm a' },
    ]);

    const settings = await getDateTimeSettings();
    expect(settings.timezone).toBe('America/Sao_Paulo');
    expect(settings.dateFormat).toBe('MM/DD/YYYY');
    expect(settings.timeFormat).toBe('hh:mm a');
    expect(mockedSelect).toHaveBeenCalled();
    expect(inArray).toHaveBeenCalledWith(options.optionKey, [
      'timezone',
      'date_format',
      'time_format',
    ]);
  });

  it('falls back to defaults when rows are absent', async () => {
    setWhereResult([]);
    const settings = await getDateTimeSettings();
    expect(settings).toEqual({
      timezone: 'UTC',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: 'HH:mm',
    });
  });

  it('falls back to defaults for invalid values, per-field', async () => {
    setWhereResult([
      { optionKey: 'timezone', optionValue: 'Mars/Olympus' },
      { optionKey: 'date_format', optionValue: 123 },
      { optionKey: 'time_format', optionValue: null },
    ]);

    const settings = await getDateTimeSettings();
    expect(settings.timezone).toBe('UTC'); // invalid tz → default
    expect(settings.dateFormat).toBe('DD/MM/YYYY'); // non-string → default
    expect(settings.timeFormat).toBe('HH:mm'); // non-string → default
  });

  it('never throws when the db query fails', async () => {
    mockedSelect.mockImplementation(() => {
      throw new Error('DB down');
    });
    const settings = await getDateTimeSettings();
    expect(settings).toEqual({
      timezone: 'UTC',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: 'HH:mm',
    });
  });
});

describe('parseDateTimeInput', () => {
  it('passes explicit Z offset through unchanged', async () => {
    const result = await parseDateTimeInput('2026-06-15T09:30:00Z');
    expect(result.toISOString()).toBe('2026-06-15T09:30:00.000Z');
    expect(mockedZoned).not.toHaveBeenCalled();
  });

  it('passes explicit +offset through unchanged', async () => {
    const result = await parseDateTimeInput('2026-06-15T09:30:00+02:00');
    expect(result.toISOString()).toBe('2026-06-15T07:30:00.000Z');
  });

  it('interprets naive values in the configured timezone', async () => {
    mockedZoned.mockReturnValue(new Date('2026-06-15T12:30:00.000Z'));
    const result = await parseDateTimeInput('2026-06-15T09:30');
    expect(mockedZoned).toHaveBeenCalledWith('2026-06-15T09:30', 'UTC');
    expect(result.toISOString()).toBe('2026-06-15T12:30:00.000Z');
  });

  it('rejects garbage input', async () => {
    await expect(parseDateTimeInput('yesterday')).rejects.toThrow(
      'Invalid datetime input: yesterday'
    );
    await expect(parseDateTimeInput('')).rejects.toThrow('Invalid datetime input: ');
    await expect(parseDateTimeInput('not-a-date')).rejects.toThrow();
  });
});
