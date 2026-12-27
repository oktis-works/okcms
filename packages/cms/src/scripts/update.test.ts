import { describe, it, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  isOutdated,
  detectPackageManager,
  parseDeclaredSpec,
  selectTargetVersion,
  rewriteManifest,
  buildInstallCommands,
  buildMigrateArgs,
  findVersionMismatches,
  update,
  type Packument,
  type PlannedUpdate,
} from './update';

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
    ['bun.lock', 'bun'],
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
        vi.resetModules();
        const mod = await import('./update');
        expect(mod.detectPackageManager()).toBe(expected);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});

describe('parseDeclaredSpec', () => {
  it('parses exact and range specs and keeps the operator', () => {
    expect(parseDeclaredSpec('2.6.10')).toEqual({ operator: '', version: '2.6.10' });
    expect(parseDeclaredSpec('^2.6.10')).toEqual({ operator: '^', version: '2.6.10' });
    expect(parseDeclaredSpec('~1.2.3')).toEqual({ operator: '~', version: '1.2.3' });
    expect(parseDeclaredSpec('>=3.0.0')).toEqual({ operator: '>=', version: '3.0.0' });
    expect(parseDeclaredSpec('3.0.0-next.3')).toEqual({ operator: '', version: '3.0.0-next.3' });
  });

  it('skips non-semver specs', () => {
    expect(parseDeclaredSpec('file:../local')).toBeNull();
    expect(parseDeclaredSpec('github:org/repo')).toBeNull();
    expect(parseDeclaredSpec('workspace:*')).toBeNull();
    expect(parseDeclaredSpec('latest')).toBeNull();
    expect(parseDeclaredSpec('*')).toBeNull();
    expect(parseDeclaredSpec('>=1.0.0 <2.0.0')).toBeNull();
  });
});

describe('selectTargetVersion', () => {
  it('picks the highest version that satisfies a range', () => {
    const packument: Packument = {
      latest: '3.0.0',
      versions: ['2.6.10', '2.6.11', '2.7.0', '3.0.0'],
    };
    expect(selectTargetVersion('^2.6.10', packument)).toEqual({
      operator: '^',
      base: '2.6.10',
      target: '2.7.0',
    });
    expect(selectTargetVersion('~1.2.3', {
      latest: '1.3.0',
      versions: ['1.2.3', '1.2.9', '1.3.0'],
    })?.target).toBe('1.2.9');
  });

  it('bumps an exact version within the same major line', () => {
    expect(selectTargetVersion('2.6.10', {
      latest: '3.0.0',
      versions: ['2.6.10', '2.6.11', '2.7.0', '3.0.0'],
    })?.target).toBe('2.7.0');
  });

  it('bumps an exact 0.x version within the same minor line', () => {
    expect(selectTargetVersion('0.2.0', {
      latest: '0.3.0',
      versions: ['0.2.0', '0.2.5', '0.3.0'],
    })?.target).toBe('0.2.5');
  });

  it('allows major jumps only with allowMajor', () => {
    const packument: Packument = {
      latest: '3.0.0',
      versions: ['2.6.10', '2.6.11', '2.7.0', '3.0.0'],
    };
    expect(selectTargetVersion('2.6.10', packument, true)?.target).toBe('3.0.0');
    expect(selectTargetVersion('^2.6.10', packument, true)?.target).toBe('3.0.0');
  });

  it('keeps prerelease exact versions on the same major.minor.patch', () => {
    expect(selectTargetVersion('3.0.0-next.3', {
      latest: '3.1.0',
      versions: ['3.0.0-next.3', '3.0.0-next.4', '3.0.0', '3.1.0'],
    })?.target).toBe('3.0.0');
  });

  it('returns null for non-semver specs', () => {
    expect(selectTargetVersion('file:../local', { latest: '1.0.0', versions: ['1.0.0'] })).toBeNull();
  });
});

