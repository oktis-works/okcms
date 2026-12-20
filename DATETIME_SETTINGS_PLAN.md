# Date/Time Settings Decoupling — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make date/time presentation and interpretation fully configurable by the site administrator (WordPress-style `timezone`, `date_format`, `time_format`), independent of UI locale, browser timezone, server timezone and database timezone.

**Architecture:** A zero-dependency `datetime` engine (Intl-based, closed token set) lives in core and admin; settings already stored in the `options` table become the single source of truth and are read by a server helper and pushed into the admin engine via module configuration; all timestamps are stored and exchanged as UTC, converted to the configured IANA timezone only at the presentation edge.

**Tech Stack:** TypeScript, `Intl.DateTimeFormat` / `Intl.RelativeTimeFormat` (runtime), Drizzle ORM + node-postgres, Vitest, RTL (admin), shadcn/cmdk (timezone combobox).

**Spec:** This document (design + plan in one; there is no separate spec).

---

## Context — what exists today (audited 2026-12-20)

- **Settings already exist end to end, but nothing consumes them:**
  - `seed.ts:341-343` seeds `timezone` (`UTC`), `date_format` (`DD/MM/YYYY`), `time_format` (`HH:mm`) — with `visibility: 'admin'`.
  - `SettingsPage.tsx` (General tab, lines 226-262) already edits all three via `PATCH /api/v1/settings/bulk`.
  - `useSettings.tsx` `SettingsProvider` (global, `main.tsx:70`) already defines the same keys/defaults, but fetches **`GET /api/v1/settings/groups/public`** — which returns only `visibility = 'public'` rows. The trio is seeded `'admin'`, so the global provider never sees it.
  - No formatter anywhere reads these settings. `admin/src/lib/utils.ts` `formatDate/formatDateTime/formatRelativeTime` take a static locale default (`'en'` as of commit `6dc979a`).
- **Storage audit (ran against a live DB with `process.env.TZ=America/Sao_Paulo`):**
  - node-postgres serializes JS `Date` as UTC epoch — round-trip was exact (`epoch igual? true`). JS writes are already TZ-independent.
  - `defaultNow()` returned UTC **only because the Postgres session TimeZone is `UTC`** (image default). A deployment with a non-UTC DB session would shift every `defaultNow()` value. No `SET TIME ZONE` exists anywhere (`packages/cms/src/server/db/index.ts` pool has no connect hook; no `TZ` in Dockerfile/compose).
- **Live bugs from naive handling (browser/server tz leakage):**
  - `PublishScheduler.tsx:189` — `min={new Date().toISOString().slice(0, 16)}` mixes a **UTC wall time** into a `datetime-local` input that users read as **local wall time**.
  - `PublishScheduler.tsx:39` — default schedule date built from browser-local `new Date()`.
  - `APIKeysPage.tsx:139-141` — `datetime-local` value sent raw; the server parses it with `new Date(naive)` = **server timezone** interpretation.
  - `admin/src/lib/utils.ts` formats via `Intl.DateTimeFormat(locale)` **without `timeZone`** → renders in the *viewer's device* timezone, not the configured one.
- **Conventions that constrain the design:**
  - Admin does not depend on `@oktis-works/okcms`; shared helpers are duplicated per package (`admin/src/lib/utils.ts` is a local copy of core utils). Follow that pattern.
  - `date-fns@4` exists in admin only, and its tokens are lowercase (`dd/MM/yyyy`) — the seeded presets are `DD/MM/YYYY` / `MM/DD/YYYY` / `YYYY-MM-DD` / `HH:mm` / `hh:mm a` (dayjs/moment dialect). The token dialect is a **closed set of 5 presets**.
  - `cmdk` + `popover` are installed; `components/ui/command.tsx` does not exist yet.
  - Server does no date formatting at all (no `toLocale*` in `src/server`); scheduling compares epochs (`scheduling.ts:139,204`) — safe once input conversion is UTC-explicit.
  - Drizzle journal lesson (0002): **data migrations must be registered in `drizzle/meta/_journal.json` or they never run.**

## Goals

1. Admin dates render in the **configured timezone** and **configured format**, regardless of device/browser locale and timezone.
2. Every `datetime-local` input converts **configured-tz wall time ⇄ UTC instant** at the edges; the server interprets naive strings in the configured timezone, never in the server's.
3. DB storage invariant: **all timestamps are UTC**, pinned by test and by `SET TIME ZONE 'UTC'` on every pool connection.
4. The settings trio is readable by the global `SettingsProvider` (visibility fix) and by the server (options reader with defaults).
5. Settings UI gains a searchable timezone list and a live preview.

## Non-goals (explicit)

- Public site / SSR themes / `packages/cms/src/lib/utils.ts` (core copy) stay as-is — phase 2.
- Email templates do no date formatting today — nothing to change.
- `formatRelativeTime` wording keeps using `Intl.RelativeTimeFormat(undefined)` (browser language): relative wording is *language*, not date settings. Documented, not changed.
- Custom (free-text) date format input — presets only, like today.
- Changing stored timestamps or reinterpreting historical rows — storage is already UTC.

## Approaches considered

