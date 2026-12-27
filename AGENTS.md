## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Language

- Write every git commit message in English.
- Write every code comment in English, including TODO/FIXME notes, JSDoc and inline explanations.
- User-facing copy (UI strings, translations, docs) keeps the language conventions of each file or product.

## Code language

- All code must be written in English: comments, identifiers, log messages, API errors, seed data, tests and hardcoded UI copy.
- The only exception is user-facing copy that goes through the translation system (`t()` keys and the locale files under `i18n`/`locales`), which is rendered in the language the user selects.
- Do not hardcode Portuguese (or any non-English) text in components, routes, jobs or scripts. Add a translation key when the text is user-facing, or write it in English otherwise.
- To audit without rescanning: `grep -rniE "[áàâãéêíóôõúüç]" src admin/src themes/default/src --include=*.ts --include=*.tsx | grep -vE "i18n|translations|locales"` and `grep -rnwE "Save|Cancel|Delete|Add|Remove|Search|Publish|Unpublish|Content|User|Comment|Title|Description|Create|New|None|Settings|Scheduling|Failure|Success|Loading|Select|Back|Update" src admin/src themes/default/src --include=*.ts --include=*.tsx`.

## Update and versioning invariants (MANDATORY)

These boundaries keep `okcms update`, `sync-version` and the scaffold from breaking each other:

- **Scaffold template:** `packages/create-okcms/src/templates/base/package.json.hbs` must keep the literal `{{okcmsVersion}}` placeholder. `create-okcms` injects the range at scaffold time. Never replace the placeholder with a literal version, and never bake a version into the template.
- **sync-version ownership:** `sync-version` is for the monorepo. It aligns package versions, the root `package.json` and the README badge, and never writes to the scaffold template. It must run before `build` in `.github/workflows/publish.yml`. CI and publish must fail if the template placeholder is missing.
- **update ownership:** `okcms update` owns the consumer project's `package.json`. It must refuse to run on internal monorepo workspaces; the monorepo uses `sync-version`. Do not make `update` call `sync-version` or rely on `bun update` to change exact pins.
- **Update behavior:** selected versions must be installed explicitly per package manager, then `package.json` must be rewritten deterministically preserving key order, indentation and the original operator. Range specs use the highest satisfying version; exact specs stay on the same major line (same minor for `0.x`) unless `--latest` is passed. Top-level project `version` follows okcms only in consumer projects that declare `@oktis-works/okcms` and only when it matched the previous okcms version. Migrations run through the newly installed `node_modules/.bin/okcms` child process. `--check` and `--dry-run` are read-only.
- **Update tests:** tests must use a temporary project root and inject `fetchPackument`, `runInstall` and `runMigrate`. Never let a test run a real package manager, real registry call or real migration. The code enforces this under `VITEST`.
- **Release gate:** `scripts/verify-release.sh` must keep asserting that the scaffolded project has `"@oktis-works/okcms": "^<current version>"` and that its top-level `version` equals the current okcms version.

## Git identity

- Always author commits with the GitHub identity configured for this project (`git config user.name` / `git config user.email`), never with a CLI tool, agent or third-party bot identity.
- Keep commit messages short, in English, describing what changed.
- Do not add co-author, "generated with" or other attribution trailers to commits.

## Documentation

- Always update `CHANGELOG.md` when making changes to the system. Add a new version entry if this is a release, or add to the appropriate existing version section.
- Always verify if `README.md`, `THEME.md`, and `PLUGIN.md` need to be updated when changing features, routes, CLI commands, or plugin/theme architecture.
- When adding new CLI commands, update `packages/create-okcms/src/templates/base/package.json.hbs` and the corresponding sections in `packages/create-okcms/src/templates/base/README.md.hbs`.
- When adding new API endpoints, update `API.md`; the shared docs are synced into the scaffold base template with `bun run sync-docs`.
- Shared scaffold docs (`THEME.md`, `PLUGIN.md`, `API.md`) live only at the repo root and in `packages/create-okcms/src/templates/base/`. Do not add them to the other template folders: `init` always copies `base/` into the project. `base/README.md.hbs` is a project quickstart template, not a copy of the root `README.md`, so it is updated separately.

## Versioning and publishing (create-okcms)

- Any change to `packages/create-okcms` that needs to be published requires a **version bump** in `packages/create-okcms/package.json` **before** any `npm publish` or merge into `main`. npm rejects duplicate versions (e.g. republishing `2.0.0` when it already exists).
- Versions of all published packages must stay **always synchronized**: `packages/create-okcms/package.json`, `packages/cms/package.json`, `packages/cms/admin/package.json` and the root `package.json` must all have the same version.
- Never skip `sync-version`. Before publishing, run `bun run sync-version --write` at the root to align all versions, then commit and push to `main`.
- The `.github/workflows/publish.yml` workflow triggers automatically on `main` and publishes via OIDC (no need to log into npm locally). It runs `prepublishOnly` (`bun run build`) before publishing, generating the `dist/` automatically.
- The `bin/create-okcms.js` imports `../dist/index.js`. If `dist` does not exist in the published tarball, `bunx create-okcms` breaks with `ERR_MODULE_NOT_FOUND`. Always verify `dist` is included before publishing.

## Versioning Rules (MANDATORY)

| Type | When | Requirements |
|------|------|--------------|
| **Patch** | Bug fix | 1. Bug confirmed with failing test<br>2. Fix implemented<br>2. Regression test added (fails before, passes after)<br>4. `scripts/verify-release.sh` passes (full e2e: `bunx create-okcms test --skip-install && cd test && bun install && timeout 120 bun run dev:all`)<br>5. CHANGELOG entry with fix description + test commit hash |
| **Minor** | New feature | 1. Feature implemented with tests<br>2. All existing tests pass<br>3. `scripts/verify-release.sh` passes<br>4. CHANGELOG entry with feature description |
| **Major** | Breaking change | 1. Migration guide written (`MIGRATION.md` or docs)<br>2. All packages updated for breaking change<br>3. `scripts/verify-release.sh` passes<br>3. CHANGELOG entry with breaking changes + migration guide link |

## Release Verification Gate (MANDATORY)

**Before ANY version bump or PR merge to main:**

```bash
# MANDATORY - must pass before version bump or merge
./scripts/verify-release.sh
```

This script runs:
```bash
bunx create-okcms test-e2e --template=default --skip-install
cd test-e2e && bun install && timeout 180 bun run dev:all
```

**Requirements:**
- Must reach "server running" without migration errors
- Must create database tables successfully
- Must start dev server without errors
- Exit code 0

**CHANGELOG Rule:** No `Fixed X` entry without verified fix (test commit hash in log).
**CI Gate:** `verify-release.sh` runs in CI before merge to main.

## Tags and Releases on GitHub

- All tags and releases created on GitHub must have **title and description in English**.
- zip/tgz files attached to releases are generated automatically by GitHub; do not edit them manually.
- When creating or editing a release, write the `body` (release notes) in English, including the reason for the release and which packages were affected.
- **Never push directly to `main`.** Always create a release branch (e.g. `2.1.6`), push it, open a Pull Request, and merge via PR. The publish workflow runs on push to `main` only.
