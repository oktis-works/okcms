import { defineConfig } from 'drizzle-kit';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

// Resolve paths from this file, not from the caller's working directory: the
// published package runs drizzle-kit from the user's project root.
const packageRoot = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  schema: resolve(packageRoot, 'dist/server/db/schema.js'),
  out: resolve(packageRoot, 'drizzle'),
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/okcms',
  },
  verbose: true,
  strict: true,
});