describe('rewriteManifest', () => {
  it('preserves the original operator and tracks the okcms version', () => {
    const pkg = {
      version: '2.6.10',
      dependencies: {
        '@oktis-works/okcms': '2.6.10',
        react: '^19.3.1',
      },
      devDependencies: { tool: '~2.1.0' },
    };
    const updates: PlannedUpdate[] = [
      { name: '@oktis-works/okcms', section: 'dependencies', declared: '2.6.10', operator: '', from: '2.6.10', to: '2.6.11' },
      { name: 'react', section: 'dependencies', declared: '^19.3.1', operator: '^', from: '19.3.1', to: '19.3.2' },
      { name: 'tool', section: 'devDependencies', declared: '~2.1.0', operator: '~', from: '2.1.0', to: '2.1.4' },
    ];

    const result = rewriteManifest(pkg, {
      updates,
      consumerProject: true,
      previousOkcmsVersions: ['2.6.10'],
      nextOkcmsVersion: '2.6.11',
    });

    expect(result.changed).toBe(true);
    expect(result.versionUpdate).toEqual({ from: '2.6.10', to: '2.6.11' });
    expect(pkg.version).toBe('2.6.11');
    expect(pkg.dependencies['@oktis-works/okcms']).toBe('2.6.11');
    expect(pkg.dependencies.react).toBe('^19.3.2');
    expect(pkg.devDependencies.tool).toBe('~2.1.4');
  });

  it('does not change a project version that does not track okcms', () => {
    const pkg = {
      version: '0.1.0',
      dependencies: { '@oktis-works/okcms': '^2.6.10' },
    };
    const result = rewriteManifest(pkg, {
      updates: [],
      consumerProject: true,
      previousOkcmsVersions: ['2.6.10'],
      nextOkcmsVersion: '2.6.11',
    });
    expect(result.changed).toBe(false);
    expect(result.versionUpdate).toBeNull();
    expect(pkg.version).toBe('0.1.0');
  });

  it('does not change the version of a project that does not declare okcms', () => {
    const pkg = { version: '2.6.10', dependencies: { react: '^19.3.1' } };
    const result = rewriteManifest(pkg, {
      updates: [],
      consumerProject: false,
      previousOkcmsVersions: ['2.6.10'],
      nextOkcmsVersion: '2.6.11',
    });
    expect(result.changed).toBe(false);
    expect(pkg.version).toBe('2.6.10');
  });
});

describe('buildInstallCommands', () => {
  const updates: PlannedUpdate[] = [
    { name: 'a', section: 'dependencies', declared: '^1.0.0', operator: '^', from: '1.0.0', to: '1.1.0' },
    { name: 'b', section: 'devDependencies', declared: '~2.0.0', operator: '~', from: '2.0.0', to: '2.0.1' },
  ];

  it('builds explicit install arguments per package manager', () => {
    expect(buildInstallCommands('bun', updates)).toEqual([
      { section: 'dependencies', args: ['add', 'a@1.1.0'] },
      { section: 'devDependencies', args: ['add', '-d', 'b@2.0.1'] },
    ]);
    expect(buildInstallCommands('npm', updates)).toEqual([
      { section: 'dependencies', args: ['install', 'a@1.1.0'] },
      { section: 'devDependencies', args: ['install', '--save-dev', 'b@2.0.1'] },
    ]);
    expect(buildInstallCommands('yarn', updates)).toEqual([
      { section: 'dependencies', args: ['add', 'a@1.1.0'] },
      { section: 'devDependencies', args: ['add', '--dev', 'b@2.0.1'] },
    ]);
    expect(buildInstallCommands('pnpm', updates)).toEqual([
      { section: 'dependencies', args: ['add', 'a@1.1.0'] },
      { section: 'devDependencies', args: ['add', '--save-dev', 'b@2.0.1'] },
    ]);
  });

  it('returns no commands when nothing changes', () => {
    expect(buildInstallCommands('bun', [])).toEqual([]);
  });
});

