# 📦 Synchronized Versioning — All Workspaces Always at the Same Version

> **Golden Rule:** All versioned workspaces **always** share the same version. New project, starting at **v1.0.0**.

---

## 📦 Versioned Workspaces

| Workspace | Registry Name | Type | Published to npm |
|-----------|---------------|------|------------------|
| Core | `@oktis-works/okcms` | Scoped | Yes |
| Admin | `@oktis-works/cms-admin` | Scoped | No (internal) |
| CLI | `create-okcms` | Unscoped | Yes |

> **Plugin SDK** is not a separate package: it is a *subpath export* of the core — `@oktis-works/okcms/plugin-sdk` (same pattern as `admin-sdk` and `theme-sdk`), published together with `@oktis-works/okcms`.

> **Admin** (`@oktis-works/cms-admin`) is kept versioned in sync for monorepo consistency, but is **not published** to npm (no `publishConfig`, no `files`, no `bin`).

**Rule:** `v1.0.0` → `v1.0.1` → `v1.1.0` → `v2.0.0` — **all together, always**.

---

## 🔧 Synchronization Script (`scripts/sync-version.mjs`)

```javascript
#!/usr/bin/env node
// scripts/sync-version.mjs
// Usage: bun run sync-version [--write] [--bump=patch|minor|major]

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const ROOT = resolve(__dirname, '..');
const PKG_ROOT = resolve(ROOT, 'packages');

const PACKAGES = [
  { name: '@oktis-works/okcms', path: 'cms' },
  { name: '@oktis-works/cms-admin', path: 'cms/admin' },
  { name: 'create-okcms', path: 'create-okcms' },
];

function readVersion(pkgPath) {
  const pkg = JSON.parse(readFileSync(resolve(pkgPath, 'package.json'), 'utf-8'));
  return pkg.version;
}

function writeVersion(pkgPath, version) {
  const pkgPathFull = resolve(pkgPath, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPathFull, 'utf-8'));
  pkg.version = version;
  writeFileSync(pkgPathFull, JSON.stringify(pkg, null, 2) + '\n');
}

function bumpVersion(version, type) {
  const [major, minor, patch] = version.split('.').map(Number);
  switch (type) {
    case 'major': return `${major + 1}.0.0`;
    case 'minor': return `${major}.${minor + 1}.0`;
    case 'patch': return `${major}.${minor}.${patch + 1}`;
    default: throw new Error(`Invalid type: ${type}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const bumpArg = args.find(a => a.startsWith('--bump='));
  const bumpType = bumpArg ? bumpArg.split('=')[1] : null;

  // 1. Reads current version from core (reference)
  const coreVersion = readVersion(resolve(PKG_ROOT, 'cms'));

  // 2. Verifies all are synchronized
  const outOfSync = [];
  for (const pkg of PACKAGES) {
    const v = readVersion(resolve(PKG_ROOT, pkg.path));
    if (v !== coreVersion) {
      outOfSync.push({ name: pkg.name, version: v, expected: coreVersion });
    }
  }

  if (outOfSync.length > 0) {
    console.error('❌ Versions out of sync:');
    outOfSync.forEach(p => console.error(`  ${p.name}: ${p.version} (expected ${p.expected})`));
    if (!write) {
      console.error('\nRun with --write to sync.');
      process.exit(1);
    }
  }

  // 3. Bump if requested
  let newVersion = coreVersion;
  if (bumpType) {
    newVersion = bumpVersion(coreVersion, bumpType);
    console.log(`🔼 Bump ${bumpType}: ${coreVersion} → ${newVersion}`);
  }

  // 4. Writes new version to all
  if (write) {
    for (const pkg of PACKAGES) {
      writeVersion(resolve(PKG_ROOT, pkg.path), newVersion);
      console.log(`✅ ${pkg.name} → ${newVersion}`);
    }
    // Also updates root package.json
    const rootPkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf-8'));
    rootPkg.version = newVersion;
    writeFileSync(resolve(ROOT, 'package.json'), JSON.stringify(rootPkg, null, 2) + '\n');
    console.log(`✅ root package.json → ${newVersion}`);
  } else {
    console.log(`\n📋 Current version: ${coreVersion}`);
    if (bumpType) console.log(`   Next (${bumpType}): ${newVersion}`);
    console.log(`\nUse --write to apply.`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
```

---

## 📦 Root `package.json`

```json
{
  "name": "okcms",
  "version": "2.1.2",
  "private": true,
  "type": "module",
  "workspaces": [
    "packages/*"
  ],
  "scripts": {
    "dev": "bun run --cwd packages/cms dev",
    "dev:admin": "bun run --cwd packages/cms/admin dev",
    "dev:theme": "bun run --cwd packages/cms theme:dev",
    "start": "bun run --cwd packages/cms start",
    "build": "bun run --cwd packages/cms build",
    "test": "bun run --cwd packages/cms test",
    "lint": "bun run --cwd packages/cms lint",
    "typecheck": "bun run --cwd packages/cms typecheck",
    "migrate": "bun run --cwd packages/cms migrate",
    "db:seed": "bun run --cwd packages/cms db:seed",
    "sync-version": "bun scripts/sync-version.mjs",
    "sync-version:patch": "bun run sync-version --write --bump=patch",
    "sync-version:minor": "bun run sync-version --write --bump=minor",
    "sync-version:major": "bun run sync-version --write --bump=major",
    "version-packages": "bun run sync-version --write && bun run build",
    "publish": "bun run build && echo 'Publish each workspace individually: cd packages/cms && npm publish --access public; cd packages/create-okcms && npm publish --access public'"
  },
  "devDependencies": {
    "@changesets/cli": "^3.2.0",
    "@playwright/test": "^1.66.0",
    "@types/bun": "^1.4.5",
    "@types/node": "^26.6.12",
    "oxlint": "^1.97.0",
    "prettier": "^3.10.2",
    "typescript": "^7.0.2",
    "vitest": "^5.1.2"
  },
  "engines": {
    "node": ">=22.0.0",
    "bun": ">=1.1.0"
  },
  "packageManager": "bun@1.1.0"
}
```

---

## 🔧 How to Use

### Check Status
```bash
bun run sync-version
# Output:
# 📋 Current version: 2.1.2
#    Next (patch): 2.1.3
```

### Bump Patch (Bugfix)
```bash
bun run sync-version:patch
# ✅ @oktis-works/okcms → 2.1.3
# ✅ @oktis-works/cms-admin → 2.1.3
# ✅ create-okcms → 2.1.3
# ✅ root package.json → 2.1.3
```

### Bump Minor (New Feature)
```bash
bun run sync-version:minor
# 2.1.2 → 2.2.0
```

### Bump Major (Breaking Change)
```bash
bun run sync-version:major
# 2.1.2 → 3.0.0
```

### Verify Without Writing (Dry-run)
```bash
bun run sync-version
# Shows current versions and next version
```

---

## 🔄 Integration with Changesets (Optional)

For automatic changelogs:

```bash
# Install
bun add -D @changesets/cli

# Initialize
bunx changeset init

# Create changeset
bunx changeset add
# Select packages: cms, create-okcms
# Type: patch | minor | major
# Message: "fix: fixes S3 upload bug"

# Consume changesets and bump versions
bunx changeset version
# Updates CHANGELOG.md for each package
# Updates package.json versions
```

---

## 📦 Publishing to npm

### Publish Trigger (`.github/workflows/publish.yml`)

The publish workflow triggers on **push to `main`** (not on tags).

```yaml
name: Publish to npm

on:
  push:
    branches: [main]
```

It:
1. Runs `prepublishOnly` (`bun run build`) in `packages/create-okcms` to generate `dist/`
2. Runs `bun run sync-version --write` to align all versions
3. Publishes `@oktis-works/okcms` to npm via OIDC
4. Publishes `create-okcms` to npm via OIDC
5. Skips any version already published (E409 tolerated)
6. Creates a GitHub Release

### Manual Publish
```bash
cd packages/create-okcms
npm publish --access public

cd packages/cms
npm publish --access public --provenance
```

> **Note:** `@oktis-works/cms-admin` is **not published** to npm. It is internal only.

---

## 🔐 Versioning Rules

| Change Type | Bump | Example |
|-------------|------|---------|
| Bugfix, typo, docs, chore | **patch** | `2.1.2 → 2.1.3` |
| New feature, compatible API | **minor** | `2.1.2 → 2.2.0` |
| Breaking change | **major** | `2.1.2 → 3.0.0` |

### Golden Rules
1. **Always all together** — never publish just one package
2. **Always same version** — `2.1.2` everywhere
3. **Tag Git = Version** — `git tag v2.1.2` can trigger publish (if configured)
4. **Automatic changelog** — `@changesets/cli` or manual
5. **Provenance** — `npm publish --provenance` (OIDC)

---

## 📋 Release Checklist

- [ ] `bun run sync-version:patch|minor|major` (bump + sync all workspaces)
- [ ] `bun run build` (compiles everything)
- [ ] `bun test` (all tests pass)
- [ ] `bun run lint` (zero warnings)
- [ ] `git commit -am "chore(release): vX.Y.Z"`
- [ ] `git tag vX.Y.Z`
- [ ] `git push origin main --tags`
- [ ] GitHub Actions publishes automatically
- [ ] Verify on npm: `@oktis-works/okcms` (includes `plugin-sdk`, `admin-sdk`, `theme-sdk`), `create-okcms`
- [ ] GitHub Release created automatically

---

## 🔗 References in Proposal

| Document | Section |
|----------|---------|
| `CLI.md` | Section 9 (Integration with Core) |
| `IMPLEMENTATION_PLAN.md` | Phase 6 — Release |
| `FUNCIONALIDADES.md` | Section 22 (Core Hooks) |
| `PLUGIN.md` | Section 18 (Best Practices — includes Versioning) |
