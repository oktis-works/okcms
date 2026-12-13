import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './dist/server/db/schema.js',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/okcms',
  },
  verbose: true,
  strict: true,
});