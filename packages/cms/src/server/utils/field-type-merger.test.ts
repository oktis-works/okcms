import { describe, it, expect } from 'vitest';
import {
  mergeFieldTypeGroupsWithValues,
  getFieldDefaultValue,
  validateFieldValue,
} from './field-type-merger';

describe('Field Type Merger', () => {
  const mockFieldGroups = [
    {
      id: 'group-1',
      key: 'seo_fields',
      name: 'SEO Fields',
      fields: [
        {
          fieldKey: 'seo_title',
          fieldName: 'seo_title',
          fieldType: 'text',
          label: 'SEO Title',
          required: true,
          config: { placeholder: 'Enter SEO title', maxLength: 60 },
          validation: { maxLength: 60 },
          sortOrder: 0,
        },
        {
          fieldKey: 'seo_description',
          fieldName: 'seo_description',
          fieldType: 'textarea',
          label: 'SEO Description',
          required: false,
          config: { placeholder: 'Enter SEO description', maxLength: 160 },
          validation: { maxLength: 160 },
          sortOrder: 1,
        },
        {
          fieldKey: 'og_image',
          fieldName: 'og_image',
          fieldType: 'image',
          label: 'Open Graph Image',
          required: false,
          config: {},
          validation: {},
          sortOrder: 2,
        },
      ],
    },
    {
      id: 'group-2',
      key: 'content_blocks',
      name: 'Content Blocks',
      fields: [
        {
          fieldKey: 'hero',
          fieldName: 'hero',
          fieldType: 'group',
          label: 'Hero Section',
          required: false,
          subfields: [
            {
              fieldKey: 'title',
              fieldName: 'title',
              fieldType: 'text',
              label: 'Title',
              required: true,
              config: {},
              validation: {},
              sortOrder: 0,
            },
            {
              fieldKey: 'subtitle',
              fieldName: 'subtitle',
              fieldType: 'textarea',
              label: 'Subtitle',
              required: false,
              config: {},
              validation: {},
              sortOrder: 1,
            },
          ],
          validation: {},
          sortOrder: 0,
        },
        {
          fieldKey: 'features',
          fieldName: 'features',
          fieldType: 'repeater',
          label: 'Features',
          required: false,
          subfields: [
            {
              fieldKey: 'icon',
              fieldName: 'icon',
              fieldType: 'text',
              label: 'Icon',
              required: true,
              config: {},
              validation: {},
              sortOrder: 0,
            },
            {
              fieldKey: 'title',
              fieldName: 'title',
              fieldType: 'text',
              label: 'Title',
              required: true,
              config: {},
              validation: {},
              sortOrder: 1,
            },
          ],
          config: {
            minRows: 1,
            maxRows: 10,
            layout: 'block',
          },
          validation: { minItems: 1, maxItems: 10 },
          sortOrder: 1,
        },
      ],
    },
  ];

  const mockMeta = {
    seo_fields: {
      seo_title: 'My Page Title',
      seo_description: 'This is a test page description',
      og_image: 'https://example.com/image.jpg',
    },
    content_blocks: {
      hero: {
        title: 'Welcome to Our Site',
        subtitle: 'The best platform for your needs',
      },
      features: [
        { icon: 'star', title: 'Feature 1' },
        { icon: 'heart', title: 'Feature 2' },
      ],
    },
  };

  describe('mergeFieldTypeGroupsWithValues', () => {
    it('should merge field groups with meta values', () => {
      const result = mergeFieldTypeGroupsWithValues(mockFieldGroups, mockMeta);

      expect(result).toHaveProperty('seo_fields');
      expect(result).toHaveProperty('content_blocks');

      // Check seo_fields
      expect(result.seo_fields.seo_title).toBe('My Page Title');
      expect(result.seo_fields.seo_description).toBe('This is a test page description');
      expect(result.seo_fields.og_image).toBe('https://example.com/image.jpg');

      // Check content_blocks
      expect(result.content_blocks.hero).toEqual({
        title: 'Welcome to Our Site',
        subtitle: 'The best platform for your needs',
      });
      expect(result.content_blocks.features).toEqual([
        { icon: 'star', title: 'Feature 1' },
        { icon: 'heart', title: 'Feature 2' },
      ]);
    });

    it('should handle missing meta gracefully', () => {
      const result = mergeFieldTypeGroupsWithValues(mockFieldGroups, {});

      // When meta is missing, fields should get their default values
      expect(result.seo_fields.seo_title).toBe('');
      expect(result.content_blocks.hero).toEqual({ title: '', subtitle: '' });
    });

    it('should handle missing field groups gracefully', () => {
      const result = mergeFieldTypeGroupsWithValues([], mockMeta);
      expect(result).toEqual({});
    });
  });

  describe('getFieldDefaultValue', () => {
    const textField = {
      fieldType: 'text',
      fieldName: 'test',
      label: 'Test',
      required: false,
      config: { placeholder: 'Enter text' },
      validation: {},
    };

    const numberField = {
      fieldType: 'number',
      fieldName: 'count',
      label: 'Count',
      required: true,
      config: { min: 0, max: 100 },
      validation: { min: 0, max: 100 },
    };

    const selectField = {
      fieldType: 'select',
      fieldName: 'category',
      label: 'Category',
      required: false,
      config: { options: { choices: { a: 'Option A', b: 'Option B' } } },
      validation: {},
    };

    const checkboxField = {
      fieldType: 'checkbox',
      fieldName: 'agree',
      label: 'I agree',
      required: true,
      config: {},
      validation: {},
    };

    const dateField = {
      fieldType: 'date_picker',
      fieldName: 'date',
      label: 'Date',
      required: false,
      config: {},
      validation: {},
    };

    const groupField = {
      fieldType: 'group',
      fieldName: 'address',
      label: 'Address',
      required: false,
      subfields: [
        { fieldKey: 'street', fieldName: 'street', fieldType: 'text', label: 'Street', required: true, config: {}, validation: {}, sortOrder: 0 },
      ],
      validation: {},
    };

    const repeaterField = {
      fieldType: 'repeater',
      fieldName: 'items',
      label: 'Items',
      required: false,
      subfields: [
        { fieldKey: 'name', fieldName: 'name', fieldType: 'text', label: 'Name', required: true, config: {}, validation: {}, sortOrder: 0 },
      ],
      validation: {},
    };

    it('should return empty string for text field', () => {
      expect(getFieldDefaultValue(textField)).toBe('');
    });

    it('should return 0 for number field', () => {
      expect(getFieldDefaultValue(numberField)).toBe(0);
    });

    it('should return empty string for select field', () => {
      expect(getFieldDefaultValue(selectField)).toBe('');
    });

    it('should return false for checkbox field', () => {
      expect(getFieldDefaultValue(checkboxField)).toBe(false);
    });

    it('should return null for date field', () => {
      expect(getFieldDefaultValue(dateField)).toBeNull();
    });

    it('should return empty object for group field', () => {
      expect(getFieldDefaultValue(groupField)).toEqual({});
    });

    it('should return empty array for repeater field', () => {
      expect(getFieldDefaultValue(repeaterField)).toEqual([]);
    });
  });

  describe('validateFieldValue', () => {
    const textField = {
      fieldName: 'title',
      label: 'Title',
      fieldType: 'text',
      required: true,
      config: { maxLength: 100 },
      validation: { maxLength: 100 },
    };

    const numberField = {
      fieldName: 'age',
      label: 'Age',
      fieldType: 'number',
      required: true,
      config: { min: 18, max: 100 },
      validation: { min: 18, max: 100 },
    };

    const emailField = {
      fieldName: 'email',
      label: 'Email',
      fieldType: 'email',
      required: true,
      config: {},
      validation: {},
    };

    const selectField = {
      fieldName: 'category',
      label: 'Category',
      fieldType: 'select',
      required: true,
      choices: [
        { value: 'a', label: 'Option A', isDefault: false, sortOrder: 0 },
        { value: 'b', label: 'Option B', isDefault: false, sortOrder: 1 },
      ],
      validation: {},
    };

    it('should return error for required field with empty value', () => {
      const result = validateFieldValue(textField, '');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Title is required');
    });

    it('should return valid for required field with value', () => {
      const result = validateFieldValue(textField, 'Valid Title');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate min/max length for text', () => {
      const longText = 'a'.repeat(101);
      const result = validateFieldValue(textField, longText);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Title must be at most 100 characters');
    });

    it('should validate min/max for number', () => {
      let result = validateFieldValue(numberField, 15);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Age must be at least 18');

      result = validateFieldValue(numberField, 101);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Age must be at most 100');

      result = validateFieldValue(numberField, 25);
      expect(result.valid).toBe(true);
    });

    it('should validate email format', () => {
      let result = validateFieldValue(emailField, 'invalid-email');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Email must be a valid email');

      result = validateFieldValue(emailField, 'valid@test.com');
      expect(result.valid).toBe(true);
    });

    it('should validate select choices', () => {
      let result = validateFieldValue(selectField, 'c');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Category is not a valid choice');

      result = validateFieldValue(selectField, 'a');
      expect(result.valid).toBe(true);
    });

    it('should handle multiselect validation', () => {
      const multiField = {
        ...selectField,
        fieldType: 'multiselect',
        choices: [
          { value: 'a', label: 'Option A', isDefault: false, sortOrder: 0 },
          { value: 'b', label: 'Option B', isDefault: false, sortOrder: 1 },
        ],
      };

      let result = validateFieldValue(multiField, ['a', 'c']);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Category contains invalid choice: c');

      result = validateFieldValue(multiField, ['a', 'b']);
      expect(result.valid).toBe(true);
    });
  });
});