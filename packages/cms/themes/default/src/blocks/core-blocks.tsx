'use client';

import { blockRegistry, type BlockTypeDefinition, type BlockRenderProps } from './registry';

/**
 * Core block types that come with the CMS
 * These are React components used by the theme for rendering
 * Only imported client-side by the theme
 */

// Hero Block
const heroBlock: BlockTypeDefinition = {
  type: 'hero',
  label: 'Hero Section',
  category: 'layout',
  icon: 'layout',
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'subtitle', label: 'Subtitle', type: 'textarea' },
    { name: 'backgroundImage', label: 'Background Image', type: 'media' },
    { name: 'ctaText', label: 'CTA Text', type: 'text' },
    { name: 'ctaLink', label: 'CTA Link', type: 'url' },
    { name: 'alignment', label: 'Alignment', type: 'select', config: { options: ['left', 'center', 'right'] }, defaultValue: 'center' },
  ],
  render: ({ content, className = '' }: BlockRenderProps) => {
    const { title, subtitle, backgroundImage, ctaText, ctaLink, alignment } = content as Record<string, unknown>;
    return (
      <section
        className={`relative min-h-screen flex items-center justify-center bg-cover bg-center ${className}`}
        style={{ backgroundImage: backgroundImage ? `url(${backgroundImage})` : undefined }}
      >
        <div className="absolute inset-0 bg-black/40" />
        <div className={`relative z-10 max-w-4xl px-4 text-${alignment} ${alignment === 'left' ? 'ml-auto' : alignment === 'right' ? 'mr-auto' : 'mx-auto'}`}>
          {title && <h1 className="text-4xl md:text-6xl font-bold text-white mb-4">{title}</h1>}
          {subtitle && <p className="text-xl text-white/90 mb-8 max-w-2xl">{subtitle}</p>}
          {ctaText && ctaLink && (
            <a href={ctaLink as string} className="inline-block bg-primary text-primary-foreground px-8 py-3 rounded-lg font-semibold hover:bg-primary/90 transition-colors">
              {ctaText}
            </a>
          )}
        </div>
      </section>
    );
  },
};

// Content Block
const contentBlock: BlockTypeDefinition = {
  type: 'content',
  label: 'Rich Content',
  category: 'content',
  icon: 'file-text',
  fields: [
    { name: 'content', label: 'Content', type: 'richtext', required: true },
  ],
  render: ({ content, className = '' }: BlockRenderProps) => {
    const { content: html } = content as Record<string, unknown>;
    return (
      <div className={`prose prose-lg max-w-none ${className}`} dangerouslySetInnerHTML={{ __html: html as string }} />
    );
  },
};

// Two Column Block
const twoColumnBlock: BlockTypeDefinition = {
  type: 'two-column',
  label: 'Two Columns',
  category: 'layout',
  icon: 'columns',
  fields: [
    { name: 'leftContent', label: 'Left Column', type: 'richtext' },
    { name: 'rightContent', label: 'Right Column', type: 'richtext' },
    { name: 'ratio', label: 'Ratio', type: 'select', config: { options: ['50/50', '60/40', '40/60', '33/66', '66/33'] }, defaultValue: '50/50' },
  ],
  render: ({ content, className = '' }: BlockRenderProps) => {
    const { leftContent, rightContent, ratio } = content as Record<string, unknown>;
    const ratios: Record<string, string> = {
      '50/50': 'grid-cols-1 md:grid-cols-2',
      '60/40': 'grid-cols-1 md:grid-cols-5',
      '40/60': 'grid-cols-1 md:grid-cols-5',
      '33/66': 'grid-cols-1 md:grid-cols-3',
      '66/33': 'grid-cols-1 md:grid-cols-3',
    };
    const leftClass = ratio === '60/40' ? 'md:col-span-3' : ratio === '40/60' ? 'md:col-span-2' : ratio === '66/33' ? 'md:col-span-2' : ratio === '33/66' ? 'md:col-span-1' : '';
    const rightClass = ratio === '60/40' ? 'md:col-span-2' : ratio === '40/60' ? 'md:col-span-3' : ratio === '66/33' ? 'md:col-span-1' : ratio === '33/66' ? 'md:col-span-2' : '';

    return (
      <div className={`grid gap-8 ${ratios[ratio as string] || 'grid-cols-1 md:grid-cols-2'} ${className}`}>
        <div className={`${leftClass} prose`} dangerouslySetInnerHTML={{ __html: leftContent as string }} />
        <div className={`${rightClass} prose`} dangerouslySetInnerHTML={{ __html: rightContent as string }} />
      </div>
    );
  },
};