describe('buildMigrateArgs', () => {
  it('forwards update flags to the newly installed CLI', () => {
    expect(buildMigrateArgs({})).toEqual(['migrate']);
    expect(buildMigrateArgs({
      skipValidation: true,
      nonInteractive: true,
      dbUrl: 'postgres://localhost/test',
    })).toEqual([
      'migrate',
      '--skip-validation',
      '--non-interactive',
      '--db-url=postgres://localhost/test',
    ]);
  });
});

describe('update', () => {
  const roots: string[] = [];
  const originalCwd = process.cwd();

  afterEach(() => {
    process.chdir(originalCwd);
    while (roots.length > 0) {
      rmSync(roots.pop()!, { recursive: true, force: true });
    }
  });

  const PACKUMENTS: Record<string, Packument> = {
    '@oktis-works/okcms': { latest: '3.0.0', versions: ['2.6.10', '2.6.11', '2.7.0', '3.0.0'] },
    react: { latest: '20.0.0', versions: ['19.3.1', '19.3.2', '20.0.0'] },
    pinned: { latest: '2.0.0', versions: ['1.0.0', '1.1.0', '2.0.0'] },
    zero: { latest: '0.3.0', versions: ['0.2.0', '0.2.5', '0.3.0'] },
    tool: { latest: '2.2.0', versions: ['2.1.0', '2.1.4', '2.2.0'] },
  };

  const fakeFetch = async (name: string): Promise<Packument | null> => PACKUMENTS[name] ?? null;

  function writeInstalled(root: string, name: string, version: string) {
    const dir = join(root, 'node_modules', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version }));
  }

  function createProject(overrides: Record<string, unknown> = {}): string {
    const root = mkdtempSync(join(tmpdir(), 'okcms-update-'));
    roots.push(root);
    const pkg = {
      name: 'site',
      version: '2.6.10',
      private: true,
      dependencies: {
        '@oktis-works/okcms': '^2.6.10',
        react: '^19.3.1',
        pinned: '1.0.0',
        zero: '0.2.0',
        local: 'file:../local',
      },
      devDependencies: {
        tool: '~2.1.0',
      },
      ...overrides,
    };
    writeFileSync(join(root, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
    writeInstalled(root, '@oktis-works/okcms', '2.6.10');
    writeInstalled(root, 'react', '19.3.1');
    writeInstalled(root, 'pinned', '1.0.0');
    writeInstalled(root, 'zero', '0.2.0');
    writeInstalled(root, 'tool', '2.1.0');
    return root;
  }

  it('updates ranges and exact specs, rewrites package.json and tracks the okcms version', async () => {
    const root = createProject();
    const installCalls: Array<{ pm: string; updates: PlannedUpdate[]; root: string }> = [];
    const migrateCalls: Array<{ args: string[]; root: string; env?: NodeJS.ProcessEnv }> = [];

    const runInstall = (pm: string, updates: PlannedUpdate[], installRoot: string) => {
      installCalls.push({ pm, updates, root: installRoot });
      // Simulate package managers that rewrite specs with a caret.
      const pkgPath = join(installRoot, 'package.json');
      const current = JSON.parse(readFileSync(pkgPath, 'utf-8'));
      for (const u of updates) {
        current[u.section][u.name] = `^${u.to}`;
        writeInstalled(installRoot, u.name, u.to);
      }
      writeFileSync(pkgPath, JSON.stringify(current, null, 2) + '\n');
    };

    const runMigrate = (args: string[], migrateRoot: string, env?: NodeJS.ProcessEnv) => {
      migrateCalls.push({ args, root: migrateRoot, env });
    };

    const result = await update({
      root,
      latest: false,
      fetchPackument: fakeFetch,
      runInstall: runInstall as never,
      runMigrate,
      skipValidation: true,
      nonInteractive: true,
      dbUrl: 'postgres://test',
      log: () => {},
    });

    expect(result.exitCode).toBe(0);
    expect(result.mismatches).toEqual([]);
    expect(result.updates.map(u => [u.name, u.to])).toEqual([
      ['@oktis-works/okcms', '2.7.0'],
      ['react', '19.3.2'],
      ['pinned', '1.1.0'],
      ['zero', '0.2.5'],
      ['tool', '2.1.4'],
    ]);
    expect(result.versionUpdate).toEqual({ from: '2.6.10', to: '2.7.0' });

    const written = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'));
    expect(written.version).toBe('2.7.0');
    expect(written.dependencies['@oktis-works/okcms']).toBe('^2.7.0');
    expect(written.dependencies.react).toBe('^19.3.2');
    expect(written.dependencies.pinned).toBe('1.1.0');
    expect(written.dependencies.zero).toBe('0.2.5');
    expect(written.dependencies.local).toBe('file:../local');
    expect(written.devDependencies.tool).toBe('~2.1.4');

    expect(installCalls).toHaveLength(1);
    expect(installCalls[0].pm).toBe('bun');
    expect(migrateCalls).toEqual([
      {
        args: ['migrate', '--skip-validation', '--non-interactive', '--db-url=postgres://test'],
        root,
        env: undefined,
      },
    ]);
  });

  it('leaves a project version that does not track okcms unchanged', async () => {
    const root = createProject({ version: '0.1.0' });
    const result = await update({
      root,
      fetchPackument: fakeFetch,
      runInstall: ((_pm: string, updates: PlannedUpdate[], installRoot: string) => {
        for (const u of updates) writeInstalled(installRoot, u.name, u.to);
      }) as never,
      runMigrate: () => {},
      skipMigrate: true,
      log: () => {},
    });
    expect(result.exitCode).toBe(0);
    expect(result.versionUpdate).toBeNull();
    const written = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'));
    expect(written.version).toBe('0.1.0');
  });

  it('flags major jumps only with --latest', async () => {
    const root = createProject();
    const result = await update({
      root,
      latest: true,
      check: true,
      fetchPackument: fakeFetch,
      log: () => {},
    });
    const targets = Object.fromEntries(result.updates.map(u => [u.name, u.to]));
    expect(targets['@oktis-works/okcms']).toBe('3.0.0');
    expect(targets.react).toBe('20.0.0');
    expect(targets.pinned).toBe('2.0.0');
    expect(targets.zero).toBe('0.3.0');
    expect(targets.tool).toBe('2.2.0');
  });

  it('refuses to run on internal workspaces', async () => {
    const root = createProject({ name: '@oktis-works/okcms' });
    const before = readFileSync(join(root, 'package.json'), 'utf-8');
    await expect(update({
      root,
      fetchPackument: fakeFetch,
      log: () => {},
    })).rejects.toThrow(/internal workspace/i);
    expect(readFileSync(join(root, 'package.json'), 'utf-8')).toBe(before);
  });

  it('refuses to run on a monorepo workspace root', async () => {
    const root = createProject({ name: 'okcms', workspaces: ['packages/*'] });
    await expect(update({
      root,
      fetchPackument: fakeFetch,
      log: () => {},
    })).rejects.toThrow(/internal workspace/i);
  });

  it('requires injected runners under test so tests never run real commands', async () => {
    const root = createProject();
    const before = readFileSync(join(root, 'package.json'), 'utf-8');
    await expect(update({
      root,
      fetchPackument: fakeFetch,
      log: () => {},
    })).rejects.toThrow(/runInstall/);
    await expect(update({
      root,
      fetchPackument: fakeFetch,
      runInstall: ((_pm: string, updates: PlannedUpdate[], installRoot: string) => {
        for (const u of updates) writeInstalled(installRoot, u.name, u.to);
      }) as never,
      log: () => {},
    })).rejects.toThrow(/runMigrate/);
    expect(readFileSync(join(root, 'package.json'), 'utf-8')).toBe(before);
  });

  it('--check reports outdated packages without writing or running anything', async () => {
    const root = createProject();
    const before = readFileSync(join(root, 'package.json'), 'utf-8');
    const runInstall = vi.fn();
    const runMigrate = vi.fn();
    const result = await update({
      root,
      check: true,
      fetchPackument: fakeFetch,
      runInstall,
      runMigrate,
      log: () => {},
    });
    expect(result.exitCode).toBe(1);
    expect(result.updates.length).toBe(5);
    expect(runInstall).not.toHaveBeenCalled();
    expect(runMigrate).not.toHaveBeenCalled();
    expect(readFileSync(join(root, 'package.json'), 'utf-8')).toBe(before);
  });

  it('--check exits 0 when every package is current', async () => {
    const root = mkdtempSync(join(tmpdir(), 'okcms-update-current-'));
    roots.push(root);
    writeFileSync(join(root, 'package.json'), JSON.stringify({
      name: 'site',
      version: '2.7.0',
      dependencies: { '@oktis-works/okcms': '^2.7.0' },
    }, null, 2) + '\n');
    writeInstalled(root, '@oktis-works/okcms', '2.7.0');
    const result = await update({
      root,
      check: true,
      fetchPackument: async () => ({ latest: '2.7.0', versions: ['2.6.10', '2.7.0'] }),
      log: () => {},
    });
    expect(result.exitCode).toBe(0);
    expect(result.updates).toEqual([]);
  });

  it('--dry-run previews changes without writing or executing commands', async () => {
    const root = createProject();
    const before = readFileSync(join(root, 'package.json'), 'utf-8');
    const runInstall = vi.fn();
    const runMigrate = vi.fn();
    const result = await update({
      root,
      dryRun: true,
      fetchPackument: fakeFetch,
      runInstall,
      runMigrate,
      log: () => {},
    });
    expect(result.exitCode).toBe(0);
    expect(result.updates.length).toBe(5);
    expect(result.versionUpdate).toEqual({ from: '2.6.10', to: '2.7.0' });
    expect(runInstall).not.toHaveBeenCalled();
    expect(runMigrate).not.toHaveBeenCalled();
    expect(readFileSync(join(root, 'package.json'), 'utf-8')).toBe(before);
  });

  it('skips migrations with --skip-migrate', async () => {
    const root = createProject();
    const runMigrate = vi.fn();
    const result = await update({
      root,
      skipMigrate: true,
      fetchPackument: fakeFetch,
      runInstall: ((_pm: string, updates: PlannedUpdate[], installRoot: string) => {
        for (const u of updates) writeInstalled(installRoot, u.name, u.to);
      }) as never,
      runMigrate,
      log: () => {},
    });
    expect(result.exitCode).toBe(0);
    expect(runMigrate).not.toHaveBeenCalled();
  });
});

describe('findVersionMismatches', () => {
  const roots: string[] = [];
  afterEach(() => {
    while (roots.length > 0) rmSync(roots.pop()!, { recursive: true, force: true });
  });

  it('accepts ranges satisfied by the installed version and rejects broken specs', () => {
    const root = mkdtempSync(join(tmpdir(), 'okcms-mismatch-'));
    roots.push(root);
    for (const [name, version] of [['react', '19.3.2'], ['pinned', '1.0.1'], ['ok', '1.2.3']]) {
      const dir = join(root, 'node_modules', name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version }));
    }
    const mismatches = findVersionMismatches({
      dependencies: {
        react: '^19.3.1',
        pinned: '1.0.0',
        ok: '^1.2.0',
        local: 'file:../local',
      },
    }, root);
    expect(mismatches).toEqual([
      { name: 'pinned', declared: '1.0.0', installed: '1.0.1' },
    ]);
  });
});