| # | Approach | Trade-offs | Verdict |
|---|----------|-----------|---------|
| **A** | **Zero-dep Intl engine, closed token set.** `Intl.DateTimeFormat` with explicit `timeZone` + `formatToParts` for rendering; two-pass offset lookup for naive→UTC. Tokens limited to the 5 seeded presets (`YYYY MM DD HH hh mm a`). | No new dependency (house rule: never add a dep for code we can own); DST handled by ICU; ~150 lines with tests. Only supports the preset tokens — exactly what settings offer. | **Chosen.** |
| B | `dayjs` + `customParseFormat` + `timezone` plugins | Preset dialect matches dayjs natively; battle-tested DST. Costs a new dependency in two packages, and a second date lib next to `date-fns` in admin. | Rejected: dep for a closed token set we can own. |
| C | `date-fns` + `date-fns-tz` (admin already has date-fns) | Reuses installed dep, but tokens are lowercase (`dd/MM/yyyy`) ≠ seeded presets → would have to migrate preset values; new dep still needed in core. | Rejected. |
| D | Format at write time / store pre-formatted strings | Presentation leaks into storage; a timezone change cannot re-render history; breaks API consumers. | Rejected outright. |

## Global constraints

- All code, comments, tests and hardcoded copy in **English** (AGENTS.md). New user-facing strings go through `t()` keys with literal defaults (dogfoods `i18n:extract`), never hardcoded UI copy.
- **No new runtime dependencies.**
- **Timezone/date format are completely isolated from locale/translate.** Nothing in the datetime engine, the settings reader, `parseDateTimeInput`, the scheduling module or the datetime settings UI may read `useTranslation`, locale state or translation catalogs; the trio is read only from the `options` table. Conversely, switching UI language never changes the timezone or date formats. Scheduling is not a localization concern.
- Timestamps cross every boundary (DB, API, job queue) as **UTC**; conversion happens only at presentation/input edges.
- Supported presets are the closed token set `YYYY`, `MM`, `DD`, `HH`, `hh`, `mm`, `a` (+ literal separators `/ - : space ,`). Unknown tokens must not crash rendering: fall back to `DEFAULT_DATETIME_SETTINGS.dateFormat` with a `console.warn`.
- Timezone values are IANA names validated via `Intl.DateTimeFormat(undefined, { timeZone })` in a try/catch; invalid → UTC.
- DST conventions (pinned by tests, Temporal-`compatible` semantics): **gap** (spring forward) → interpret with the pre-transition offset, landing after the gap; **ambiguity** (fall back) → pre-transition offset (first occurrence).
- Drizzle data migrations must be registered in `drizzle/meta/_journal.json` **with a mirrored snapshot** (0002 lesson) — enforced by a permanent test (Task 4).
- Release process: work on a release branch, CHANGELOG entry, `bun run sync-docs` when `API.md` changes, `bun run typecheck`, full test suites, `verify-release.sh` gate in CI, `graphify update .` after code changes.

## Review Focus

Failure modes the spec implies but no happy-path test catches — each is pinned by the named test in the owning task:

1. **DST transitions in the configured timezone** — a naive wall time in the spring-forward gap or fall-back overlap must resolve to a deterministic instant, not NaN or a silent +1h shift. → `datetime.test.ts`: `resolves a spring-forward gap deterministically`, `resolves a fall-back ambiguity to the first occurrence`.
2. **Non-UTC database session** — `defaultNow()` would store local wall time on such a deployment, corrupting the UTC invariant for every default timestamp. → `timestamp-utc.test.ts`: `defaultNow() returns a UTC instant` (gated on a connectivity probe — `vitest.setup.ts` stubs `DATABASE_URL` for every file and CI has no Postgres, so an env-var check would never skip; the pool fix makes the test pass on any reachable DB regardless of server config).
3. **Viewer device timezone leaking into rendering** — any `Intl.DateTimeFormat` call without explicit `timeZone` silently uses the browser's zone. → `datetime.test.ts`: `renders in the configured timezone, not the runtime timezone` (asserts an exact string for a fixed epoch under `TZ`-independent conditions).
4. **Settings rows missing or unreadable** — unseeded DB, migrated-but-unseeded DB, or a hand-edited invalid value (bad timezone, corrupted pattern) must degrade to defaults on both server and client instead of throwing on every page. → `datetime-settings.test.ts`: `falls back to defaults when rows are absent or invalid`; `datetime.test.ts`: `falls back to the default pattern on unsupported tokens`.
5. **Timezone change after data entry** — changing `timezone` must re-render existing stored instants correctly (UTC storage is zone-independent) and must not shift the stored values. → `datetime.test.ts`: `the same instant renders in different wall times per configured timezone`; plus the round-trip in `zonedWallTimeToUtc`/`utcToZonedWallTime` (`round-trips wall time through UTC for each preset timezone`).

---

## File structure

