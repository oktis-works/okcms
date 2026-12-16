import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { DynamicFields } from './DynamicFields';
import React from 'react';

const mockGroups = [
  {
    id: 'group-1',
    name: 'SEO Fields',
    slug: 'seo_fields',
    key: 'seo_fields',
    position: 'normal',
    style: 'standard',
    active: true,
    locationRules: [],
    meta: {},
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
        name: 'Hero',
        fieldName: 'hero',
        type: 'group',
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
        subfields: [
          {
            id: 'f-2-1',
            fieldGroupId: 'group-1',
            parentFieldId: 'f-2',
            layoutId: null,
            name: 'Hero Title',
            fieldName: 'hero_title',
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
      },
      {
        id: 'f-3',
        fieldGroupId: 'group-1',
        parentFieldId: null,
        layoutId: null,
        name: 'Tags',
        fieldName: 'tags',
        type: 'checkbox',
        category: 'choice',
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
        choices: [
          { id: 'c-2', label: 'Second', value: 'second', isDefault: false, sortOrder: 1 },
          { id: 'c-1', label: 'First', value: 'first', isDefault: false, sortOrder: 0 },
        ],
        subfields: [],
        layouts: [],
      },
      {
        id: 'f-4',
        fieldGroupId: 'group-1',
        parentFieldId: null,
        layoutId: null,
        name: 'Sections',
        fieldName: 'sections',
        type: 'flexible_content',
        category: 'layout',
        config: {},
        validation: {},
        conditionalLogic: [],
        sortOrder: 3,
        isRequired: false,
        instructions: null,
        placeholder: null,
        wrapperWidth: null,
        wrapperClass: null,
        fieldVisibility: 'visible',
        choices: [],
        subfields: [],
        layouts: [
          {
            id: 'l-1',
            name: 'hero',
            label: 'Hero Layout',
            display: 'default',
            min: null,
            max: null,
            sortOrder: 0,
            fields: [
              {
                id: 'f-4-1',
                fieldGroupId: 'group-1',
                parentFieldId: 'f-4',
                layoutId: 'l-1',
                name: 'Section Title',
                fieldName: 'section_title',
                type: 'text',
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
                subfields: [],
                layouts: [],
              },
            ],
          },
        ],
      },
    ],
  },
];

const queryClient = new QueryClient();

api.get = vi.fn().mockResolvedValue({ data: { data: mockGroups } });

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'en',
    translations: {},
    setLocale: vi.fn(),
    loadTranslations: vi.fn(),
    isLoading: false,
  }),
}));

describe('DynamicFields', () => {
  beforeEach(() => {
    queryClient.setQueryData(['content-field-groups', 'content-1'], mockGroups);
  });

  it('renders fields from a field group', async () => {
    render(<DynamicFields contentId='content-1' value={{}} onChange={vi.fn()} />, { wrapper });
    await waitFor(() => expect(screen.getByLabelText('SEO Title')).toBeInTheDocument());
  });

  it('renders subfields of a group field', async () => {
    render(<DynamicFields contentId='content-1' value={{}} onChange={vi.fn()} />, { wrapper });
    await waitFor(() => expect(screen.getByLabelText('Hero Title')).toBeInTheDocument());
  });

  it('renders choices in the order returned by the server', async () => {
    render(<DynamicFields contentId='content-1' value={{}} onChange={vi.fn()} />, { wrapper });
    await waitFor(() => expect(screen.getByText('Second')).toBeInTheDocument());
    const labels = screen.getAllByText(/^(First|Second)$/).map((el) => el.textContent);
    expect(labels).toEqual(['Second', 'First']);
  });

  it('renders flexible content layouts and adds an item', async () => {
    const onChange = vi.fn();
    function Controlled() {
      const [meta, setMeta] = React.useState<Record<string, unknown>>({});
      return (
        <DynamicFields
          contentId='content-1'
          value={meta}
          onChange={(next) => {
            onChange(next);
            setMeta(next);
          }}
        />
      );
    }
    render(<Controlled />, { wrapper });
    const addButton = await screen.findByText('+ Hero Layout');
    fireEvent.click(addButton);
    expect(onChange).toHaveBeenCalledWith({
      seo_fields: { sections: [{ layout: 'hero', section_title: undefined }] },
    });
    await waitFor(() => expect(screen.getByLabelText('Section Title')).toBeInTheDocument());
  });

  it('updates value when field changes', async () => {
    const onChange = vi.fn();
    render(<DynamicFields contentId='content-1' value={{}} onChange={onChange} />, { wrapper });
    await waitFor(() => {
      const input = screen.getByLabelText('SEO Title');
      expect(input).toBeInTheDocument();
    });
    const input = screen.getByLabelText('SEO Title');
    fireEvent.input(input, { target: { value: 'Test Title' } });
    expect(onChange).toHaveBeenCalledWith({ seo_fields: { seo_title: 'Test Title' } });
  });
});
