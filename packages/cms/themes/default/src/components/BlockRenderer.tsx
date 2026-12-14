import { cn } from '../lib/utils';
import { blockRegistry, type BlockRenderProps, type BlockTypeDefinition } from '../blocks/registry';

interface BlockRendererProps {
  block: { id: string; name: string; type: string; content: Record<string, unknown> };
  settings?: Record<string, unknown>;
}

/**
 * Dynamic Block Renderer using shared registry
 * Looks up block type in registry, falls back to GenericBlock
 */
export function BlockRenderer({ block, settings }: BlockRendererProps) {
  const blockDef = blockRegistry.get(block.type);

  if (blockDef?.render) {
    const props: BlockRenderProps = {
      content: block.content,
      settings,
      className: '',
    };
    return blockDef.render(props);
  }

  // Fallback to generic renderer
  return <GenericBlock block={block} />;
}

// ---------------- Generic fallback block ----------------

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

/**
 * Helper to register theme-specific block overrides
 * Themes can call this during initialization to customize core blocks
 */
export function registerThemeBlockOverride(definition: BlockTypeDefinition): void {
  blockRegistry.register(definition, { source: 'theme' });
}

/**
 * Get all registered block types for debugging
 */
export function getRegisteredBlocks(): BlockTypeDefinition[] {
  return blockRegistry.getAll();
}