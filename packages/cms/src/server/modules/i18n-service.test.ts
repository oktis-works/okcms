import { describe, it, expect } from 'vitest';
import {
  checksumOf,
  defaultFallbackChain,
  exportUnitsToXliff,
  extractKeysFromSource,
  flattenTranslations,
  formatTranslationMessage,
  inferNamespaceFromPath,
  namespaceForPlugin,
  namespaceForTheme,
  normalizeEntries,
  parseXliff,
  validateIcuMessage,
} from './i18n-service';

describe('i18n-service', () => {
  it('validates ICU message syntax', () => {
    expect(validateIcuMessage('Welcome, {name}!').valid).toBe(true);
    expect(validateIcuMessage('{count, plural, =0 {none} one {# item} other {# items}}').valid).toBe(true);
    expect(validateIcuMessage('Hello {name').valid).toBe(false);
  });

  it('flattens nested translation objects', () => {
    expect(flattenTranslations({ cms: { auth: { signIn: 'Sign in' } }, title: 'OkCMS' })).toEqual({
      'cms.auth.signIn': 'Sign in',
      title: 'OkCMS',
    });
  });

  it('normalizes flat and nested entries', () => {
    expect(normalizeEntries({ a: { b: 'B' }, empty: '' })).toEqual([
      { key: 'a.b', value: 'B' },
      { key: 'empty', value: '' },
    ]);
  });

  it('builds deterministic fallback chains', () => {
    expect(defaultFallbackChain('pt-BR')).toEqual(['pt-BR', 'pt', 'en']);
    expect(defaultFallbackChain('es-MX')).toEqual(['es-MX', 'es', 'en']);
    expect(defaultFallbackChain('en')).toEqual(['en']);
  });

  it('maps themes and plugins to isolated namespaces', () => {
    expect(namespaceForTheme('default')).toBe('theme.default');
    expect(namespaceForPlugin('seo')).toBe('plugin.seo');
    expect(inferNamespaceFromPath('/project/themes/default/src/App.tsx', '/project')).toBe('theme.default');
    expect(inferNamespaceFromPath('/project/plugins/seo/src/index.ts', '/project')).toBe('plugin.seo');
    expect(inferNamespaceFromPath('/project/packages/cms/admin/src/main.tsx', '/project')).toBe('cms');
  });

  it('round-trips XLIFF export and parse', () => {
    const xliff = exportUnitsToXliff('pt-BR', [
      {
        namespace: 'theme.default',
        key: 'theme.default.greeting',
        source: 'Hello & welcome',
        value: 'Olá & bem-vindo',
        description: 'Greeting shown on the home page',
      },
      {
        namespace: 'cms',
        key: 'cms.common.save',
        source: 'Save',
        value: 'Salvar',
        description: null,
      },
    ]);

    expect(xliff).toContain('target-language="pt-BR"');
    expect(xliff).toContain('<group id="theme.default">');
    const parsed = parseXliff(xliff);
    expect(parsed.locale).toBe('pt-BR');
    expect(parsed.units).toHaveLength(2);
    expect(parsed.units[0]).toMatchObject({
      namespace: 'theme.default',
      key: 'theme.default.greeting',
      value: 'Olá & bem-vindo',
    });
    expect(parsed.units[1]).toMatchObject({
      namespace: 'cms',
      key: 'cms.common.save',
      value: 'Salvar',
    });
  });

  it('extracts literal translation keys only', () => {
    const source = `
      t('cms.common.save')
      t("theme.default.title", { name })
      t(\`plugin.seo.meta\`)
      t(\`cms.\${dynamic}\`)
      t('no-dot-key')
      translate('cms.extra.key')
    `;
    expect(extractKeysFromSource(source)).toEqual([
      'cms.common.save',
      'theme.default.title',
      'plugin.seo.meta',
      'cms.extra.key',
    ]);
  });

  it('formats ICU messages and falls back to plain interpolation', () => {
    expect(
      formatTranslationMessage('{count, plural, one {# item} other {# items}}', 'en', { count: 3 })
    ).toBe('3 items');
    expect(formatTranslationMessage('Hello {name}', 'en', { name: 'Ada' })).toBe('Hello Ada');
    expect(formatTranslationMessage('Broken {name', 'en', { name: 'Ada' })).toBe('Broken {name');
  });

  it('computes stable checksums', () => {
    expect(checksumOf('Save')).toBe(checksumOf('Save'));
    expect(checksumOf('Save')).not.toBe(checksumOf('Cancel'));
    expect(checksumOf('Save')).toHaveLength(64);
  });
});
