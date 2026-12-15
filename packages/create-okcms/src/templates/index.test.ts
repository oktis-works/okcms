import { describe, it, expect } from 'vitest';
import { statSync } from 'fs';
import { getTemplates, getTemplatePath } from './index';

describe('getTemplates', () => {
  it('returns the 4 built-in templates in order', () => {
    const templates = getTemplates();

    expect(templates).toHaveLength(4);
    expect(templates.map(t => t.name)).toEqual(['default', 'blog', 'ecommerce', 'minimal']);
  });

  it('gives every template a label, a description and an existing directory path', () => {
    for (const template of getTemplates()) {
      expect(template.label.length).toBeGreaterThan(0);
      expect(template.description.length).toBeGreaterThan(0);
      expect(statSync(template.path).isDirectory()).toBe(true);
    }
  });
});

describe('getTemplatePath', () => {
  it('returns the path of an existing template', () => {
    const expected = getTemplates().find(t => t.name === 'blog')!.path;

    expect(getTemplatePath('blog')).toBe(expected);
    expect(statSync(getTemplatePath('blog')).isDirectory()).toBe(true);
  });

  it('throws for an unknown template name', () => {
    expect(() => getTemplatePath('does-not-exist')).toThrow(
      'Template "does-not-exist" not found'
    );
  });
});
