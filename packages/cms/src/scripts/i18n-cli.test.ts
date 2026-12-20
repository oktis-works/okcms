import { describe, it, expect, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { diffExtractedKeys } from './i18n-cli';

// Only pure helpers are covered here; database-backed commands are exercised
// by the e2e release verification against PostgreSQL.
import { extractKeysFromProject } from '../server/modules/i18n-service';

describe('i18n-cli helpers', () => {
  let tempRoot: string | null = null;

  afterEach(async () => {
    if (tempRoot) {
      await fs.rm(tempRoot, { recursive: true, force: true });
      tempRoot = null;
    }
  });

  it('diffs extracted keys against database keys', () => {
    const result = diffExtractedKeys(['cms.a', 'cms.b', 'theme.default.x'], ['cms.a', 'cms.old']);
    expect(result.missingInDb).toEqual(['cms.b', 'theme.default.x']);
    expect(result.unused).toEqual(['cms.old']);
  });

  it('scans plugins for translation calls but leaves themes out', async () => {
    tempRoot = await fs.mkdtemp(join(tmpdir(), 'okcms-i18n-'));
    await fs.mkdir(join(tempRoot, 'themes', 'demo', 'src'), { recursive: true });
    await fs.mkdir(join(tempRoot, 'plugins', 'seo', 'src'), { recursive: true });
    await fs.writeFile(
      join(tempRoot, 'themes', 'demo', 'src', 'Page.tsx'),
      `export const x = t('theme.demo.title');`
    );
    await fs.writeFile(
      join(tempRoot, 'plugins', 'seo', 'src', 'index.ts'),
      `const label = t('plugin.seo.settings');`
    );

    // The catalog only serves the admin UI, so theme sources are not scanned.
    const extracted = extractKeysFromProject(tempRoot);
    expect(extracted).toEqual([
      { namespace: 'plugin.seo', keys: ['plugin.seo.settings'], defaults: {} },
    ]);
  });

  it('carries literal default values through the project scan', async () => {
    tempRoot = await fs.mkdtemp(join(tmpdir(), 'okcms-i18n-'));
    await fs.mkdir(join(tempRoot, 'admin', 'src'), { recursive: true });
    await fs.writeFile(
      join(tempRoot, 'admin', 'src', 'Page.tsx'),
      `const a = t('cms.sidebar.allOf', 'All of them');\nconst b = t('cms.sidebar.collapse');`
    );

    const extracted = extractKeysFromProject(tempRoot);
    expect(extracted).toEqual([
      {
        namespace: 'cms',
        keys: ['cms.sidebar.allOf', 'cms.sidebar.collapse'],
        defaults: { 'cms.sidebar.allOf': 'All of them' },
      },
    ]);
  });
});
