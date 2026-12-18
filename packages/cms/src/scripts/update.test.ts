import { describe, it, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isOutdated } from './update';

describe('isOutdated', () => {
  it('returns false for identical versions', () => {
    expect(isOutdated('1.0.0', '1.0.0')).toBe(false);
  });

  it('detects a newer patch', () => {
    expect(isOutdated('1.0.0', '1.0.1')).toBe(true);
  });

  it('returns false when installed is ahead of latest', () => {
    expect(isOutdated('1.0.1', '1.0.0')).toBe(false);
  });

  it('strips range prefixes from the installed version', () => {
    expect(isOutdated('^2.1.0', '2.2.0')).toBe(true);
    expect(isOutdated('~1.2.3', '1.2.9')).toBe(true);
    expect(isOutdated('>=3.0.0', '3.0.0')).toBe(false);
  });

  it('compares numerically, not lexicographically', () => {
    expect(isOutdated('2.0.0', '10.0.0')).toBe(true);
    expect(isOutdated('10.0.0', '9.9.9')).toBe(false);
  });

  it('treats missing parts as zero', () => {
    expect(isOutdated('1.2', '1.2.0')).toBe(false);
    expect(isOutdated('1.2', '1.3.0')).toBe(true);
  });
});

describe('detectPackageManager', () => {
  const cases: Array<[string | null, string]> = [
    ['bun.lockb', 'bun'],
    ['package-lock.json', 'npm'],
    ['yarn.lock', 'yarn'],
    ['pnpm-lock.yaml', 'pnpm'],
    [null, 'bun'],
  ];

  const originalCwd = process.cwd();

  afterEach(() => {
    process.chdir(originalCwd);
  });

  for (const [lockfile, expected] of cases) {
    it(`detects ${expected} from ${lockfile ?? 'no lockfile'}`, async () => {
      const dir = mkdtempSync(join(tmpdir(), 'update-pm-'));
      try {
        if (lockfile) writeFileSync(join(dir, lockfile), '');
        process.chdir(dir);
        // ROOT is captured at module load, so a fresh import sees the new cwd.
        vi.resetModules();
        const mod = await import('./update');
        expect(mod.detectPackageManager()).toBe(expected);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});
