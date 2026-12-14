/**
 * Admin Block Registry - Client-side block type registry
 * Used by BlocksEditor and other admin components
 */

export interface BlockField {
  name: string;
  label: string;
  type: string;
  required?: boolean;
  defaultValue?: unknown;
  config?: Record<string, unknown>;
  validation?: Record<string, unknown>;
}

export interface BlockTypeDefinition {
  type: string;
  label: string;
  category: string;
  icon?: string;
  fields: BlockField[];
  render?: (props: BlockRenderProps) => React.ReactElement | null;
  adminComponent?: string;
  previewComponent?: string;
}

export interface BlockRenderProps {
  content: Record<string, unknown>;
  settings?: Record<string, unknown>;
  className?: string;
}

export interface BlockRegistration {
  type: string;
  definition: BlockTypeDefinition;
  registeredAt: Date;
  registeredBy: 'core' | 'plugin' | 'theme';
  pluginName?: string;
}

class BlockRegistry {
  private blocks = new Map<string, BlockRegistration>();
  private listeners = new Set<() => void>();

  register(definition: BlockTypeDefinition, options: { source: 'core' | 'plugin' | 'theme'; pluginName?: string } = { source: 'core' }): void {
    if (this.blocks.has(definition.type)) {
      console.warn(`[BlockRegistry] Block type "${definition.type}" already registered, overwriting`);
    }

    this.blocks.set(definition.type, {
      type: definition.type,
      definition,
      registeredAt: new Date(),
      registeredBy: options.source,
      pluginName: options.pluginName,
    });

    this.notify();
  }

  unregister(type: string): boolean {
    const result = this.blocks.delete(type);
    if (result) this.notify();
    return result;
  }

  get(type: string): BlockTypeDefinition | undefined {
    return this.blocks.get(type)?.definition;
  }

  getAll(): BlockTypeDefinition[] {
    return Array.from(this.blocks.values()).map(b => b.definition);
  }

  getByCategory(category: string): BlockTypeDefinition[] {
    return this.getAll().filter(b => b.category === category);
  }

  getCategories(): string[] {
    const categories = new Set<string>();
    for (const block of this.blocks.values()) {
      categories.add(block.definition.category);
    }
    return Array.from(categories);
  }

  has(type: string): boolean {
    return this.blocks.has(type);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        console.error('[BlockRegistry] Listener error:', e);
      }
    }
  }
}

export const blockRegistry = new BlockRegistry();

export function getAdminBlockTypes(): Array<{ type: string; label: string; fields: BlockField[] }> {
  return blockRegistry.getAll().map((b: BlockTypeDefinition) => ({
    type: b.type,
    label: b.label,
    fields: b.fields,
  }));
}

export function registerBlock(definition: BlockTypeDefinition, source: 'core' | 'plugin' | 'theme' = 'core', pluginName?: string): void {
  blockRegistry.register(definition, { source, pluginName });
}