import { describe, it, expect } from 'vitest';
import type { LocaleKey } from './keys.generated';

describe('generated LocaleKey', () => {
  it('accepts keys present in the catalog', () => {
    const key: LocaleKey = 'cms.sidebar.toggleMenu';
    expect(typeof key).toBe('string');
  });
});
