import { describe, it, expect, afterEach, vi } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { syncVersion, parseSyncVersionArgs } from './sync-version';

const roots: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  while (roots.length > 0) {
    rmSync(roots.pop()!, { recursive: true, force: true });
  }
});

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

function createWorkspace(templateContent = '{\n  "dependencies": {\n    "@oktis-works/okcms": "{{okcmsVersion}}"\n  }\n}\n'): string {
  const root = mkdtempSync(join(tmpdir(), 'okcms-sync-version-'));
  roots.push(root);
  const version = '1.2.3';

  writeJson(join(root, 'package.json'), {
    name: 'okcms',
    version,
    private: true,
    workspaces: ['packages/*'],
  });
  writeFileSync(
    join(root, 'README.md'),
    `[![Version](https://img.shields.io/badge/version-${version}-blue.svg)]\n`,
  );
  writeJson(join(root, 'packages/cms/package.json'), {
    name: '@oktis-works/okcms',
    version,
  });
  writeJson(join(root, 'packages/cms/admin/package.json'), {
    name: '@oktis-works/cms-admin',
    version,
  });
  writeJson(join(root, 'packages/create-okcms/package.json'), {
    name: 'create-okcms',
    version,
  });

  const templatePath = join(root, 'packages/create-okcms/src/templates/base/package.json.hbs');
  mkdirSync(dirname(templatePath), { recursive: true });
  writeFileSync(templatePath, templateContent);
  return root;
}

describe('syncVersion write', () => {
  it('bumps packages and the README badge and keeps the scaffold placeholder', async () => {
    const root = createWorkspace();
    const templatePath = join(root, 'packages/create-okcms/src/templates/base/package.json.hbs');
    const templateBefore = readFileSync(templatePath, 'utf-8');

    const result = await syncVersion({ write: true, bump: 'patch' }, root);

    expect(result.exitCode).toBe(0);
    expect(templateBefore).toContain('{{okcmsVersion}}');
    expect(readFileSync(templatePath, 'utf-8')).toBe(templateBefore);

    for (const file of [
      'package.json',
      'packages/cms/package.json',
      'packages/cms/admin/package.json',
      'packages/create-okcms/package.json',
    ]) {
      expect(JSON.parse(readFileSync(join(root, file), 'utf-8')).version).toBe('1.2.4');
    }
    expect(readFileSync(join(root, 'README.md'), 'utf-8')).toContain('version-1.2.4-blue.svg');
  });

  it('fails before writing when the scaffold placeholder is missing', async () => {
    const root = createWorkspace('{\n  "dependencies": {\n    "@oktis-works/okcms": "1.2.3"\n  }\n}\n');
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await syncVersion({ write: true, bump: 'patch' }, root);

    expect(result.exitCode).toBe(1);
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('{{okcmsVersion}}'));
    expect(
      JSON.parse(readFileSync(join(root, 'packages/cms/package.json'), 'utf-8')).version,
    ).toBe('1.2.3');
    expect(readFileSync(join(root, 'package.json'), 'utf-8')).toContain('"version": "1.2.3"');
  });
});

describe('parseSyncVersionArgs', () => {
  it('parses --write and both bump forms', () => {
    expect(parseSyncVersionArgs(['--write', '--bump=minor'])).toEqual({
      write: true,
      bump: 'minor',
    });
    expect(parseSyncVersionArgs(['--bump', 'major'])).toEqual({ bump: 'major' });
  });

  it('rejects an invalid bump type', () => {
    expect(() => parseSyncVersionArgs(['--bump=patchy'])).toThrow(/Invalid bump type/);
  });
});
