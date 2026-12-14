import type { FieldTypeExtension } from '../server/db/schema';

/**
 * Shared Block Registry - Single source of truth for block types
 * Used by both Admin (BlocksEditor) and Theme (BlockRenderer)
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
  // Render function is set by theme/client-side code
  render?: (props: BlockRenderProps) => React.ReactElement | null;
  adminComponent?: string; // Path to admin editor component
  previewComponent?: string; // Path to preview component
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

  /**
   * Register a block type
   */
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

  /**
   * Unregister a block type
   */
  unregister(type: string): boolean {
    const result = this.blocks.delete(type);
    if (result) this.notify();
    return result;
  }

  /**
   * Get a block definition by type
   */
  get(type: string): BlockTypeDefinition | undefined {
    return this.blocks.get(type)?.definition;
  }

  /**
   * Get all registered block types
   */
  getAll(): BlockTypeDefinition[] {
    return Array.from(this.blocks.values()).map(b => b.definition);
  }

  /**
   * Get block types by category
   */
  getByCategory(category: string): BlockTypeDefinition[] {
    return this.getAll().filter(b => b.category === category);
  }

  /**
   * Get all categories
   */
  getCategories(): string[] {
    const categories = new Set<string>();
    for (const block of this.blocks.values()) {
      categories.add(block.definition.category);
    }
    return Array.from(categories);
  }

  /**
   * Check if a block type exists
   */
  has(type: string): boolean {
    return this.blocks.has(type);
  }

  /**
   * Subscribe to registry changes
   */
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

  /**
   * Register core blocks (called on init)
   */
  registerCoreBlocks(): void {
    // Core blocks are registered by the theme/client-side code
    // This is a placeholder for future use
  }
}

// Singleton instance
export const blockRegistry = new BlockRegistry();

/**
 * Helper to create a block type from a FieldTypeExtension
 * Used when plugins/themes register field types as blocks
 */
export function createBlockFromFieldType(extension: FieldTypeExtension): BlockTypeDefinition {
  // configSchema is jsonb, may contain { fields: [...] }
  const configSchema = extension.configSchema as { fields?: Array<{ name: string; label: string; type: string; required?: boolean; config?: Record<string, unknown>; validation?: Record<string, unknown> }> } | undefined;

  return {
    type: extension.type.replace(/^block:/, ''),
    label: extension.label,
    category: extension.category,
    icon: extension.icon ?? undefined,
    fields: configSchema?.fields?.map(f => ({
      name: f.name,
      label: f.label,
      type: f.type,
      required: f.required,
      config: f.config,
      validation: f.validation,
    })) ?? [],
    render: undefined, // Must be set by theme
  };
}

/**
 * Register a block from a plugin
 */
export function registerPluginBlock(pluginName: string, definition: BlockTypeDefinition): void {
  blockRegistry.register(definition, { source: 'plugin', pluginName });
}

/**
 * Register a block from a theme
 */
export function registerThemeBlock(definition: BlockTypeDefinition): void {
  blockRegistry.register(definition, { source: 'theme' });
}

/**
 * Get block renderer for a block type (used by theme SSR)
 */
export function getBlockRenderer(type: string): BlockTypeDefinition['render'] | undefined {
  return blockRegistry.get(type)?.render;
}

/**
 * Get all block types for admin UI (BlocksEditor)
 */
export function getAdminBlockTypes(): Array<{ type: string; label: string; fields: BlockField[] }> {
  return blockRegistry.getAll().map((b: BlockTypeDefinition) => ({
    type: b.type,
    label: b.label,
    fields: b.fields,
  }));
}