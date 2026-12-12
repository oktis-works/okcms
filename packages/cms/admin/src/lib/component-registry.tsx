import { createContext, useContext, ReactNode, useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';

export type SlotName = 
  | 'sidebar' 
  | 'dashboardWidget' 
  | 'metaBox' 
  | 'actionLink' 
  | 'column' 
  | 'fieldType' 
  | 'editor';

export interface SlotComponent {
  pluginId: string;
  pluginSlug: string;
  slotName: SlotName;
  componentId: string;
  component: ReactNode | (() => ReactNode);
  config: Record<string, unknown>;
  priority?: number;
}

export interface SlotRegistry {
  sidebar: SlotComponent[];
  dashboardWidget: SlotComponent[];
  metaBox: SlotComponent[];
  actionLink: SlotComponent[];
  column: SlotComponent[];
  fieldType: SlotComponent[];
  editor: SlotComponent[];
}

const emptyRegistry: SlotRegistry = {
  sidebar: [],
  dashboardWidget: [],
  metaBox: [],
  actionLink: [],
  column: [],
  fieldType: [],
  editor: [],
};

const SlotRegistryContext = createContext<{
  registry: SlotRegistry;
  registerSlot: (slot: SlotComponent) => void;
  unregisterSlot: (pluginId: string, slotName: SlotName, componentId: string) => void;
  getSlots: (slotName: SlotName) => SlotComponent[];
  isLoading: boolean;
}>(null as any);

export function SlotProvider({ children }: { children: ReactNode }) {
  const [registry, setRegistry] = useState<SlotRegistry>(emptyRegistry);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch plugin slots from API
  const { data: slotsData, isLoading: slotsLoading } = useQuery({
    queryKey: ['plugin-slots'],
    queryFn: async () => {
      const response = await api.get('/api/v1/plugins?limit=100');
      return response.data.data;
    },
  });

  useEffect(() => {
    if (slotsData && !slotsLoading) {
      const newRegistry: SlotRegistry = { ...emptyRegistry };
      
      for (const plugin of slotsData) {
        if (!plugin.enabled) continue;
        
        for (const slot of plugin.slots || []) {
          const slotName = slot.slotName as SlotName;
          if (!newRegistry[slotName]) continue;

          // Dynamic import of plugin component
          let component: ReactNode | (() => ReactNode) = null;
          
          try {
            // The plugin admin bundle should be loaded and register itself
            // For now, we store the config and let the plugin register its components
            newRegistry[slotName].push({
              pluginId: plugin.id,
              pluginSlug: plugin.slug,
              slotName,
              componentId: slot.componentId,
              component: () => <PluginSlotPlaceholder pluginSlug={plugin.slug} componentId={slot.componentId} config={slot.config} />,
              config: slot.config,
              priority: slot.config.priority as number || 0,
            });
          } catch (e) {
            console.warn(`Failed to load slot ${slot.componentId} from plugin ${plugin.slug}`, e);
          }
        }
      }

      // Sort by priority
      for (const key of Object.keys(newRegistry) as SlotName[]) {
        newRegistry[key].sort((a, b) => (b.priority || 0) - (a.priority || 0));
      }

      setRegistry(newRegistry);
      setIsLoading(false);
    }
  }, [slotsData, slotsLoading]);

  const registerSlot = useCallback((slot: SlotComponent) => {
    setRegistry(prev => {
      const newRegistry = { ...prev };
      if (!newRegistry[slot.slotName]) return prev;
      
      // Check if already registered
      const exists = newRegistry[slot.slotName].some(
        s => s.pluginId === slot.pluginId && s.componentId === slot.componentId
      );
      if (exists) return prev;

      newRegistry[slot.slotName] = [
        ...newRegistry[slot.slotName],
        slot,
      ].sort((a, b) => (b.priority || 0) - (a.priority || 0));
      
      return newRegistry;
    });
  }, []);

  const unregisterSlot = useCallback((pluginId: string, slotName: SlotName, componentId: string) => {
    setRegistry(prev => {
      const newRegistry = { ...prev };
      if (!newRegistry[slotName]) return prev;
      
      newRegistry[slotName] = newRegistry[slotName].filter(
        s => !(s.pluginId === pluginId && s.componentId === componentId)
      );
      
      return newRegistry;
    });
  }, []);

  const getSlots = useCallback((slotName: SlotName) => {
    return registry[slotName] || [];
  }, [registry]);

  return (
    <SlotRegistryContext.Provider value={{ registry, registerSlot, unregisterSlot, getSlots, isLoading }}>
      {children}
    </SlotRegistryContext.Provider>
  );
}

export function useSlotRegistry() {
  const context = useContext(SlotRegistryContext);
  if (!context) {
    throw new Error('useSlotRegistry must be used within a SlotProvider');
  }
  return context;
}

// Placeholder component shown while plugin bundle loads
function PluginSlotPlaceholder({ pluginSlug, componentId, config }: { pluginSlug: string; componentId: string; config: Record<string, unknown> }) {
  return (
    <div className="p-4 border rounded-lg bg-muted/30 text-center text-sm text-muted-foreground">
      <div className="font-medium mb-1">Plugin: {pluginSlug}</div>
      <div>Component: {componentId}</div>
      <div className="text-xs mt-2">Carregando componente do plugin...</div>
    </div>
  );
}

// Slot Renderer Components
export function renderSidebarSlots(): ReactNode[] {
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [<div key="loading" className="p-2 text-center text-muted-foreground">Carregando...</div>];
  
  const slots = getSlots('sidebar');
  return slots.map((slot, index) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}-${index}`} slot={slot} />
  ));
}

export function renderDashboardWidgets(): ReactNode[] {
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];
  
  const slots = getSlots('dashboardWidget');
  return slots.map((slot, index) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}-${index}`} slot={slot} />
  ));
}

