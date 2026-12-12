import { describe, it, expect, beforeEach } from 'vitest';
import { registerHook, emitHook, clearHooks, listHooks } from './hooks';

describe('plugin hooks', () => {
  beforeEach(() => clearHooks());

  it('registers and lists hooks', () => {
    registerHook('content.afterCreate', 'seo-plugin', () => undefined);

    expect(listHooks()).toEqual([{ name: 'content.afterCreate', plugin: 'seo-plugin' }]);
  });

  it('runs every handler for a hook in order', async () => {
    const calls: string[] = [];

    registerHook('content.afterPublish', 'a', () => {
      calls.push('a');
    });
    registerHook('content.afterPublish', 'b', () => {
      calls.push('b');
    });

    await emitHook('content.afterPublish', { contentId: '1' });

    expect(calls).toEqual(['a', 'b']);
  });

  it('does not break the request when a handler throws', async () => {
    const calls: string[] = [];

    registerHook('content.afterUpdate', 'broken', () => {
      throw new Error('boom');
    });
    registerHook('content.afterUpdate', 'healthy', () => {
      calls.push('ok');
    });

    await expect(emitHook('content.afterUpdate', {})).resolves.toBeUndefined();
    expect(calls).toEqual(['ok']);
  });

  it('clears hooks of a single plugin only', async () => {
    registerHook('media.afterUpload', 'a', () => undefined);
    registerHook('media.afterUpload', 'b', () => undefined);

    clearHooks('a');

    expect(listHooks()).toEqual([{ name: 'media.afterUpload', plugin: 'b' }]);
  });
});
