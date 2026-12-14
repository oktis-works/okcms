'use client';

import { useEffect, useState, useCallback } from 'react';
import { blockRegistry, type BlockTypeDefinition, type BlockField } from '@/lib/blocks/registry';

interface UseBlockRegistryReturn {
  blockTypes: Array<{ type: string; label: string; fields: BlockField[] }>;
  getBlock: (type: string) => BlockTypeDefinition | undefined;
  hasBlock: (type: string) => boolean;
  categories: string[];
  getByCategory: (category: string) => BlockTypeDefinition[];
  refresh: () => void;
}

export function useBlockRegistry(): UseBlockRegistryReturn {
  const [_, setTick] = useState(0);

  const refresh = useCallback(() => {
    setTick(t => t + 1);
  }, []);

  useEffect(() => {
    return blockRegistry.subscribe(refresh);
  }, [refresh]);

  return {
    blockTypes: blockRegistry.getAll().map(b => ({
      type: b.type,
      label: b.label,
      fields: b.fields,
    })),
    getBlock: (type: string) => blockRegistry.get(type),
    hasBlock: (type: string) => blockRegistry.has(type),
    categories: blockRegistry.getCategories(),
    getByCategory: (category: string) => blockRegistry.getByCategory(category),
    refresh,
  };
}

/**
 * Register a block type (for plugins/themes to use)
 * This should be called during app initialization
 */
export function registerBlock(definition: BlockTypeDefinition, source: 'core' | 'plugin' | 'theme' = 'core', pluginName?: string): void {
  blockRegistry.register(definition, { source, pluginName });
}