export function renderMetaBoxes(context?: string): ReactNode[] {
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];
  
  const slots = getSlots('metaBox');
  return slots
    .filter(slot => {
      if (!context) return true;
      if (slot.config.context === context) return true;
      const screens = slot.config.screens;
      return Array.isArray(screens) && screens.includes(context);
    })
    .map((slot, index) => (
      <SlotWrapper key={`${slot.pluginId}-${slot.componentId}-${index}`} slot={slot} />
    ));
}

export function renderActionLinks(): ReactNode[] {
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];
  
  const slots = getSlots('actionLink');
  return slots.map((slot, index) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}-${index}`} slot={slot} />
  ));
}

export function renderColumnExtensions(): ReactNode[] {
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];
  
  const slots = getSlots('column');
  return slots.map((slot, index) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}-${index}`} slot={slot} />
  ));
}

function SlotWrapper({ slot }: { slot: SlotComponent }) {
  try {
    const component = typeof slot.component === 'function' ? slot.component() : slot.component;
    return (
      <div data-plugin-slot={slot.slotName} data-plugin-id={slot.pluginId} data-component-id={slot.componentId}>
        {component}
      </div>
    );
  } catch (error) {
    console.error(`Error rendering slot ${slot.componentId} from plugin ${slot.pluginSlug}:`, error);
    return (
      <div className="p-4 border border-red-200 bg-red-50 rounded-lg text-red-800 text-sm">
        Erro ao renderizar componente do plugin {slot.pluginSlug}: {slot.componentId}
      </div>
    );
  }
}

// Higher-order component for plugin authors to register their components
export function withSlotRegistration<T extends Record<string, any>>(
  PluginComponents: T,
  pluginId: string,
  pluginSlug: string
): T {
  const { registerSlot } = useSlotRegistry();
  
  // This would be called by the plugin's admin entry point
  // For now, it's a placeholder for the pattern
  
  return PluginComponents;
}

// Hook for plugins to register their components at runtime
export function useRegisterPluginComponents(
  pluginId: string,
  pluginSlug: string,
  components: Record<string, () => ReactNode>
) {
  const { registerSlot, unregisterSlot } = useSlotRegistry();
  
  useEffect(() => {
    // Register all components
    for (const [componentId, componentFactory] of Object.entries(components)) {
      registerSlot({
        pluginId,
        pluginSlug,
        slotName: 'metaBox', // Default, plugins should specify
        componentId,
        component: componentFactory,
        config: {},
      });
    }
    
    return () => {
      for (const componentId of Object.keys(components)) {
        // Note: we don't know the slotName here, so this is simplified
        // In practice, plugins should call unregisterSlot with full details
      }
    };
  }, [pluginId, pluginSlug, components, registerSlot]);
}