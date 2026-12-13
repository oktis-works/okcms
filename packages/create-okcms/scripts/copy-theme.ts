import { cp, rm } from 'fs/promises';
import { resolve } from 'path';

// The default theme lives in the CMS package. create-okcms ships a copy so a
// scaffolded project gets its theme even when the dependency is installed
// later (the published CLI cannot read the monorepo layout).
const source = resolve(import.meta.dir, '../../cms/themes/default');
const destination = resolve(import.meta.dir, '../themes/default');

await rm(destination, { recursive: true, force: true });
await cp(source, destination, { recursive: true });
console.log('✅ Default theme copied into create-okcms');
