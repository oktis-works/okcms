import { describe, it, expect } from 'vitest';
import { createPlugin, type Plugin } from './index';

function buildPlugin(overrides: Partial<Plugin> = {}): Plugin {
  return {
    name: 'seo-plugin',
    version: '1.0.0',
    onLoad: async () => {},
    onUnload: async () => {},
    ...overrides,
  };
}

describe('Plugin SDK', () => {
  describe('createPlugin', () => {
    it('should return the exact same object it received (identity)', () => {
      const plugin = buildPlugin();

      expect(createPlugin(plugin)).toBe(plugin);
    });

    it('should not mutate the plugin or its nested structures', () => {
      const hooks = { 'content:created': async () => {} };
      const plugin = buildPlugin({ hooks });
      const keysBefore = Object.keys(plugin);

      const result = createPlugin(plugin);

      expect(result).toBe(plugin);
      expect(Object.keys(plugin)).toEqual(keysBefore);
      expect(plugin.hooks).toBe(hooks);
      expect(plugin.name).toBe('seo-plugin');
      expect(plugin.version).toBe('1.0.0');
    });

    it('should pass through a frozen object without throwing', () => {
      // Freezing proves createPlugin never writes to its argument.
      const plugin = Object.freeze(buildPlugin());

      expect(() => createPlugin(plugin)).not.toThrow();
      expect(createPlugin(plugin)).toBe(plugin);
    });

    it('should perform no runtime validation (pass-through only)', () => {
      // createPlugin is an identity function: an object missing required
      // manifest fields is returned untouched instead of being rejected.
      const partial = { name: 'incomplete' } as unknown as Plugin;

      expect(createPlugin(partial)).toBe(partial);
    });
  });

  // createPlugin is the only runtime function exported by this module;
  // everything else is TypeScript types and interfaces.
});
