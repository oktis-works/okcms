import { cn } from '../lib/utils';

interface BlockRendererProps {
  block: { id: string; name: string; type: string; content: Record<string, unknown> };
}

/**
 * Block rendering registry by type.
 * Core block types have dedicated components; any other registered block type
 * (for example one provided by a plugin) is rendered by GenericBlock.
 */
export function BlockRenderer({ block }: BlockRendererProps) {
  switch (block.type) {
    case 'hero':
      return <HeroBlock content={block.content as HeroContent} />;
    case 'cta':
      return <CtaBlock content={block.content as CtaContent} />;
    case 'gallery':
      return <GalleryBlock content={block.content as GalleryContent} />;
    case 'text':
      return <TextBlock content={block.content as TextContent} />;
    case 'image':
      return <ImageBlock content={block.content as ImageContent} />;
    default:
      return <GenericBlock block={block} />;
  }
}

// ---------------- Content types per block ----------------

interface HeroContent {
  title?: string;
  subtitle?: string;
  ctaText?: string;
  ctaLink?: string;
  backgroundImage?: string;
}

interface CtaContent {
  title?: string;
  text?: string;
  buttonText?: string;
  buttonLink?: string;
}

interface GalleryContent {
  title?: string;
  images?: string[];
}

interface TextContent {
  content?: string;
}

interface ImageContent {
  image?: string;
  caption?: string;
}

// ---------------- Componentes de bloco ----------------

function HeroBlock({ content }: { content: HeroContent }) {
  return (
    <section
      className={cn(
        'relative flex min-h-[60vh] items-center justify-center overflow-hidden bg-cover bg-center',
        content.backgroundImage && 'bg-cover bg-center'
      )}
      style={content.backgroundImage ? { backgroundImage: `url(${content.backgroundImage})` } : undefined}
    >
      {content.backgroundImage && <div className="absolute inset-0 bg-black/40" aria-hidden="true" />}
      <div className="relative z-10 mx-auto max-w-5xl px-4 py-16 text-center">
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white">
          {content.title || 'Hero Section'}
        </h1>
        {content.subtitle && (
          <p className="mt-4 max-w-2xl mx-auto text-lg text-white/90">{content.subtitle}</p>
        )}
        {content.ctaText && (
          <a
            href={content.ctaLink || '#'}
            className="mt-8 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-8 py-3 text-lg font-medium text-primary-foreground hover:bg-primary/90"
          >
            {content.ctaText}
          </a>
        )}
      </div>
    </section>
  );
}

function CtaBlock({ content }: { content: CtaContent }) {
  return (
    <section className="py-16 bg-primary">
      <div className="mx-auto max-w-3xl px-4 text-center">
        <h2 className="text-3xl sm:text-4xl font-bold text-primary-foreground mb-4">{content.title || 'Call to Action'}</h2>
        {content.text && <p className="text-primary-foreground/90 mb-8">{content.text}</p>}
        {content.buttonText && (
          <a
            href={content.buttonLink || '#'}
            className="inline-flex items-center justify-center rounded-lg bg-white px-8 py-3 text-sm font-medium text-primary hover:bg-primary/90"
          >
            {content.buttonText}
          </a>
        )}
      </div>
    </section>
  );
}

function GalleryBlock({ content }: { content: GalleryContent }) {
  const images = content.images || [];
  return (
    <section className="py-16">
      <div className="mx-auto max-w-5xl px-4">
        {content.title && <h2 className="text-3xl font-bold mb-8">{content.title}</h2>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((src, i) => (
            <div key={i} className="aspect-square rounded-xl overflow-hidden border bg-background">
              <img src={src} alt={`Galeria ${i + 1}`} className="w-full h-full object-cover" />
            </div>
          ))}
          {images.length === 0 && (
            <div className="col-span-3 flex items-center justify-center h-48 rounded-xl border border-dashed bg-muted/50 text-muted-foreground text-sm">
              Sem imagens configuradas
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function TextBlock({ content }: { content: TextContent }) {
  return (
    <section className="py-16">
      <div className="mx-auto max-w-2xl px-4">
        <div className="prose prose-lg dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: String(content.content || '') }} />
      </div>
    </section>
  );
}

type GenericContent = Record<string, unknown>;

function firstString(content: GenericContent, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = content[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return undefined;
}

/**
 * Renders block types that do not have a dedicated component, using the common
 * content keys so plugin-registered blocks still show their data on the site.
 */
function GenericBlock({ block }: BlockRendererProps) {
  const content = block.content ?? {};
  const title = firstString(content, ['title', 'heading', 'name']);
  const text = firstString(content, ['text', 'content', 'body', 'description']);
  const image = firstString(content, ['image', 'src', 'url']);
  const link = firstString(content, ['link', 'buttonLink', 'ctaLink', 'href']);
  const buttonText = firstString(content, ['buttonText', 'ctaText']);
  const images = Array.isArray(content.images)
    ? content.images.filter((value): value is string => typeof value === 'string' && value.length > 0)
    : [];
  const isEmpty = !title && !text && !image && images.length === 0;

  return (
    <section className="py-16">
      <div className="mx-auto max-w-3xl px-4 space-y-6">
        {title && <h2 className="text-3xl font-bold">{title}</h2>}
        {image && (
          <img
            src={image}
            alt={firstString(content, ['alt', 'caption']) ?? title ?? block.name}
            className="w-full rounded-xl border object-cover"
          />
        )}
        {images.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((src, index) => (
              <div key={`${src}-${index}`} className="aspect-square overflow-hidden rounded-xl border bg-background">
                <img src={src} alt={`${block.name} ${index + 1}`} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        )}
        {text && <p className="whitespace-pre-line text-muted-foreground">{text}</p>}
        {buttonText && (
          <a
            href={link || '#'}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            {buttonText}
          </a>
        )}
        {isEmpty && (
          <div className="rounded-xl border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            {block.name}
          </div>
        )}
      </div>
    </section>
  );
}

function ImageBlock({ content }: { content: ImageContent }) {
  if (!content.image) return null;
  return (
    <figure className="py-16 mx-auto max-w-3xl px-4">
      <div className="rounded-xl overflow-hidden border bg-background">
        <img src={content.image} alt={content.caption ?? 'Imagem'} className="w-full h-auto block" />
      </div>
      {content.caption && (
        <figcaption className="mt-2 text-sm text-muted-foreground text-center">{content.caption}</figcaption>
      )}
    </figure>
  );
}
