import { cn } from '../lib/utils';

interface BlockRendererProps {
  block: { id: string; name: string; type: string; content: Record<string, unknown> };
}

/**
 * Registro de renderização de blocos por tipo.
 * Cada tipo de bloco (hero, cta, gallery, text, image) tem seu próprio componente.
 * Para adicionar um novo tipo de bloco, crie o componente e adicione o case abaixo.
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
      return (
        <div className="p-4 rounded-lg border bg-muted/30">
          <h3 className="font-medium">{block.name}</h3>
          <p className="text-sm text-muted-foreground">{block.type}</p>
          <pre className="mt-2 text-xs overflow-auto">{JSON.stringify(block.content, null, 2)}</pre>
        </div>
      );
  }
}

// ---------------- Tipos de conteúdo por bloco ----------------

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