| File | Responsibility |
|------|----------------|
| Create: `packages/cms/src/lib/datetime.ts` | Core engine: `DateTimeSettings`, defaults, pattern formatting, wall⇄UTC conversion. No DB imports (pure). |
| Create: `packages/cms/src/lib/datetime.test.ts` | Engine tests (runs in CI, no DB). |
| Create: `packages/cms/src/server/utils/datetime-settings.ts` | Server reader: `getDateTimeSettings()` (options rows + defaults), `parseDateTimeInput()` (incoming string → UTC `Date`). |
| Create: `packages/cms/src/server/utils/datetime-settings.test.ts` | Reader/parser tests (mocked db rows / pure parse branches). |
| Create: `packages/cms/src/server/db/timestamp-utc.test.ts` | UTC storage regression pin (gated on DB connectivity probe — CI has no Postgres). |
| Create: `packages/cms/src/server/db/drizzle-journal.test.ts` | Every `drizzle/*.sql` has a journal entry (and vice versa). |
| Modify: `packages/cms/src/server/db/index.ts` | `pool.on('connect')` → `SET TIME ZONE 'UTC'`. |
| Create: `packages/cms/admin/src/lib/datetime.ts` | Admin copy of the engine + `configureDateTime()` / `getDateTimeSettings()` module state (admin never imports core — house convention). |
| Create: `packages/cms/admin/src/lib/datetime.test.ts` | Admin engine + configuration tests. |
| Modify: `packages/cms/admin/src/lib/utils.ts` | `formatDate/formatDateTime/formatRelativeTime` delegate to the configured engine; static `locale` parameter removed. |
| Modify: `packages/cms/admin/src/hooks/useSettings.tsx` | `SettingsProvider` pushes the trio into `configureDateTime()` whenever settings change. |
| Modify: `packages/cms/src/scripts/seed.ts` | Trio visibility `'admin'` → `'public'`. |
| Create: `packages/cms/drizzle/0003_settings_datetime_visibility.sql` + meta entries | Flip existing rows to `visibility = 'public'`; register in journal + snapshot. |
| Modify: `packages/cms/src/server/modules/scheduling.ts`, `packages/cms/src/server/routes` for API keys | Incoming datetime strings via `parseDateTimeInput()`. |
| Modify: `packages/cms/admin/src/components/scheduler/PublishScheduler.tsx` | Wall⇄UTC at the inputs; fix `min`/default-date bugs. |
| Modify: `packages/cms/admin/src/pages/api-keys/APIKeysPage.tsx` | Expiry input converts to UTC ISO before send. |
| Create: `packages/cms/admin/src/components/ui/command.tsx` | shadcn Command (cmdk already installed) for the timezone combobox. |
| Create: `packages/cms/admin/src/components/settings/TimezoneCombobox.tsx` | Searchable timezone picker over `Intl.supportedValuesOf('timeZone')`. |
| Modify: `packages/cms/admin/src/pages/settings/SettingsPage.tsx` | Timezone combobox + live preview line under the trio. |
| Modify: `API.md`, `CHANGELOG.md` | Document the trio (now public), the UTC contract, and the change. |

---

## Tasks

### Task 1: Pin the UTC storage invariant

**Files:**
- Create: `packages/cms/src/server/db/timestamp-utc.test.ts`
- Modify: `packages/cms/src/server/db/index.ts`

