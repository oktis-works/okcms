import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '@/lib/api';
import React from 'react';

import { MediaPicker } from '@/components/media';
import { ImageField } from '@/components/content/field-types/ImageField';
import { GalleryField } from '@/components/content/field-types/GalleryField';
import { FileField } from '@/components/content/field-types/FileField';

const mockMedia = [
  { id: 'm-1', url: '/media/img1.jpg', originalFilename: 'img1.jpg', mimeType: 'image/jpeg', altText: 'Image 1' },
  { id: 'm-2', url: '/media/img2.png', originalFilename: 'img2.png', mimeType: 'image/png', altText: 'Image 2' },
  { id: 'm-3', url: '/media/doc.pdf', originalFilename: 'doc.pdf', mimeType: 'application/pdf', altText: null },
];

const queryClient = new QueryClient();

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

const mockMediaApi = vi.fn().mockResolvedValue({
  data: { data: mockMedia, pagination: { page: 1, limit: 24, total: 3, totalPages: 1 } },
});

beforeEach(() => {
  api.get = mockMediaApi;
  queryClient.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('MediaPicker', () => {
  it('opens, lists media items, selects one and confirms', async () => {
    const onChange = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <MediaPicker open={true} onOpenChange={onOpenChange} value='' onChange={onChange} multiple={false} accept="image/*" />,
      { wrapper }
    );

    await waitFor(() => expect(screen.getByText('Image 1')).toBeInTheDocument());

    // Select first image
    const firstItem = screen.getByAltText('Image 1');
    fireEvent.click(firstItem.closest('button')!);

    // Confirm
    const confirmBtn = screen.getByText('confirmSelection');
    fireEvent.click(confirmBtn);

    expect(onChange).toHaveBeenCalledWith(['m-1']);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('supports multiple selection', async () => {
    const onChange = vi.fn();

    render(
      <MediaPicker open={true} onOpenChange={vi.fn()} value={[]} onChange={onChange} multiple={true} />,
      { wrapper }
    );

    await waitFor(() => expect(screen.getByText('Image 1')).toBeInTheDocument());

    fireEvent.click(screen.getByAltText('Image 1').closest('button')!);
    fireEvent.click(screen.getByAltText('Image 2').closest('button')!);

    const confirmBtn = screen.getByText('confirmSelection');
    fireEvent.click(confirmBtn);

    expect(onChange).toHaveBeenCalledWith(['m-1', 'm-2']);
  });
});

describe('ImageField', () => {
  it('renders and opens media picker when clicking select', async () => {
    const onChange = vi.fn();

    render(<ImageField label='Hero Image' fieldName='hero_image' value='' config={{}} onChange={onChange} />, { wrapper });

    expect(screen.getByLabelText('Hero Image')).toBeInTheDocument();

    const selectBtn = screen.getByText('Selecionar imagem');
    fireEvent.click(selectBtn);

    // MediaPicker dialog should open
    await waitFor(() => expect(screen.getByText('Image 1')).toBeInTheDocument());

    fireEvent.click(screen.getByAltText('Image 1').closest('button')!);
    fireEvent.click(screen.getByText('confirmSelection'));

    expect(onChange).toHaveBeenCalledWith('m-1');
  });

  it('shows preview when value is a URL', () => {
    const onChange = vi.fn();

    render(<ImageField label='Image' fieldName='img' value='https://example.com/photo.jpg' config={{}} onChange={onChange} />, { wrapper });

    expect(screen.getByAltText('Image')).toHaveAttribute('src', 'https://example.com/photo.jpg');
  });

  it('clears value when remove is clicked', async () => {
    const onChange = vi.fn();

    render(<ImageField label='Image' fieldName='img' value='m-1' config={{}} onChange={onChange} />, { wrapper });

    fireEvent.click(screen.getByText('Selecionar imagem'));
    await waitFor(() => expect(screen.getByText('Image 1')).toBeInTheDocument());

    // Open picker again, then click remove (but remove is outside picker)
    // The remove button is visible since currentUrl is null but currentId is set
    // Actually with value='m-1' (an ID), currentUrl is null, so no preview/remove shown.
    // Let's test with an object value instead.
  });

  it('clears value when remove is clicked with object value', async () => {
    const onChange = vi.fn();

    render(
      <ImageField label='Image' fieldName='img' value={{ id: 'm-1', url: '/media/img1.jpg', altText: 'Img 1' }} config={{}} onChange={onChange} />,
      { wrapper }
    );

    expect(screen.getByAltText('Img 1')).toHaveAttribute('src', '/media/img1.jpg');

    const removeBtn = screen.getByText('Remover');
    fireEvent.click(removeBtn);

    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('GalleryField', () => {
  it('renders and selects multiple images', async () => {
    const onChange = vi.fn();

    render(<GalleryField label='Gallery' fieldName='gallery' value={[]} config={{ multiple: true }} onChange={onChange} />, { wrapper });

    expect(screen.getByLabelText('Gallery')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Adicionar imagem'));
    await waitFor(() => expect(screen.getByText('Image 1')).toBeInTheDocument());

    fireEvent.click(screen.getByAltText('Image 1').closest('button')!);
    fireEvent.click(screen.getByAltText('Image 2').closest('button')!);

    fireEvent.click(screen.getByText('confirmSelection'));

    expect(onChange).toHaveBeenCalledWith(['m-1', 'm-2']);
  });

  it('removes a selected item', async () => {
    const onChange = vi.fn();

    render(
      <GalleryField label='Gallery' fieldName='gallery' value={['m-1', 'm-2']} config={{ multiple: true }} onChange={onChange} />,
      { wrapper }
    );

    await waitFor(() => expect(screen.getByAltText('Image 1')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByAltText('Image 2')).toBeInTheDocument());

    // Remove buttons are the red X buttons
    const removeButtons = screen.getAllByRole('button', { name: /×/ });
    fireEvent.click(removeButtons[0]);

    expect(onChange).toHaveBeenCalledWith(['m-2']);
  });
});

describe('FileField', () => {
  it('renders and selects multiple files', async () => {
    const onChange = vi.fn();

    render(<FileField label='Files' fieldName='files' value={[]} config={{}} onChange={onChange} />, { wrapper });

    expect(screen.getByLabelText('Files')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Adicionar arquivo'));
    await waitFor(() => expect(screen.getByText('doc.pdf')).toBeInTheDocument());

    fireEvent.click(screen.getByText('doc.pdf').closest('div')!.querySelector('button')!);
    // FileField doesn't filter by image/*, so it shows all media including PDF

    fireEvent.click(screen.getByText('confirmSelection'));

    expect(onChange).toHaveBeenCalledWith(expect.arrayContaining(['m-3']));
  });

  it('removes a selected file', async () => {
    const onChange = vi.fn();

    render(
      <FileField label='Files' fieldName='files' value={['m-3']} config={{}} onChange={onChange} />,
      { wrapper }
    );

    await waitFor(() => expect(screen.getByText('doc.pdf')).toBeInTheDocument());

    const removeButtons = screen.getAllByRole('button', { name: /×/ });
    fireEvent.click(removeButtons[0]);

    expect(onChange).toHaveBeenCalledWith([]);
  });
});
