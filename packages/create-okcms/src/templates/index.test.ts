import { describe, it, expect } from 'vitest';
import { basename } from 'path';
import { getTemplates, getTemplatePath } from './index';

describe('getTemplates', () => {
  it('returns the 4 built-in templates in order', () => {
    const templates = getTemplates();

    expect(templates).toHaveLength(4);
    expect(templates.map(t => t.name)).toEqual(['default', 'blog', 'ecommerce', 'minimal']);
  });

  it('gives every template a label, a description and a template path', () => {
    for (const template of getTemplates()) {
      expect(template.label.length).toBeGreaterThan(0);
      expect(template.description.length).toBeGreaterThan(0);
      expect(basename(template.path)).toBe(template.name);
    }
  });
});

describe('getTemplatePath', () => {
  it('returns the path of a known template', () => {
    const expected = getTemplates().find(t => t.name === 'blog')!.path;

    expect(getTemplatePath('blog')).toBe(expected);
    expect(basename(getTemplatePath('blog'))).toBe('blog');
  });

  it('throws for an unknown template name', () => {
    expect(() => getTemplatePath('does-not-exist')).toThrow(
      'Template "does-not-exist" not found'
    );
  });
});