**Interfaces:**
- Produces: pool connect hook `SET TIME ZONE 'UTC'` (Task 5's reader relies on `defaultNow()` being UTC; nothing else consumes this test).

- [ ] **Step 1: Write the failing/locking test**

```ts
// timestamp-utc.test.ts — gated on DB reachability, not on DATABASE_URL:
// vitest.setup.ts stubs DATABASE_URL to okcms_test unconditionally and CI has
// no Postgres, so an env-var check never skips. Probe the connection instead.
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
let dbUp = false;
beforeAll(async () => {
  try { await db.connect(); dbUp = true; } catch { dbUp = false; }
});
afterAll(async () => { if (dbUp) await db.end(); });

describe('timestamp storage', () => {
  it('round-trips a JS Date as the same UTC instant', async (ctx) => {
    if (!dbUp) return ctx.skip(); // CI has no Postgres; runs on dev machines + any job with a DB
    const known = new Date('2026-06-15T12:00:00.000Z');
    // insert into options with explicit createdAt = known; read back
    expect(readback.getTime()).toBe(known.getTime());
  });
  it('defaultNow() returns a UTC instant', async (ctx) => {
    if (!dbUp) return ctx.skip();
    // insert without createdAt; read back; assert |readback - Date.now()| < 10_000
    // and readback.toISOString() ends with 'Z' with '+00:00' offset semantics
  });
});
```

- [ ] **Step 2: Run against the local DB and record the result**

Run: `DATABASE_URL=postgresql://... bunx vitest run src/server/db/timestamp-utc.test.ts`
Expected: PASS on this machine (audited 2026-12-20: JS round-trip exact; `defaultNow()` UTC because session TZ is UTC).

- [ ] **Step 3: Make the test pass on any DB deployment**

In `packages/cms/src/server/db/index.ts`, after pool creation: `pool.on('connect', (client) => { void client.query("SET TIME ZONE 'UTC'"); });`
This is the fix that removes the DB-session dependency; without it the second test fails on a non-UTC Postgres.

- [ ] **Step 4: Re-run the test**

Run: `DATABASE_URL=... bunx vitest run src/server/db/timestamp-utc.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cms/src/server/db/timestamp-utc.test.ts packages/cms/src/server/db/index.ts
git commit -m "pin UTC timestamp storage and force UTC session timezone"
```

### Task 2: Core datetime engine

**Files:**
- Create: `packages/cms/src/lib/datetime.ts`
- Create: `packages/cms/src/lib/datetime.test.ts`

**Interfaces:**
- Produces (consumed by Tasks 3, 5, and mirrored by the admin copy):

```ts
export interface DateTimeSettings { timezone: string; dateFormat: string; timeFormat: string; }
export const DEFAULT_DATETIME_SETTINGS: DateTimeSettings; // { timezone: 'UTC', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm' }
export function formatDatePattern(date: Date | string, pattern: string, timeZone: string): string;
export function formatDate(date: Date | string, settings?: DateTimeSettings): string;      // dateFormat only
export function formatTime(date: Date | string, settings?: DateTimeSettings): string;      // timeFormat only
export function formatDateTime(date: Date | string, settings?: DateTimeSettings): string;  // date + ' ' + time
export function zonedWallTimeToUtc(wallTime: string, timeZone: string): Date;   // 'YYYY-MM-DDTHH:mm' (datetime-local value) → instant
export function utcToZonedWallTime(date: Date | string, timeZone: string): string;          // instant → 'YYYY-MM-DDTHH:mm'
```

- [ ] **Step 1: Write the failing tests** (`packages/cms/src/lib/datetime.test.ts`)

Pin exact strings (fixed epochs, explicit zones):
- `renders presets for a fixed instant`: `formatDateTime('2026-06-15T12:00:00Z', { timezone: 'UTC', dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm' })` → `'2026-06-15 12:00'`; same instant with `{ timezone: 'America/Sao_Paulo', dateFormat: 'DD/MM/YYYY', timeFormat: 'hh:mm a' }` → `'15/06/2026 09:00 AM'`.
- `renders in the configured timezone, not the runtime timezone`: assert the São Paulo string above equals `'15/06/2026 09:00 AM'` regardless of `process.env.TZ` (engine must pass `timeZone` explicitly to every `Intl` call).
- `the same instant renders in different wall times per configured timezone`: `2026-01-01T02:00:00Z` → UTC `'2026-01-01'`, `Pacific/Kiritimati` (`UTC+14`) → `'2026-01-01 16:00'`, `Pacific/Midway` (`UTC-11`) → `'2025-12-31 15:00'` (date rolls back across the date line).
- `round-trips wall time through UTC for each preset timezone`: for `['UTC','America/Sao_Paulo','America/New_York','Europe/London','Asia/Kathmandu']` and wall times `['2026-06-15T09:30','2026-12-31T23:59','2026-01-01T00:00']`: `utcToZonedWallTime(zonedWallTimeToUtc(w, tz), tz) === w`.
- `resolves a spring-forward gap deterministically`: `zonedWallTimeToUtc('2026-03-08T02:30', 'America/New_York')` → `'2026-03-08T07:30:00.000Z'` (pre-transition offset `-05:00` applied → lands at 03:30 EDT).
- `resolves a fall-back ambiguity to the first occurrence`: `zonedWallTimeToUtc('2026-11-01T01:30', 'America/New_York')` → `'2026-11-01T05:30:00.000Z'` (pre-transition offset `-04:00`, first occurrence).
- `falls back to the default pattern on unsupported tokens`: `formatDatePattern(d, 'DD.MM.YYYY o''clock', tz)` → same output as `DEFAULT dateFormat`, `console.warn` called.
- `rejects an invalid timezone by falling back to UTC`: `formatDate(d, { timezone: 'Mars/Olympus', ... })` renders as UTC.
- `zonedWallTimeToUtc rejects malformed input`: `expect(() => zonedWallTimeToUtc('not-a-date', 'UTC')).toThrow()`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/cms && bunx vitest run src/lib/datetime.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement `packages/cms/src/lib/datetime.ts`**

Approach notes the tests do not determine:
- Rendering: one `Intl.DateTimeFormat('en', { timeZone, year/month/day/hour/minute '2-digit', hourCycle: 'h23' }).formatToParts(date)` call; substitute parts into the pattern token-by-token (`a` derived from hour ≥ 12 → `PM`/`AM`). Never call `Intl` without `timeZone`.
- Naive→UTC (single pass; **the pinned DST tests are authoritative — do not "fix" a test to match this note**): parse `YYYY-MM-DDTHH:mm` → `guess = Date.UTC(...)`; `offset(instant) = Date.UTC(partsOf(instant in tz)) - instant`; return `guess - offset(guess)`.
  - Gap (`2026-03-08T02:30` NY): `offset(guess) = -05:00` (pre-transition) → `07:30Z`, the pinned expectation.
  - Ambiguity (`2026-11-01T01:30` NY): `offset(guess) = -04:00` (pre-transition, first occurrence) → `05:30Z`, the pinned expectation.
  - Do **not** add a second pass that recomputes `offset(utc)` and re-applies it when it differs: that would produce `06:30Z` for the gap case (Temporal-`earlier` semantics) and fail the pinned test.
- UTC→wall: `formatToParts` in `timeZone`, reassemble `YYYY-MM-DDTHH:mm`.
- Pattern validation: `/[^YMDHhmas]/` letters other than the token set → warn + use default dateFormat; same for timeFormat.

- [ ] **Step 4: Run tests to verify they pass** → PASS (all).
- [ ] **Step 5: Commit** — `git add packages/cms/src/lib/datetime.ts packages/cms/src/lib/datetime.test.ts && git commit -m "add core datetime engine with timezone-aware formatting"`.

### Task 2b: Widen `t()` signature + runtime default fallback (prerequisite for Task 9)

**Files:**
- Modify: `packages/cms/admin/src/hooks/useTranslation.ts` (line 11: `t` type; line 22-25 bound `translate`)
- Modify: `packages/cms/admin/src/hooks/translation-context.tsx` (line 161: base `t` implementation)
- Test: `packages/cms/admin/src/hooks/translation-context.test.ts` (new, or extend existing)

**Interfaces:**
- Consumes: nothing new.
- Produces: `t(key, params?)` where `params` can be `Record<string, string | number>` **or** a `string` default literal. When `params` is a string and the key is missing, return that string instead of `key`. Typecheck must accept `t('cms.settings.datetimePreview', 'Preview')`.

**Why:** The approved i18n item 2 (`t(key,'Default')`) only has the extractor half (reads literal defaults from code). The runtime hook half doesn't exist: `useTranslation.ts:11` types `params` as `Record<string, string | number>`, so passing a literal default string is TS2345. Task 9's preview line (`t('cms.settings.datetimePreview', 'Preview')`) fails typecheck without this.

- [ ] **Step 1: Write the failing test**

```ts
it('t accepts a literal default string', () => {
  // key missing from catalog
  expect(t('cms.settings.missingKey', 'Fallback text')).toBe('Fallback text');
  // key present: translation wins over default
  expect(t('cms.settings.title', 'Fallback')).toBe(existingTranslation);
});
```

- [ ] **Step 2: Run to verify FAIL** → `cd packages/cms/admin && bunx vitest run src/hooks/translation-context.test.ts` (TS2345 on the literal-default call, plus runtime returns `key` not the default).

- [ ] **Step 3: Implement**
  - `translation-context.tsx` line 161: `t(key: string, params?: Record<string, string | number> | string)`. If `params` is a string, treat it as `defaultValue`; when `raw === undefined`, return `defaultValue ?? key`.
  - `useTranslation.ts` line 11: widen `t`'s `params` type to `Record<string, string | number> | string`; line 22-25 bound `translate` passes it through unchanged.

- [ ] **Step 4: Run to verify PASS** → test passes + `bun run typecheck` stays green (no caller breaks; existing callers pass objects only).

- [ ] **Step 5: Commit** — `widen t() to accept a literal default string (i18n item 2 runtime half)`.

### Task 3: Admin datetime engine (local copy + configuration)

**Files:**
- Create: `packages/cms/admin/src/lib/datetime.ts`
- Create: `packages/cms/admin/src/lib/datetime.test.ts`

**Interfaces:**
- Consumes: the algorithm spec of Task 2 (admin cannot import core — copy the file, house convention, same as `lib/utils.ts`).
- Produces (Tasks 6, 7, 9 depend on these):

```ts
export interface DateTimeSettings { timezone: string; dateFormat: string; timeFormat: string; }
export const DEFAULT_DATETIME_SETTINGS: DateTimeSettings;
export function configureDateTime(settings: Partial<DateTimeSettings>): void; // validates; ignores non-strings/invalid tz; warns on bad pattern
export function getDateTimeSettings(): DateTimeSettings;                      // sync, current configuration
export function formatDate(date: Date | string, settings?: DateTimeSettings): string;
export function formatTime(date: Date | string, settings?: DateTimeSettings): string;
export function formatDateTime(date: Date | string, settings?: DateTimeSettings): string;
export function zonedWallTimeToUtc(wallTime: string, timeZone: string): Date;
export function utcToZonedWallTime(date: Date | string, timeZone: string): string;
```

- [ ] **Step 1: Write the failing tests** — the Task 2 suite (copy, adjust imports) **plus**:
  - `configureDateTime updates subsequent renders`: default renders `'15/06/2026'`-style DD/MM/YYYY; after `configureDateTime({ timezone: 'America/New_York', dateFormat: 'MM/DD/YYYY' })` the same instant renders `MM/DD/YYYY` in New York wall time.
  - `configureDateTime ignores invalid values`: `configureDateTime({ timezone: 'Nope/Nope', dateFormat: 42 as unknown as string })` keeps the previous valid configuration.
- [ ] **Step 2: Run to verify FAIL** → `cd packages/cms/admin && bunx vitest run src/lib/datetime.test.ts`.
- [ ] **Step 3: Implement** — copy the Task 2 engine + module-level `let configured = DEFAULT_DATETIME_SETTINGS` behind `configureDateTime`/`getDateTimeSettings`.
- [ ] **Step 4: Run to verify PASS.**
- [ ] **Step 5: Commit** — `add admin datetime engine with runtime configuration`.

### Task 4: Make the settings trio publicly readable (seed + migration + journal guard)

**Files:**
- Modify: `packages/cms/src/scripts/seed.ts` (lines 341-343: `visibility: 'admin'` → `'public'` for `timezone`, `date_format`, `time_format`)
- Create: `packages/cms/drizzle/0003_settings_datetime_visibility.sql`
- Create: `packages/cms/drizzle/meta/0003_snapshot.json` + register `0003` in `drizzle/meta/_journal.json`
- Create: `packages/cms/src/server/db/drizzle-journal.test.ts`

**Interfaces:**
- Produces: the trio served by `GET /api/v1/settings/groups/public` (Task 6's `SettingsProvider` path) on fresh **and** existing databases.

- [ ] **Step 1: Write the failing journal test**

```ts
// drizzle-journal.test.ts — fs only, runs in CI
it('registers every migration file in the journal', () => {
  const files = readdirSync('drizzle').filter((f) => f.endsWith('.sql')).map((f) => f.replace(/\.sql$/, ''));
  const tags = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf-8')).entries.map((e) => e.tag);
  expect([...files].sort()).toEqual([...tags].sort());
});
```

- [ ] **Step 2: Run to verify FAIL** — currently passes only because 0002 was fixed; keep it as the permanent guard, then create `0003` **without** registering it and watch it FAIL (proves the guard bites).

- [ ] **Step 3: Create the migration + register it**

`0003_settings_datetime_visibility.sql`:
```sql
-- Serve the datetime settings to the global admin settings provider.
UPDATE "options" SET "visibility" = 'public'
WHERE "option_key" IN ('timezone', 'date_format', 'time_format');
```
Register in `_journal.json` (`idx: 3`, `tag: '0003_settings_datetime_visibility'`, `version: '7'`, `breakpoints: true`) and add `0003_snapshot.json` mirroring `0002_snapshot.json` with a new `id`/`prevId` chain (schema unchanged). Then flip the seed lines to `visibility: 'public'`.

- [ ] **Step 4: Run journal test → PASS; run migration locally**

Run: `bun run migrate` (in `packages/cms`) → applies 0003; verify: `select option_key, "group", visibility from options where option_key in ('timezone','date_format','time_format')` shows `public` on an already-seeded DB.

- [ ] **Step 5: Commit** — `serve datetime settings publicly and guard drizzle journal registration`.

### Task 5: Server settings reader and input parser

**Files:**
- Create: `packages/cms/src/server/utils/datetime-settings.ts`
- Create: `packages/cms/src/server/utils/datetime-settings.test.ts`

**Interfaces:**
- Consumes: `DateTimeSettings` / `DEFAULT_DATETIME_SETTINGS` / `zonedWallTimeToUtc` from Task 2 (`../../lib/datetime`).
- Produces (Task 8 depends on these):

```ts
export async function getDateTimeSettings(): Promise<DateTimeSettings>;
// reads the three option rows, validates (string tz via Intl try/catch, string patterns),
// merges over DEFAULT_DATETIME_SETTINGS. Never throws.

export async function parseDateTimeInput(value: string): Promise<Date>;
// 'YYYY-MM-DDTHH:mm' (no offset) → zonedWallTimeToUtc with configured timezone
// value with 'Z' or ±hh:mm offset → new Date(value) as-is
// anything else → throws Error('Invalid datetime input: ...')
```

- [ ] **Step 1: Write the failing tests**
  - `reads the trio from the options table` (mock db select returning rows) → returns stored values.
  - `falls back to defaults when rows are absent or invalid` (empty rows; `timezone: 'Mars/X'`; `date_format: 123`) → `DEFAULT_DATETIME_SETTINGS` (per-field fallback, valid fields kept).
  - `parseDateTimeInput interprets naive values in the configured timezone` (configured `America/Sao_Paulo`, input `'2026-06-15T09:30'` → `'2026-06-15T12:30:00.000Z'`).
  - `parseDateTimeInput passes explicit offsets through` (`'2026-06-15T09:30:00Z'` → same instant; `'2026-06-15T09:30:00+02:00'` → `07:30Z`).
  - `parseDateTimeInput rejects garbage` (`'yesterday'`, `''`) → throws.
- [ ] **Step 2: Run to verify FAIL** → `cd packages/cms && bunx vitest run src/server/utils/datetime-settings.test.ts`.
- [ ] **Step 3: Implement** the two functions (db read via `db.select(...).from(options).where(inArray(optionKey, [...]))`; merge per field).
- [ ] **Step 4: Run to verify PASS.**
- [ ] **Step 5: Commit** — `add server datetime settings reader and input parser`.

### Task 6: Wire admin rendering to the configured settings

**Files:**
- Modify: `packages/cms/admin/src/lib/utils.ts`
- Modify: `packages/cms/admin/src/hooks/useSettings.tsx`
- Test: existing `admin` suites + `src/lib/datetime.test.ts` (configuration path)

**Interfaces:**
- Consumes: `configureDateTime`, `formatDate as engineFormatDate`, `formatDateTime as engineFormatDateTime`, `getDateTimeSettings` from Task 3.
- Produces: new signatures for the whole admin codebase — `formatDate(date: string | Date): string`, `formatDateTime(date: string | Date): string`, `formatRelativeTime(date: string | Date): string` (**static `locale` parameter removed** — the only two-arg callers were the fixed `PublishScheduler` calls from commit `6dc979a`, now single-arg).

- [ ] **Step 1: Write the failing test**

```ts
// utils.date.test.ts (admin)
it('formats dates with the configured timezone and pattern', () => {
  configureDateTime({ timezone: 'America/Sao_Paulo', dateFormat: 'DD/MM/YYYY', timeFormat: 'HH:mm' });
  expect(formatDateTime('2026-06-15T12:00:00Z')).toBe('15/06/2026 09:00');
  configureDateTime(DEFAULT_DATETIME_SETTINGS); // reset
});
```

- [ ] **Step 2: Run to verify FAIL** (`bunx vitest run src/lib/utils.date.test.ts` in admin).
- [ ] **Step 3: Implement**
  - `utils.ts`: the three functions delegate to the engine with `getDateTimeSettings()`; `formatRelativeTime` keeps `Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })` for the <7 days branch and delegates the ≥7 days branch to `formatDate`.
  - `useSettings.tsx`: add `useEffect(() => { const { timezone, date_format, time_format } = settings; if (typeof timezone === 'string' && typeof date_format === 'string' && typeof time_format === 'string') configureDateTime({ timezone, dateFormat: date_format, timeFormat: time_format }) }, [settings])` — string-check each value (provider merges server rows over `DEFAULT_SETTINGS`, so this covers missing rows).
  - `SettingsPage.tsx`: `onSuccess` of `saveMutation` calls `refreshSettings()` from `useSettings()` (import it) so the global provider re-fetches and pushes the new trio into `configureDateTime` immediately after save — the configured timezone is live without a page reload (closes the "stale until reload" gap).

- [ ] **Step 4: Run to verify PASS + full admin suite** — `bun run --cwd packages/cms/admin test` (must stay green; call sites were already single-arg) and `typecheck`.
- [ ] **Step 5: Commit** — `render admin dates from the configured timezone and formats; refresh provider on settings save`.

### Task 7: Fix naive datetime inputs in the admin

**Files:**
- Modify: `packages/cms/admin/src/components/scheduler/PublishScheduler.tsx`
- Modify: `packages/cms/admin/src/pages/api-keys/APIKeysPage.tsx`
- Test: `PublishScheduler.test.tsx` (new, RTL — pattern: `PluginPageRouter.test.tsx`)

**Interfaces:**
- Consumes: `zonedWallTimeToUtc`, `utcToZonedWallTime`, `getDateTimeSettings` (Task 3).
- Produces: the wire contract for Task 8 — **the admin sends UTC ISO strings** (`toISOString()`), never naive `datetime-local` values.

- [ ] **Step 1: Write the failing tests**
  - RTL: render `PublishScheduler` with `configureDateTime({ timezone: 'America/Sao_Paulo', ... })`; a schedule stored at `'2026-06-15T12:00:00.000Z'` displays its datetime input as `'2026-06-15T09:30'`-style wall time (exact value for a pinned instant) — fails today because the input shows UTC/browser-local slices.
  - Unit-ish assertions inside the same file: the `min` attribute equals `utcToZonedWallTime(new Date(), tz)`-shaped wall time (not `toISOString().slice(0,16)`); the default schedule date is built in the configured zone; the payload sent on save starts with the UTC ISO of the chosen wall time (spy on the mutation/fetch).
  - `APIKeysPage`: expiry input change `'2026-12-31T23:59'` with configured `America/Sao_Paulo` → submitted value `'2027-01-01T02:59:00.000Z'`.
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement**
  - `PublishScheduler.tsx:189` → `min={utcToZonedWallTime(new Date(), getDateTimeSettings().timezone)}`.
  - `PublishScheduler.tsx:39` default date → wall time of now in the configured zone.
  - Displayed `datetime-local` values → `utcToZonedWallTime(...)`; on save → `zonedWallTimeToUtc(value, tz).toISOString()`.
  - `APIKeysPage.tsx` same pattern for `formData.expiresAt` before submit.
- [ ] **Step 4: Run to verify PASS + full admin suite.**
- [ ] **Step 5: Commit** — `convert scheduler and api-key datetime inputs through the configured timezone`.

### Task 8: Server accepts UTC ISO or configured-tz naive input

**Files:**
- Modify: `packages/cms/src/server/modules/scheduling.ts` (create/update handlers that accept `scheduledAt`)
- Modify: the API-keys server route that accepts `expiresAt` (locate via `grep -rn "expiresAt" packages/cms/src/server --include="*.ts"`)
- Test: handler-level tests alongside the modules (follow existing module test patterns)

**Interfaces:**
- Consumes: `parseDateTimeInput` (Task 5).
- Produces: unchanged external contract — stored values are UTC `Date`s; both `2026-06-15T09:30:00Z` and naive `2026-06-15T09:30` are accepted.

**Critical detail verified against the code:** `z.string().datetime()` (used for `scheduledAt` at `scheduling.ts:23` and `expiresAt` at `api-keys.ts:18`) rejects naive `'2026-06-15T09:30'` **and** offset `'2026-06-15T09:30:00+02:00'` — only `Z`-suffixed strings pass. So today naive input never reaches `new Date()`; it 400s before the handler. Task 8 must therefore **relax the zod schemas** (accept `Z` + offsets + naive strings and defer the real validation to `parseDateTimeInput`), not just swap `new Date()`.

- [ ] **Step 1: Write the failing tests**
  - `interprets naive scheduledAt in the configured timezone`: handler receives `'2026-06-15T09:30'` with settings `America/Sao_Paulo` → stored epoch `2026-06-15T12:30:00.000Z`.
  - `passes explicit offsets through unchanged`.
  - `rejects unparseable datetimes with a 400` (zod/handler error path).
  - `1b: accepts recurrence.endDate as YYYY-MM-DD` (date-picker input) → normalized to UTC midnight at configured timezone → stored epoch; no recurrence expansion (recurrence storage stays JSON-only).
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement**
  - Relax `scheduledAt` / `expiresAt` / `recurrence.endDate` zod schemas: `z.string().refine(v => /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?)?$/.test(v), ...)` then `transform` → `await parseDateTimeInput(v)` (throws on garbage → zod 400 path).
  - Replace `new Date(data.scheduledAt)` / `new Date(data.expiresAt)` with `await parseDateTimeInput(...)`.
  - Mirror the schema change in the hand-maintained `openapi-generated.ts` (`ScheduleRequest`, `ApiKeyCreateRequest`) so docs stay in sync with live routes.
- [ ] **Step 4: Run to verify PASS + full cms suite.**
- [ ] **Step 5: Commit** — `accept naive and offset datetimes at the server, interpreted in the configured timezone`.

### Task 9: Settings UI — searchable timezone list and live preview

**Files:**
- Create: `packages/cms/admin/src/components/ui/command.tsx` (shadcn standard, `cmdk` installed)
- Create: `packages/cms/admin/src/components/settings/TimezoneCombobox.tsx`
- Modify: `packages/cms/admin/src/pages/settings/SettingsPage.tsx` (General tab, replace the 4-item timezone `Select`, add preview line under the trio)
- Test: `TimezoneCombobox.test.tsx` (RTL) + preview assertion in `SettingsPage` test if one exists (else fold into the combobox test file)

**Interfaces:**
- Consumes: engine `formatDateTime` from Task 3 (preview renders with the **unsaved** form values).
- Produces: no new API; `Intl.supportedValuesOf('timeZone')` values in IANA form (same shape the trio already stores).

- [ ] **Step 1: Write the failing tests**
  - `filters timezones as you type`: render with `onChange` spy; type `'sao'`; list narrows to entries containing `'America/Sao_Paulo'`; `'UTC'` always offered first.
  - `selects a timezone`: click `America/New_York` → `onChange('America/New_York')`.
  - `previews the unsaved settings`: in `SettingsPage` (or a focused render of the preview block), set `date_format` to `YYYY-MM-DD` in the form → preview text switches pattern without saving (assert exact pinned string for a mocked fixed clock or assert pattern change only).
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement**
  - `command.tsx`: shadcn Command (input + list + empty state), no new dependency.
  - `TimezoneCombobox`: `Popover` + `Command`; options = `['UTC', ...Intl.supportedValuesOf('timeZone')]` sorted, filtered case-insensitively; controlled `value`/`onChange`.
  - `SettingsPage`: swap the timezone `Select` for the combobox; add preview line: `{t('cms.settings.datetimePreview', 'Preview')}: {formatDateTime(previewInstant, draftSettings)}` using the form's current (unsaved) trio values.
  - New keys with literal defaults (dogfoods `i18n:extract`): `t('cms.settings.timezoneSearch', 'Search timezones')`, `t('cms.settings.datetimePreview', 'Preview')`; run `bun run i18n:extract` so the keys land in `locale_strings` (`en`), and `bun run i18n:validate --namespace cms` must stay exit 0.
- [ ] **Step 4: Run to verify PASS + full admin suite + validate.**
- [ ] **Step 5: Commit** — `add searchable timezone picker and live datetime preview`.

### Task 10: Docs, changelog and release gates

**Files:**
- Modify: `API.md` (settings trio now `visibility = 'public'`; date/time values on the wire are UTC ISO 8601; naive strings are interpreted in the configured `timezone`), `CHANGELOG.md` (new `### Added`/`### Changed` entries under the current version)

**Interfaces:**
- Consumes: all previous tasks.

- [ ] **Step 1: Update `API.md`** and run `bun run sync-docs` (API.md is synced into the scaffold template), then `bun run sync-docs:check` → exit 0.
- [ ] **Step 2: CHANGELOG entries** covering: engine, settings wiring/visibility, UTC pin, input conversions, combobox + preview.
- [ ] **Step 3: Full verification**

```bash
bun run typecheck                      # cms + admin + create-okcms
bun run --cwd packages/cms test        # full suite
bun run --cwd packages/cms/admin test  # full suite
bun run i18n:validate --namespace cms  # exit 0
bash -n scripts/verify-release.sh
graphify update .
```

- [ ] **Step 4: Commit and push to the release branch** (never `main`; AGENTS.md release rules): `docs: document datetime settings contract and changelog`.

---

## Accepted edge cases (documented, not bugs)

- A database that never ran seed **and** where settings were saved before Task 4's migration will render defaults for dates until seed/migration runs — both standard flows (dev:all, deploy) cover it.
- `formatRelativeTime` wording follows the browser language via `Intl.RelativeTimeFormat(undefined)` — relative wording is language, not a date setting; i18n-ing those strings is a separate concern.
- Weekday label construction in `PublishScheduler.tsx:22` is self-consistent (built and formatted in the same zone) and needs no change.
- The public site/SSR themes keep the core `formatDate` behavior until phase 2.
