import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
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

  it('updates value when field changes', async () => {
    const onChange = vi.fn();
    render(<DynamicFields contentId='content-1' value={{}} onChange={onChange} />, { wrapper });
    await waitFor(() => {
      const input = screen.getByLabelText('SEO Title');
      expect(input).toBeInTheDocument();
    });
    const input = screen.getByLabelText('SEO Title');
    fireEvent.input(input, { target: { value: 'Test Title' } });
    expect(onChange).toHaveBeenCalledWith({ seo_title: 'Test Title' });
  });
});
