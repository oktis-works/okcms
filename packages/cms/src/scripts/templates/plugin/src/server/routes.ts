import { Hono } from 'hono';

export const routes = new Hono()
  .get('/health', async (c) => {
    return c.json({ ok: true, plugin: '{{slug}}' });
  });
