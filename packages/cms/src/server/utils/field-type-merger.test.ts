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
          id: 'f-1',
          fieldGroupId: 'group-1',
          parentFieldId: null,
          layoutId: null,
          name: 'SEO Title',
          fieldName: 'seo_title',
          type: 'text',
          category: null,
          config: { placeholder: 'Enter SEO title', maxLength: 60 },
          validation: { maxLength: 60 },
          conditionalLogic: [],
          sortOrder: 0,
          isRequired: true,
          instructions: null,
          placeholder: null,
          wrapperWidth: null,
          wrapperClass: null,
          fieldVisibility: 'visible',
          choices: [],
          subfields: [],
          layouts: [],
        },
        {
          id: 'f-2',
          fieldGroupId: 'group-1',
          parentFieldId: null,
          layoutId: null,
          name: 'SEO Description',
          fieldName: 'seo_description',
          type: 'textarea',
          category: null,
          config: { placeholder: 'Enter SEO description', maxLength: 160 },
          validation: { maxLength: 160 },
          conditionalLogic: [],
          sortOrder: 1,
          isRequired: false,
          instructions: null,
          placeholder: null,
          wrapperWidth: null,
          wrapperClass: null,
          fieldVisibility: 'visible',
          choices: [],
          subfields: [],
          layouts: [],
        },
        {
          id: 'f-3',
          fieldGroupId: 'group-1',
          parentFieldId: null,
          layoutId: null,
          name: 'Open Graph Image',
          fieldName: 'og_image',
          type: 'image',
          category: null,
          config: {},
          validation: {},
          conditionalLogic: [],
          sortOrder: 2,
          isRequired: false,
          instructions: null,
          placeholder: null,
          wrapperWidth: null,
          wrapperClass: null,
          fieldVisibility: 'visible',
          choices: [],
          subfields: [],
          layouts: [],
        },
      ],
    },
    {
      id: 'group-2',
      key: 'content_blocks',
      name: 'Content Blocks',
      fields: [
        {
          id: 'f-4',
          fieldGroupId: 'group-2',
          parentFieldId: null,
          layoutId: null,
          name: 'Hero Section',
          fieldName: 'hero',
          type: 'group',
          category: null,
          config: {},
          validation: {},
          conditionalLogic: [],
          sortOrder: 0,
          isRequired: false,
          instructions: null,
          placeholder: null,
          wrapperWidth: null,
          wrapperClass: null,
          fieldVisibility: 'visible',
          choices: [],
          subfields: [
            {
              id: 'f-4-1',
              fieldGroupId: 'group-2',
              parentFieldId: 'f-4',
              layoutId: null,
              name: 'Title',
              fieldName: 'title',
              type: 'text',
              category: null,
              config: {},
              validation: {},
              conditionalLogic: [],
              sortOrder: 0,
              isRequired: true,
              instructions: null,
              placeholder: null,
              wrapperWidth: null,
              wrapperClass: null,
              fieldVisibility: 'visible',
              choices: [],
              subfields: [],
              layouts: [],
            },
            {
              id: 'f-4-2',
              fieldGroupId: 'group-2',
              parentFieldId: 'f-4',
              layoutId: null,
              name: 'Subtitle',
              fieldName: 'subtitle',
              type: 'textarea',
              category: null,
              config: {},
              validation: {},
              conditionalLogic: [],
              sortOrder: 1,
              isRequired: false,
              instructions: null,
              placeholder: null,
              wrapperWidth: null,
              wrapperClass: null,
              fieldVisibility: 'visible',
              choices: [],
              subfields: [],
              layouts: [],
            },
          ],
          layouts: [],
        },
        {
          id: 'f-5',
          fieldGroupId: 'group-2',
          parentFieldId: null,
          layoutId: null,
          name: 'Features',
          fieldName: 'features',
          type: 'repeater',
          category: null,
          config: { minRows: 1, maxRows: 10 },
          validation: { minItems: 1, maxItems: 10 },
          conditionalLogic: [],
          sortOrder: 1,
          isRequired: false,
          instructions: null,
          placeholder: null,
          wrapperWidth: null,
          wrapperClass: null,
          fieldVisibility: 'visible',
          choices: [],
          subfields: [
            {
              id: 'f-5-1',
              fieldGroupId: 'group-2',
              parentFieldId: 'f-5',
              layoutId: null,
              name: 'Icon',
              fieldName: 'icon',
              type: 'text',
              category: null,
              config: {},
              validation: {},
              conditionalLogic: [],
              sortOrder: 0,
              isRequired: true,
              instructions: null,
              placeholder: null,
              wrapperWidth: null,
              wrapperClass: null,
              fieldVisibility: 'visible',
              choices: [],
              subfields: [],
              layouts: [],
            },
            {
              id: 'f-5-2',
              fieldGroupId: 'group-2',
              parentFieldId: 'f-5',
              layoutId: null,
              name: 'Title',
              fieldName: 'title',
              type: 'text',
              category: null,
              config: {},
              validation: {},
              conditionalLogic: [],
              sortOrder: 1,
              isRequired: true,
              instructions: null,
              placeholder: null,
              wrapperWidth: null,
              wrapperClass: null,
              fieldVisibility: 'visible',
              choices: [],
              subfields: [],
              layouts: [],
            },
          ],
          layouts: [],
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
      fieldName: 'test',
      type: 'text',
      label: 'Test',
      isRequired: false,
      config: { placeholder: 'Enter text' },
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [],
      layouts: [],
    };

    const numberField = {
      fieldName: 'count',
      type: 'number',
      label: 'Count',
      isRequired: true,
      config: { min: 0, max: 100 },
      validation: { min: 0, max: 100 },
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [],
      layouts: [],
    };

    const selectField = {
      fieldName: 'category',
      type: 'select',
      label: 'Category',
      isRequired: false,
      config: {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [{ id: 'c1', label: 'Option A', value: 'a', isDefault: false, sortOrder: 0 }, { id: 'c2', label: 'Option B', value: 'b', isDefault: false, sortOrder: 1 }],
      subfields: [],
      layouts: [],
    };

    const checkboxField = {
      fieldName: 'agree',
      type: 'checkbox',
      label: 'I agree',
      isRequired: true,
      config: {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [],
      layouts: [],
    };

    const dateField = {
      fieldName: 'date',
      type: 'date_picker',
      label: 'Date',
      isRequired: false,
      config: {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [],
      layouts: [],
    };

    const groupField = {
      fieldName: 'address',
      type: 'group',
      label: 'Address',
      isRequired: false,
      config: {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [
        {
          id: 'sf-1',
          fieldGroupId: 'g-1',
          parentFieldId: 'f-1',
          layoutId: null,
          name: 'Street',
          fieldName: 'street',
          type: 'text',
          category: null,
          config: {},
          validation: {},
          conditionalLogic: [],
          sortOrder: 0,
          isRequired: true,
          instructions: null,
          placeholder: null,
          wrapperWidth: null,
          wrapperClass: null,
          fieldVisibility: 'visible',
          choices: [],
          subfields: [],
          layouts: [],
        },
      ],
      layouts: [],
    };

    const repeaterField = {
      fieldName: 'items',
      type: 'repeater',
      label: 'Items',
      isRequired: false,
      config: {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [
        {
          id: 'sf-2',
          fieldGroupId: 'g-1',
          parentFieldId: 'f-2',
          layoutId: null,
          name: 'Name',
          fieldName: 'name',
          type: 'text',
          category: null,
          config: {},
          validation: {},
          conditionalLogic: [],
          sortOrder: 0,
          isRequired: true,
          instructions: null,
          placeholder: null,
          wrapperWidth: null,
          wrapperClass: null,
          fieldVisibility: 'visible',
          choices: [],
          subfields: [],
          layouts: [],
        },
      ],
      layouts: [],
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
      type: 'text',
      label: 'Title',
      isRequired: true,
      config: { maxLength: 100 },
      validation: { maxLength: 100 },
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [],
      layouts: [],
    };

    const numberField = {
      fieldName: 'age',
      type: 'number',
      label: 'Age',
      isRequired: true,
      config: { min: 18, max: 100 },
      validation: { min: 18, max: 100 },
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [],
      layouts: [],
    };

    const emailField = {
      fieldName: 'email',
      type: 'email',
      label: 'Email',
      isRequired: true,
      config: {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [],
      subfields: [],
      layouts: [],
    };

    const selectField = {
      fieldName: 'category',
      type: 'select',
      label: 'Category',
      isRequired: true,
      config: {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      choices: [{ id: 'c1', label: 'Option A', value: 'a', isDefault: false, sortOrder: 0 }, { id: 'c2', label: 'Option B', value: 'b', isDefault: false, sortOrder: 1 }],
      subfields: [],
      layouts: [],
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
        fieldName: 'multi_category',
        type: 'multiselect',
        choices: [{ id: 'c1', label: 'Option A', value: 'a', isDefault: false, sortOrder: 0 }, { id: 'c2', label: 'Option B', value: 'b', isDefault: false, sortOrder: 1 }],
      };

      let result = validateFieldValue(multiField, ['a', 'c']);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Category contains invalid choice: c');

      result = validateFieldValue(multiField, ['a', 'b']);
      expect(result.valid).toBe(true);
    });
  });
});
