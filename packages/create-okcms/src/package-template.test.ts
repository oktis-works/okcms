import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));

describe('base package.json template', () => {
  it('keeps the okcmsVersion placeholder for runtime injection', () => {
    const content = readFileSync(resolve(here, 'templates/base/package.json.hbs'), 'utf-8');
    expect(content).toContain('"@oktis-works/okcms": "{{okcmsVersion}}"');
  });

  it('keeps the projectVersion placeholder', () => {
    const content = readFileSync(resolve(here, 'templates/base/package.json.hbs'), 'utf-8');
    expect(content).toContain('"version": "{{projectVersion}}"');
  });
});
