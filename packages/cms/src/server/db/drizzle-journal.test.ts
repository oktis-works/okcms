import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

describe('drizzle journal registration guard', () => {
  const drizzleDir = join(__dirname, '..', '..', '..', 'drizzle');
  const metaDir = join(drizzleDir, 'meta');

  it('registers every migration file in the journal, and vice versa', () => {
    const sqlFiles = readdirSync(drizzleDir)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => f.replace(/\.sql$/, ''))
      .sort();

    const journal = JSON.parse(readFileSync(join(metaDir, '_journal.json'), 'utf-8'));
    const tags = journal.entries.map((e: { tag: string }) => e.tag).sort();

    expect(sqlFiles).toEqual(tags);
  });
});
