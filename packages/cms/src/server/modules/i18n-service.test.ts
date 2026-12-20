import { describe, it, expect, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  checksumOf,
  defaultFallbackChain,
  exportUnitsToXliff,
  extractEntriesFromSource,
  extractKeysFromSource,
  findPluginCatalogFiles,
  flattenTranslations,
  formatTranslationMessage,
  inferNamespaceFromPath,
  namespaceForPlugin,
  namespaceForTheme,
  normalizeEntries,
  parsePluginCatalogFile,
  parseXliff,
  resolveCatalogKey,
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

  it('resolves keys the way the admin catalog does', () => {
    const loaded = ['cms.sidebar.newOf', 'cms.plugin.pageNotFound', 'plugin.seo.title', 'theme.default.greeting'];

    // Exact match wins.
    expect(resolveCatalogKey(loaded, 'cms.sidebar.newOf')).toBe('cms.sidebar.newOf');
    // Unprefixed keys fall back to the core namespace.
    expect(resolveCatalogKey(loaded, 'sidebar.newOf')).toBe('cms.sidebar.newOf');
    // Keys that already carry a known prefix never fall back, so a wrong
    // prefix stays a missing key instead of resolving by accident.
    expect(resolveCatalogKey(loaded, 'plugin.pageNotFound')).toBeUndefined();
    // A unique suffix across the loaded namespaces resolves the key.
    expect(resolveCatalogKey(loaded, 'greeting')).toBe('theme.default.greeting');
    // Ambiguous suffixes are not guessed.
    expect(resolveCatalogKey(['theme.a.same', 'plugin.b.same'], 'same')).toBeUndefined();
    expect(resolveCatalogKey(loaded, 'cms.missing.key')).toBeUndefined();
  });

  it('extracts literal default values from translation calls', () => {
    expect(extractEntriesFromSource(`t('cms.a.b', 'Save now')`)).toEqual([
      { key: 'cms.a.b', defaultValue: 'Save now' },
    ]);
    expect(extractEntriesFromSource(`t("cms.a.b", "Save now")`)).toEqual([
      { key: 'cms.a.b', defaultValue: 'Save now' },
    ]);
    expect(extractEntriesFromSource(`tp('cms.a.b', 'Save now')`)).toEqual([
      { key: 'cms.a.b', defaultValue: 'Save now' },
    ]);
    // No second argument, a non-literal one and an interpolated template
    // literal all leave the default unset so the humanizer stays the fallback.
    expect(extractEntriesFromSource(`t('cms.a.b')`)).toEqual([{ key: 'cms.a.b' }]);
    expect(extractEntriesFromSource(`t('cms.a.b', params)`)).toEqual([{ key: 'cms.a.b' }]);
    expect(extractEntriesFromSource('t(`cms.a.b`, `Hi ${name}`)')).toEqual([{ key: 'cms.a.b' }]);
    // The key itself is still validated and deduplicated.
    expect(extractEntriesFromSource(`t('not a key'); t('cms.a.b', 'First'); t('cms.a.b', 'Second')`)).toEqual([
      { key: 'cms.a.b', defaultValue: 'First' },
    ]);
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

  let tempDir: string | null = null;

  afterEach(async () => {
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('finds the catalog artifacts a plugin package ships', async () => {
    tempDir = await fs.mkdtemp(join(tmpdir(), 'okcms-plugin-i18n-'));
    await fs.mkdir(join(tempDir, 'i18n'), { recursive: true });
    await fs.mkdir(join(tempDir, 'locales'), { recursive: true });
    await fs.writeFile(join(tempDir, 'i18n', 'en.json'), '{}');
    await fs.writeFile(join(tempDir, 'i18n', 'pt-BR.xliff'), '<xliff/>');
    await fs.writeFile(join(tempDir, 'i18n', 'README.md'), 'not a catalog');
    await fs.writeFile(join(tempDir, 'locales', 'de.json'), '{}');
    await fs.writeFile(join(tempDir, 'plugin.json'), '{}');

    expect(findPluginCatalogFiles(tempDir)).toEqual([
      { path: join(tempDir, 'i18n', 'en.json'), format: 'json', locale: 'en' },
      { path: join(tempDir, 'i18n', 'pt-BR.xliff'), format: 'xliff', locale: 'pt-BR' },
      { path: join(tempDir, 'locales', 'de.json'), format: 'json', locale: 'de' },
    ]);
  });

  it('finds nothing when the plugin ships no catalog', async () => {
    tempDir = await fs.mkdtemp(join(tmpdir(), 'okcms-plugin-i18n-'));
    await fs.writeFile(join(tempDir, 'plugin.json'), '{}');
    expect(findPluginCatalogFiles(tempDir)).toEqual([]);
  });

  it('parses a plugin JSON catalog with the locale taken from the file name', () => {
    // Nested shape written by hand, the shape `i18n:export` writes.
    expect(parsePluginCatalogFile('{"plugin.seo.settings":{"title":"SEO"}}', 'json', 'pt-BR')).toEqual({
      locale: 'pt-BR',
      entries: [{ key: 'plugin.seo.settings.title', value: 'SEO' }],
    });
    expect(parsePluginCatalogFile('{"plugin.seo.title":"SEO"}', 'json', 'en')).toEqual({
      locale: 'en',
      entries: [{ key: 'plugin.seo.title', value: 'SEO' }],
    });
  });

  it('parses a plugin XLIFF catalog', () => {
    const xliff = exportUnitsToXliff('pt-BR', [
      {
        namespace: 'plugin.seo',
        key: 'plugin.seo.title',
        source: 'SEO',
        value: 'Otimização',
        description: 'Plugin title',
      },
    ]);

    expect(parsePluginCatalogFile(xliff, 'xliff')).toEqual({
      locale: 'pt-BR',
      entries: [{ key: 'plugin.seo.title', value: 'Otimização', description: 'Plugin title' }],
    });
    // Without a target language and no locale from the file name, the import
    // cannot know where to store the strings.
    expect(() => parsePluginCatalogFile(xliff.replace('target-language="pt-BR"', ''), 'xliff')).toThrow(
      /locale/i
    );
  });
});
