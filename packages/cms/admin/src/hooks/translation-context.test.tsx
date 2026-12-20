import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { TranslationProvider } from './translation-context';
import { useTranslation } from './useTranslation';

const mockTranslations: Record<string, string> = {
  'cms.settings.title': 'Site Title',
  'cms.common.save': 'Save',
};

let captured: { t: (key: string, params?: Record<string, string | number> | string) => string };

function Probe() {
  const api = useTranslation();
  captured = { t: api.t };
  return null;
}

beforeEach(() => {
  captured = { t: (key: string) => key };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({ data: mockTranslations, locale: 'en', updatedAt: null }),
    }))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('t() literal default fallback (i18n item 2 runtime half)', () => {
  it('returns the literal default when the key is missing', () => {
    render(
      <TranslationProvider initialLocale="en">
        <Probe />
      </TranslationProvider>
    );
    expect(captured.t('cms.settings.missingKey', 'Fallback text')).toBe('Fallback text');
  });

  it('translation wins over the literal default when the key exists', () => {
    render(
      <TranslationProvider initialLocale="en">
        <Probe />
      </TranslationProvider>
    );
    expect(captured.t('cms.settings.title', 'Fallback')).toBe('Site Title');
  });

  it('still accepts object params for interpolation', () => {
    render(
      <TranslationProvider initialLocale="en">
        <Probe />
      </TranslationProvider>
    );
    expect(captured.t('cms.common.save', { count: 1 })).toBe('Save');
  });
});
