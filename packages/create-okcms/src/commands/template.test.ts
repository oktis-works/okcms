import { describe, it, expect, vi, afterEach } from 'vitest';
import { templateCommand } from './template';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('template list command', () => {
  it('prints every available template', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    await templateCommand.parseAsync([], { from: 'user' });

    const output = logSpy.mock.calls.map(call => call.join(' ')).join('\n');
    expect(output).toContain('Available templates');
    for (const name of ['default', 'blog', 'ecommerce', 'minimal']) {
      expect(output).toContain(name);
    }
  });
});
