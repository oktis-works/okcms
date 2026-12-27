#!/usr/bin/env node
// scripts/sync-version.mjs
// Usage: bun run sync-version [--write] [--bump=patch|minor|major]
// Thin wrapper around the single implementation in packages/cms.

import { runSyncVersionCli } from '../packages/cms/src/scripts/sync-version.ts';

await runSyncVersionCli(process.argv.slice(2));
