import { describe, it, expect } from 'vitest';
import { filterCoreCatalog, findMissingKeys, migrationChecksum } from './migrate-i18n-json-to-db';

describe('migrate-i18n-json-to-db', () => {
  it('drops empty, Portuguese and URL/e-mail entries', () => {
    const result = filterCoreCatalog({
      cms: {
        empty: '',
        ok: 'Save changes',
        portuguese: 'Salvar alterações',
        nested: { title: 'Hello {name}' },
      },
      'https://example.com': 'should be dropped',
      'user@example.com': 'should be dropped',
      '': 'empty key',
    });

    expect(result.entries.map((entry) => entry.key)).toEqual(['cms.ok', 'cms.nested.title']);
    expect(result.rejected.map((item) => item.key).sort()).toEqual([
      'cms.empty',
      'cms.portuguese',
      '',
      'https://example.com',
      'user@example.com',
    ].sort());
  });

  it('reports invalid ICU strings separately', () => {
    const result = filterCoreCatalog({
      cms: {
        broken: 'Hello {name',
        valid: 'Hello {name}',
      },
    });

    const broken = result.entries.find((entry) => entry.key === 'cms.broken');
    const valid = result.entries.find((entry) => entry.key === 'cms.valid');
    expect(broken?.invalidIcu).toBeTruthy();
    expect(valid?.invalidIcu).toBeUndefined();
  });

  it('finds keys missing from the database', () => {
    expect(findMissingKeys(['b', 'a', 'c'], ['a'])).toEqual(['b', 'c']);
  });

  it('produces a sha256 checksum', () => {
    expect(migrationChecksum('Save')).toHaveLength(64);
  });
});
