import { registerBlock } from './registry';

/**
 * Core block types available in the admin editor.
 *
 * The definitions mirror `themes/default/src/blocks/core-blocks.tsx` so the
 * editor can create a block that the default theme knows how to render.
 * Themes and plugins can register more blocks at runtime.
 */
registerBlock({
  type: 'hero',
  label: 'Hero Section',
  category: 'layout',
  icon: 'Layout',
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'subtitle', label: 'Subtitle', type: 'textarea' },
    { name: 'backgroundImage', label: 'Background Image', type: 'media' },
    { name: 'ctaText', label: 'CTA Text', type: 'text' },
    { name: 'ctaLink', label: 'CTA Link', type: 'url' },
    { name: 'alignment', label: 'Alignment', type: 'select', config: { options: ['left', 'center', 'right'] }, defaultValue: 'center' },
  ],
});

registerBlock({
  type: 'content',
  label: 'Content',
  category: 'content',
  icon: 'FileText',
  fields: [
    { name: 'content', label: 'Content', type: 'richtext', required: true },
  ],
});

registerBlock({
  type: 'two-column',
  label: 'Two Columns',
  category: 'layout',
  icon: 'Columns',
  fields: [
    { name: 'leftContent', label: 'Left Column', type: 'richtext' },
    { name: 'rightContent', label: 'Right Column', type: 'richtext' },
    { name: 'ratio', label: 'Ratio', type: 'select', config: { options: ['50/50', '60/40', '40/60', '33/66', '66/33'] }, defaultValue: '50/50' },
  ],
});

registerBlock({
  type: 'gallery',
  label: 'Gallery',
  category: 'media',
  icon: 'Images',
  fields: [
    { name: 'images', label: 'Images', type: 'gallery', required: true },
    { name: 'columns', label: 'Columns', type: 'select', config: { options: ['2', '3', '4'] }, defaultValue: '3' },
    { name: 'gap', label: 'Gap', type: 'select', config: { options: ['none', 'sm', 'md', 'lg'] }, defaultValue: 'md' },
  ],
});

registerBlock({
  type: 'cta',
  label: 'Call to Action',
  category: 'content',
  icon: 'MousePointerClick',
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'buttonText', label: 'Button Text', type: 'text', required: true },
    { name: 'buttonLink', label: 'Button Link', type: 'url', required: true },
    { name: 'variant', label: 'Variant', type: 'select', config: { options: ['primary', 'secondary', 'outline'] }, defaultValue: 'primary' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color' },
  ],
});
