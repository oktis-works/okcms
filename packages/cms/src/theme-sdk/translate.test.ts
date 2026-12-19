import { describe, it, expect } from 'vitest';
import { createTranslator, formatIcuMessage } from './translate';

describe('theme-sdk translate', () => {
  const translations = {
    'theme.demo.title': 'Welcome',
    'theme.demo.items': '{count, plural, one {# item} other {# items}}',
    'cms.common.save': 'Save',
  };

  it('resolves full namespaced keys', () => {
    const t = createTranslator(translations, 'en');
    expect(t('theme.demo.title')).toBe('Welcome');
    expect(t('theme.demo.items', { count: 1 })).toBe('1 item');
    expect(t('theme.demo.items', { count: 5 })).toBe('5 items');
  });

  it('resolves unprefixed keys with a default namespace', () => {
    const t = createTranslator(translations, 'en', 'theme.demo');
    expect(t('title')).toBe('Welcome');
  });

  it('returns the raw key when missing', () => {
    const t = createTranslator(translations, 'en');
    expect(t('theme.demo.missing')).toBe('theme.demo.missing');
  });

  it('formats ICU messages directly', () => {
    expect(formatIcuMessage('Hello, {name}!', 'en', { name: 'Ada' })).toBe('Hello, Ada!');
  });
});
