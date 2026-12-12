import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');

export interface Template {
  name: string;
  label: string;
  description: string;
  path: string;
}

export function getTemplates(): Template[] {
  return [
    {
      name: 'default',
      label: 'Default (Blog + Pages)',
      description: 'Full featured blog with posts, pages, categories, tags',
      path: resolve(__dirname, 'default'),
    },
    {
      name: 'blog',
      label: 'Blog Focused',
      description: 'Optimized for content-heavy blogs with SEO, categories, series',
      path: resolve(__dirname, 'blog'),
    },
    {
      name: 'ecommerce',
      label: 'E-commerce',
      description: 'Products, cart, checkout, orders, payments integration',
      path: resolve(__dirname, 'ecommerce'),
    },
    {
      name: 'minimal',
      label: 'Minimal (API + Admin only)',
      description: 'Headless setup without public theme, for mobile apps or SPAs',
      path: resolve(__dirname, 'minimal'),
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