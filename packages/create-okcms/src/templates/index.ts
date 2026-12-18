import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');

export interface Template {
  name: string;
  label: string;
  description: string;
  /** Optional directory with template-specific files; skipped when absent. */
  path: string;
  /**
   * Theme to apply when scaffolding this template.
   * The minimal template copies the headless marker theme; CMS runtime never
   * renders public pages for a theme whose manifest sets `headless: true`.
   */
  theme: string | null;
}

export function getTemplates(): Template[] {
  return [
    {
      name: 'default',
      label: 'Default (Blog + Pages)',
      description: 'Institutional website with Home, Post, Page, Archive, Search and 404 templates',
      path: resolve(__dirname, 'default'),
      theme: 'theme-default',
    },
    {
      name: 'blog',
      label: 'Blog Focused',
      description: 'Editorial blog with featured posts, categories, series and reading time',
      path: resolve(__dirname, 'blog'),
      theme: 'theme-blog',
    },
    {
      name: 'ecommerce',
      label: 'E-commerce',
      description: 'Product catalog with SSR shopping cart and checkout',
      path: resolve(__dirname, 'ecommerce'),
      theme: 'theme-ecommerce',
    },
    {
      name: 'minimal',
      label: 'Minimal (API + Admin only)',
      description: 'Headless setup without public theme, for mobile apps or SPAs',
      path: resolve(__dirname, 'minimal'),
      theme: 'theme-minimal',
    },
  ];
}

export function getTemplatePath(name: string): string {
  const template = getTemplates().find(t => t.name === name);
  if (!template) {
    throw new Error(`Template "${name}" not found`);
  }
  return template.path;
}

/**
 * Returns the theme name to scaffold for a given template, or null if headless.
 */
export function getTemplateTheme(name: string): string | null {
  const template = getTemplates().find(t => t.name === name);
  return template?.theme ?? null;
}