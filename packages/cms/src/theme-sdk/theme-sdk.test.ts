import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  formatDate,
  formatNumber,
  formatCurrency,
  cn,
  registerBlocks,
  registerFieldRenderer,
  getFieldRenderer,
  listFieldRenderers,
  type Block,
} from './index';

// Dates are built from local-time components so formatting is deterministic
// regardless of the machine timezone.
const christmas = new Date(2024, 11, 25, 14, 30);

describe('Theme SDK', () => {
  describe('field renderer registry', () => {
    it('should register, get and list field renderers', () => {
      const renderer = () => null;
      registerFieldRenderer('custom_field', renderer);

      expect(getFieldRenderer('custom_field')).toBe(renderer);
      expect(listFieldRenderers()).toContain('custom_field');
      expect(getFieldRenderer('missing_type')).toBeUndefined();
    });
  });

  describe('formatDate', () => {
    it('should format short dates as DD/MM/YYYY style per locale', () => {
      expect(formatDate(christmas, 'en-US', 'short')).toBe('12/25/2024');
    });

    it('should format long dates with full month name', () => {
      expect(formatDate(christmas, 'en-US', 'long')).toBe('December 25, 2024');
    });

    it('should format datetime with hour and minute', () => {
      expect(formatDate(christmas, 'en-US', 'datetime')).toBe('12/25/2024, 02:30 PM');
    });

    it('should default to the short format when no format is given', () => {
      expect(formatDate(christmas, 'en-US')).toBe(formatDate(christmas, 'en-US', 'short'));
    });

    it('should accept a date string input', () => {
      expect(formatDate('2024-12-25T14:30:00', 'en-US', 'short')).toBe('12/25/2024');
      expect(formatDate('2024-12-25T14:30:00', 'en-US', 'datetime')).toBe('12/25/2024, 02:30 PM');
    });

    it('should format using a non-default locale', () => {
      expect(formatDate(christmas, 'pt-BR', 'short')).toBe('25/12/2024');
      expect(formatDate(christmas, 'pt-BR', 'long')).toBe('25 de dezembro de 2024');
      expect(formatDate(christmas, 'pt-BR', 'datetime')).toBe('25/12/2024, 14:30');
    });
  });

  describe('formatNumber', () => {
    it('should group thousands with commas in en-US', () => {
      expect(formatNumber(1234567.5, 'en-US')).toBe('1,234,567.5');
      expect(formatNumber(12345, 'en-US')).toBe('12,345');
    });

    it('should group thousands with dots and use comma decimals in pt-BR', () => {
      expect(formatNumber(1234567.5, 'pt-BR')).toBe('1.234.567,5');
      expect(formatNumber(12345, 'pt-BR')).toBe('12.345');
    });
  });

  describe('formatCurrency', () => {
    it('should default to BRL when no currency is given', () => {
      // Intl emits a non-breaking space (U+00A0) after the symbol in pt-BR.
      expect(formatCurrency(10.5, 'pt-BR')).toBe('R$ 10,50');
    });

    it('should format the default BRL currency under a non-pt locale', () => {
      expect(formatCurrency(10.5, 'en-US')).toBe('R$10.50');
    });

    it('should format an explicit currency', () => {
      expect(formatCurrency(10.5, 'en-US', 'USD')).toBe('$10.50');
    });

    it('should format using the given locale', () => {
      expect(formatCurrency(10.5, 'de-DE', 'EUR')).toBe('10,50 €');
    });
  });

  describe('cn', () => {
    it('should join truthy class names with a single space', () => {
      expect(cn('p-4', 'text-sm')).toBe('p-4 text-sm');
    });

    it('should drop falsy values', () => {
      expect(cn('p-2', undefined, null, false, 'text-sm')).toBe('p-2 text-sm');
      expect(cn(undefined, null, false)).toBe('');
      expect(cn()).toBe('');
    });

    it('should keep duplicate utilities as-is (no tailwind-merge in this module)', () => {
      // The implementation is a plain filter/join, so conflicting classes are
      // not resolved to the last one — both survive.
      expect(cn('p-2', 'p-4')).toBe('p-2 p-4');
    });
  });

  describe('registerBlocks', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    // This module keeps no block registry and exposes no accessor for it;
    // the only observable effect of registerBlocks is its console.log output.
    const block: Block = {
      name: 'hero',
      label: 'Hero',
      category: 'layout',
      icon: 'image',
      fields: [{ name: 'title', type: 'text', label: 'Title', required: true }],
      render: () => null as never,
    };

    it('should log the registered block names and return undefined', () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});

      const result = registerBlocks([block]);

      expect(result).toBeUndefined();
      expect(log).toHaveBeenCalledWith('Blocks registered:', 'hero');
      expect(log).toHaveBeenCalledTimes(1);
    });

    it('should log every block name joined by comma', () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});

      registerBlocks([block, { ...block, name: 'cta' }]);

      expect(log).toHaveBeenCalledWith('Blocks registered:', 'hero, cta');
    });
  });
});
