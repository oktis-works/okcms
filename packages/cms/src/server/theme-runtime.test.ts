import { describe, it, expect } from 'vitest';
import { resolveTemplateKey } from './theme-runtime';

describe('resolveTemplateKey', () => {
  it('uses "single" for regular content types', () => {
    expect(resolveTemplateKey('/blog/post', { contentTypeSlug: 'post' })).toBe('single');
  });

  it('uses "page" for the page content type', () => {
    expect(resolveTemplateKey('/sobre', { contentTypeSlug: 'page' })).toBe('page');
  });

  it('uses "home" for the site root without a page', () => {
    expect(resolveTemplateKey('/', null)).toBe('home');
  });

  it('uses "search" for search routes', () => {
    expect(resolveTemplateKey('/search', null)).toBe('search');
  });

  it('falls back to 404', () => {
    expect(resolveTemplateKey('/nao-existe', null)).toBe('404');
  });

  it('uses "home" for the root even when a page is configured as home', () => {
    expect(resolveTemplateKey('/', { contentTypeSlug: 'page', authorId: 'admin-id' })).toBe('home');
    expect(resolveTemplateKey('/pt-BR', { contentTypeSlug: 'page', authorId: 'admin-id' }, 'pt-BR')).toBe('home');
  });

  it('uses "archive" for synthetic archive pages', () => {
    expect(resolveTemplateKey('/blog', { contentTypeSlug: 'post', authorId: '' })).toBe('archive');
    expect(resolveTemplateKey('/shop', { contentTypeSlug: 'product', authorId: '' })).toBe('archive');
  });

  it('uses "single" for products and other non-page content types', () => {
    expect(resolveTemplateKey('/shop/headphones', { contentTypeSlug: 'product', authorId: 'admin-id' })).toBe('single');
  });
});
