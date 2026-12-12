import { Hono } from 'hono';
import { z } from 'zod';

export const routes = new Hono()
  .get('/health', async (c) => {
    return c.json({ ok: true, plugin: '{{slug}}' });
  });
