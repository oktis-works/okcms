import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { TranslationProvider } from '@/hooks/translation-context';
import {
  configureDateTime,
  DEFAULT_DATETIME_SETTINGS,
  utcToZonedWallTime,
} from '@/lib/datetime';
import { PublishScheduler } from './PublishScheduler';

// Mock useScheduling
const mockCreateSchedule = vi.fn();
const mockSchedules: any[] = [];
vi.mock('@/hooks/useScheduling', () => ({
  useScheduling: () => ({
    schedules: mockSchedules,
    createSchedule: mockCreateSchedule,
    isCreating: false,
    isCancelling: false,
    isRetrying: false,
  }),
}));

// Mock useTranslation with literal defaults (i18n item 2 runtime half)
vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string | number> | string) => {
      const translations: Record<string, string> = {
        'cms.scheduler.title': 'Schedule',
        'cms.scheduler.configure': 'Configure',
        'cms.scheduler.publishAt': 'Publish at',
        'cms.scheduler.publishAuto': 'Publish automatically',
        'cms.scheduler.unpublishAt': 'Unpublish at',
        'cms.scheduler.optionalReturnToDraft': 'Optional return to draft',
        'cms.scheduler.mode': 'Mode',
        'cms.scheduling.mode.single': 'Single',
        'cms.scheduling.mode.range': 'Range',
        'cms.scheduling.mode.recurring': 'Recurring',
        'cms.scheduling.mode.single.desc': 'Publish once',
        'cms.scheduling.mode.range.desc': 'Publish and unpublish',
        'cms.scheduling.mode.recurring.desc': 'Repeat on a schedule',
        'cms.scheduler.recurrenceSettings': 'Recurrence settings',
        'cms.scheduling.frequency': 'Frequency',
        'cms.scheduling.frequency.daily': 'Daily',
        'cms.scheduling.frequency.weekly': 'Weekly',
        'cms.scheduling.frequency.monthly': 'Monthly',
        'cms.scheduling.interval': 'Interval',
        'cms.scheduling.unit.days': 'days',
        'cms.scheduling.unit.weeks': 'weeks',
        'cms.scheduling.unit.months': 'months',
        'cms.scheduler.daysOfWeek': 'Days of week',
        'cms.scheduler.dayOfMonth': 'Day of month',
        'cms.scheduling.endDate': 'End date',
        'cms.scheduling.maxOccurrences': 'Max occurrences',
        'cms.scheduler.preview': 'Preview',
        'cms.scheduling.preview.daily': 'Daily',
        'cms.scheduling.preview.weeklySelect': 'Select days',
        'cms.scheduling.preview.configure': 'Configure recurrence',
        'cms.scheduler.upcomingRuns': 'Upcoming runs',
        'cms.scheduler.noneConfigured': 'None configured',
        'cms.scheduler.useConfigureTab': 'Use the Configure tab',
        'cms.scheduler.recurring': 'Recurring',
        'cms.common.cancel': 'Cancel',
        'cms.scheduling.addNew': 'Add',
        'cms.common.retry': 'Retry',
      };
      let translation = translations[key] || key;
      if (params && typeof params === 'object') {
        Object.entries(params).forEach(([k, v]) => {
          translation = translation.replace(new RegExp(`{${k}}`, 'g'), String(v));
        });
      }
      return typeof params === 'string' ? params : translation;
    },
  }),
}));

describe('PublishScheduler — wall↔UTC conversion', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockSchedules.length = 0;
    configureDateTime(DEFAULT_DATETIME_SETTINGS);
  });

  afterEach(() => {
    configureDateTime(DEFAULT_DATETIME_SETTINGS);
  });

  it('renders the min attribute as wall time in the configured timezone', () => {
    configureDateTime({ timezone: 'America/Sao_Paulo' });
    render(
      <TranslationProvider initialLocale="en">
        <PublishScheduler contentId="c1" currentStatus="DRAFT" />
      </TranslationProvider>
    );
    const min = screen.getByLabelText('Publish at').getAttribute('min');
    const expected = utcToZonedWallTime(new Date(), 'America/Sao_Paulo');
    expect(min).toBe(expected);
  });

  it('sends UTC ISO on createSchedule when timezone is America/Sao_Paulo', async () => {
    configureDateTime({ timezone: 'America/Sao_Paulo' });
    const { container } = render(
      <TranslationProvider initialLocale="en">
        <PublishScheduler contentId="c1" currentStatus="DRAFT" />
      </TranslationProvider>
    );

    // 2026-06-15T09:30 in America/Sao_Paulo (UTC-3) → 12:30Z
    const publishAtInput = screen.getByLabelText('Publish at') as HTMLInputElement;
    act(() => {
      fireEvent.change(publishAtInput, { target: { value: '2026-06-15T09:30' } });
    });
    act(() => {
      fireEvent.submit(container.querySelector('form')!);
    });

    await waitFor(() => {
      expect(mockCreateSchedule).toHaveBeenCalled();
    }, { timeout: 5000 });

    const call = mockCreateSchedule.mock.calls[mockCreateSchedule.mock.calls.length - 1];
    expect(call[0]).toMatchObject({
      publishAt: '2026-06-15T12:30:00.000Z',
    });
    expect(call[1]).toBe('c1');
  });

  it('sends UTC ISO on createSchedule when timezone is UTC (no conversion)', async () => {
    configureDateTime({ timezone: 'UTC' });
    const { container } = render(
      <TranslationProvider initialLocale="en">
        <PublishScheduler contentId="c1" currentStatus="DRAFT" />
      </TranslationProvider>
    );

    const publishAtInput = screen.getByLabelText('Publish at') as HTMLInputElement;
    act(() => {
      fireEvent.change(publishAtInput, { target: { value: '2026-06-15T09:30' } });
    });
    act(() => {
      fireEvent.submit(container.querySelector('form')!);
    });

    await waitFor(() => {
      expect(mockCreateSchedule).toHaveBeenCalled();
    }, { timeout: 5000 });

    const call = mockCreateSchedule.mock.calls[mockCreateSchedule.mock.calls.length - 1];
    expect(call[0]).toMatchObject({
      publishAt: '2026-06-15T09:30:00.000Z',
    });
    expect(call[1]).toBe('c1');
  });
});