// Gallery Block
const galleryBlock: BlockTypeDefinition = {
  type: 'gallery',
  label: 'Image Gallery',
  category: 'media',
  icon: 'images',
  fields: [
    { name: 'images', label: 'Images', type: 'gallery', required: true },
    { name: 'columns', label: 'Columns', type: 'select', config: { options: ['2', '3', '4'] }, defaultValue: '3' },
    { name: 'gap', label: 'Gap', type: 'select', config: { options: ['none', 'sm', 'md', 'lg'] }, defaultValue: 'md' },
  ],
  render: ({ content, className = '' }: BlockRenderProps) => {
    const { images, columns, gap } = content as Record<string, unknown>;
    const imagesArray = Array.isArray(images) ? images : [];
    const gapClasses = { none: 'gap-0', sm: 'gap-2', md: 'gap-4', lg: 'gap-8' };

    return (
      <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-${columns} ${gapClasses[gap as keyof typeof gapClasses] || 'gap-4'} ${className}`}>
        {imagesArray.map((img: { url: string; alt?: string; caption?: string }, i: number) => (
          <figure key={i} className="overflow-hidden rounded-lg">
            <img src={img.url} alt={img.alt || ''} className="w-full h-64 object-cover hover:scale-105 transition-transform duration-300" />
            {img.caption && <figcaption className="mt-2 text-sm text-center text-muted-foreground">{img.caption}</figcaption>}
          </figure>
        ))}
      </div>
    );
  },
};

// Call to Action Block
const ctaBlock: BlockTypeDefinition = {
  type: 'cta',
  label: 'Call to Action',
  category: 'marketing',
  icon: 'megaphone',
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'buttonText', label: 'Button Text', type: 'text', required: true },
    { name: 'buttonLink', label: 'Button Link', type: 'url', required: true },
    { name: 'variant', label: 'Variant', type: 'select', config: { options: ['primary', 'secondary', 'outline'] }, defaultValue: 'primary' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color' },
  ],
  render: ({ content, className = '' }: BlockRenderProps) => {
    const { title, description, buttonText, buttonLink, variant, backgroundColor } = content as Record<string, unknown>;
    const variantClasses = {
      primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/90',
      outline: 'border-2 border-primary text-primary hover:bg-primary/10',
    };

    return (
      <section className={`relative p-8 md:p-16 rounded-2xl ${backgroundColor ? `bg-[${backgroundColor}]` : 'bg-muted'} ${className}`}>
        <div className="max-w-2xl mx-auto text-center">
          {title && <h2 className="text-3xl md:text-4xl font-bold mb-4">{title}</h2>}
          {description && <p className="text-lg text-muted-foreground mb-8">{description}</p>}
          {buttonText && buttonLink && (
            <a href={buttonLink as string} className={`inline-block px-8 py-3 rounded-lg font-semibold transition-colors ${variantClasses[variant as keyof typeof variantClasses] || variantClasses.primary}`}>
              {buttonText}
            </a>
          )}
        </div>
      </section>
    );
  },
};

// Register all core blocks
export function registerCoreBlocks(): void {
  blockRegistry.register(heroBlock, { source: 'core' });
  blockRegistry.register(contentBlock, { source: 'core' });
  blockRegistry.register(twoColumnBlock, { source: 'core' });
  blockRegistry.register(galleryBlock, { source: 'core' });
  blockRegistry.register(ctaBlock, { source: 'core' });
}

// Auto-register on import (client-side only)
if (typeof window !== 'undefined') {
  registerCoreBlocks();
}