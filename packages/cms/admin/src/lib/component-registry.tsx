import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from '@/hooks/useTranslation';
import { registerNamespace } from '@/hooks/translation-context';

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
  component: ReactNode | ComponentType<Record<string, unknown>>;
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

interface PluginSlotRecord {
  slotName: string;
  componentId: string;
  config: Record<string, unknown> | null;
}

interface PluginWithSlots {
  id: string;
  slug: string;
  enabled: boolean;
  manifest?: { i18nNamespace?: string } | null;
  slots?: PluginSlotRecord[];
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

/**
 * Components registered by plugin admin bundles.
 *
 * Keys follow the contract documented in PLUGIN.md:
 * `<plugin-slug>:<componentId>` (e.g. `seo-tools:SeoToolsMetaBox`).
 * A `<slotName>:<componentId>` key is also accepted as a fallback.
 */
const pluginComponents = new Map<string, ComponentType<Record<string, unknown>>>();
const componentListeners = new Set<() => void>();

function notifyComponentsChanged() {
  for (const listener of componentListeners) listener();
}

function subscribeAdminComponents(listener: () => void): () => void {
  componentListeners.add(listener);
  return () => {
    componentListeners.delete(listener);
  };
}

/**
 * Entry point used by plugin admin bundles (see PLUGIN.md §5).
 * Bundles are built as IIFE with the admin SDK externalized, so this function
 * is reached through `window.OkCMSAdminSDK.registerAdminComponents`.
 */
export function registerAdminComponents(
  components: Record<string, ComponentType<Record<string, unknown>>>
): void {
  const { t: _t } = useTranslation();
  let registered = 0;
  for (const [key, component] of Object.entries(components)) {
    if (typeof component !== 'function' && typeof component !== 'object') continue;
    pluginComponents.set(key, component);
    registered += 1;
  }
  if (registered > 0) notifyComponentsChanged();
}

export function getAdminComponent(
  key: string
): ComponentType<Record<string, unknown>> | undefined {
  const { t: _t } = useTranslation();
  return pluginComponents.get(key);
}

export function getAllAdminComponents(): Record<string, ComponentType<Record<string, unknown>>> {
  const { t: _t } = useTranslation();
  return Object.fromEntries(pluginComponents);
}

// ---------------------------------------------------------------------------
// Field type components (plugin fields)
// ---------------------------------------------------------------------------

/**
 * Resolves a field type component by its stable key `<pluginSlug>:<fieldType>`.
 * If the component is not yet registered, the plugin admin bundle is loaded
 * (triggered by the field type registration, not by plugin slots) and the
 * component is looked up again. Bundle absence produces a controlled error:
 * the caller must render a controlled fallback, never a silent generic input.
 */
export async function getFieldTypeComponent(
  key: string
): Promise<ComponentType<Record<string, unknown>> | undefined> {
  const existing = pluginComponents.get(key);
  if (existing) return existing;

  // Extract plugin slug from the key: "meu-plugin:mermaid" → "meu-plugin"
  const pluginSlug = key.split(':')[0];
  if (!pluginSlug) return undefined;

  try {
    await loadPluginAdminBundle(pluginSlug);
  } catch {
    // Bundle failed to load. Return undefined so the caller renders a
    // controlled fallback (error UI), never a silent generic input.
    return undefined;
  }

  return pluginComponents.get(key);
}

/**
 * Registers a field type component under its stable key `<pluginSlug>:<fieldType>`.
 * Called by plugin admin bundles (via registerAdminComponents) or dynamically.
 */
export function registerFieldTypeComponent(
  key: string,
  component: ComponentType<Record<string, unknown>>
): void {
  if (typeof component !== 'function' && typeof component !== 'object') return;
  pluginComponents.set(key, component);
  notifyComponentsChanged();
}

/**
 * Plugin admin bundles are emitted by scripts/build-plugin.ts as
 * `dist/plugins/<slug>/admin/index.js`.
 * Loading is deduplicated per slug so a re-render never injects a second script.
 */
const EMPTY_PLUGINS: PluginWithSlots[] = [];

const loadedBundles = new Set<string>();
const loadingBundles = new Map<string, Promise<void>>();
const failedBundles = new Set<string>();

export function getFailedBundles(): string[] {
  const { t: _t } = useTranslation();
  return [...failedBundles];
}

export function loadPluginAdminBundle(slug: string): Promise<void> {
  if (loadedBundles.has(slug)) return Promise.resolve();
  const inFlight = loadingBundles.get(slug);
  if (inFlight) return inFlight;

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `/plugins/${encodeURIComponent(slug)}/admin/index.js`;
    script.async = true;
    script.dataset.okcmsPluginBundle = slug;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error(`Failed to load the plugin admin bundle "${slug}"`));
    document.head.appendChild(script);
  })
    .then(() => {
      loadedBundles.add(slug);
    })
    .catch((error: Error) => {
      failedBundles.add(slug);
      console.warn(error.message);
      throw error;
    })
    .finally(() => {
      loadingBundles.delete(slug);
    });

  loadingBundles.set(slug, promise);
  return promise;
}

export interface AdminPagesMap {
  [pageSlug: string]: React.ComponentType<any>;
}

export function getPluginAdminPages(slug: string): AdminPagesMap | null {
  const globalName = `${slug.replace(/[^a-zA-Z0-9_$]/g, '_')}Admin`;
  // @ts-ignore
  const bundleGlobal: { adminPages?: AdminPagesMap } = window[globalName];
  return bundleGlobal?.adminPages ?? null;
}

const SlotRegistryContext = createContext<{
  registry: SlotRegistry;
  registerSlot: (slot: SlotComponent) => void;
  unregisterSlot: (pluginId: string, slotName: SlotName, componentId: string) => void;
  getSlots: (slotName: SlotName) => SlotComponent[];
  isLoading: boolean;
}>(null as any);

function byPriority(a: SlotComponent, b: SlotComponent) {
  return (b.priority || 0) - (a.priority || 0);
}

export function SlotProvider({ children }: { children: ReactNode }) {
  const { t: _t } = useTranslation();
  const [manualSlots, setManualSlots] = useState<SlotRegistry>(emptyRegistry);
  const [failedSlugs, setFailedSlugs] = useState<string[]>([]);
  const [componentsVersion, setComponentsVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Plugin slots need an authenticated session; querying them on the login
  // page only produces 401 responses.
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { data: pluginsData, isLoading: pluginsLoading } = useQuery<PluginWithSlots[]>({
    queryKey: ['plugin-slots'],
    enabled: isAuthenticated && !authLoading,
    queryFn: async () => {
      const response = await api.get('/api/v1/plugins?limit=100');
      return response.data.data;
    },
  });

  // Stable fallback: a fresh `[]` on every render retriggers the effect below.
  const plugins = pluginsData ?? EMPTY_PLUGINS;

  useEffect(() => subscribeAdminComponents(() => setComponentsVersion((v) => v + 1)), []);

  useEffect(() => {
    if (pluginsLoading) return;

    const slugs = new Set<string>();
    for (const plugin of plugins) {
      if (!plugin.enabled) continue;
      const i18nNamespace = plugin.manifest?.i18nNamespace?.trim() || `plugin.${plugin.slug}`;
      registerNamespace(i18nNamespace);
      if ((plugin.slots ?? []).length > 0) slugs.add(plugin.slug);
    }

    if (slugs.size === 0) {
      // Keep the previous array when it is already empty: a new `[]` on every
      // render would retrigger this effect without end.
      setFailedSlugs((previous) => (previous.length === 0 ? previous : []));
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    void Promise.all(
      [...slugs].map(async (slug) => {
        try {
          await loadPluginAdminBundle(slug);
          return null;
        } catch {
          return slug;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      setFailedSlugs(results.filter((slug): slug is string => slug !== null));
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [plugins, pluginsLoading]);

  const derivedRegistry = useMemo(() => {
    const next: SlotRegistry = {
      sidebar: [],
      dashboardWidget: [],
      metaBox: [],
      actionLink: [],
      column: [],
      fieldType: [],
      editor: [],
    };

    for (const plugin of plugins) {
      if (!plugin.enabled) continue;

      for (const slot of plugin.slots ?? []) {
        const slotName = slot.slotName as SlotName;
        const bucket = next[slotName];
        if (!bucket) continue;

        const config = slot.config ?? {};
        const Registered =
          getAdminComponent(`${plugin.slug}:${slot.componentId}`) ??
          getAdminComponent(`${slotName}:${slot.componentId}`);

        bucket.push({
          pluginId: plugin.id,
          pluginSlug: plugin.slug,
          slotName,
          componentId: slot.componentId,
          component:
            Registered ??
            (() => (
              <PluginSlotFallback
                pluginSlug={plugin.slug}
                componentId={slot.componentId}
                bundleFailed={failedSlugs.includes(plugin.slug)}
              />
            )),
          config,
          priority: Number(config.priority) || 0,
        });
      }
    }

    for (const key of Object.keys(next) as SlotName[]) {
      next[key].sort(byPriority);
    }

    return next;
  }, [plugins, componentsVersion, failedSlugs]);

  const registry = useMemo<SlotRegistry>(() => {
    const merged = { ...derivedRegistry };
    for (const key of Object.keys(merged) as SlotName[]) {
      merged[key] = [...manualSlots[key], ...derivedRegistry[key]].sort(byPriority);
    }
    return merged;
  }, [manualSlots, derivedRegistry]);

  const registerSlot = useCallback((slot: SlotComponent) => {
    setManualSlots((prev) => {
      if (!prev[slot.slotName]) return prev;
      const exists = prev[slot.slotName].some(
        (s) => s.pluginId === slot.pluginId && s.componentId === slot.componentId
      );
      if (exists) return prev;

      return {
        ...prev,
        [slot.slotName]: [...prev[slot.slotName], slot].sort(byPriority),
      };
    });
  }, []);

  const unregisterSlot = useCallback(
    (pluginId: string, slotName: SlotName, componentId: string) => {
      setManualSlots((prev) => {
        if (!prev[slotName]) return prev;
        return {
          ...prev,
          [slotName]: prev[slotName].filter(
            (s) => !(s.pluginId === pluginId && s.componentId === componentId)
          ),
        };
      });
    },
    []
  );

  const getSlots = useCallback((slotName: SlotName) => registry[slotName] || [], [registry]);

  return (
    <SlotRegistryContext.Provider
      value={{ registry, registerSlot, unregisterSlot, getSlots, isLoading }}
    >
      {children}
    </SlotRegistryContext.Provider>
  );
}

export function useSlotRegistry() {
  const { t: _t } = useTranslation();
  const context = useContext(SlotRegistryContext);
  if (!context) {
    throw new Error('useSlotRegistry must be used within a SlotProvider');
  }
  return context;
}

// Shown when a plugin declares a slot but its admin bundle did not register a
// component for it (missing bundle, failed download or wrong component id).
function PluginSlotFallback({
  pluginSlug,
  componentId,
  bundleFailed,
}: {
  pluginSlug: string;
  componentId: string;
  bundleFailed: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="p-4 border border-dashed rounded-lg bg-muted/30 text-center text-sm text-muted-foreground">
      <div className="font-medium mb-1">Plugin: {pluginSlug}</div>
      <div>Componente: {componentId}</div>
      <div className="text-xs mt-2">
        {bundleFailed
          ? t('cms.notifications.pluginBundleFailed')
          : t('cms.notifications.pluginNotRegistered')}
      </div>
    </div>
  );
}

// Slot Renderer Components
export function renderSidebarSlots(): ReactNode[] {
  const { t } = useTranslation();
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) {
    return [
      <div key="loading" className="p-2 text-center text-xs text-muted-foreground">
        {t('cms.common.loading')}
      </div>,
    ];
  }
  return getSlots('sidebar').map((slot) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}`} slot={slot} t={t} />
  ));
}

export function renderDashboardWidgets(): ReactNode[] {
  const { t } = useTranslation();
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];
  return getSlots('dashboardWidget').map((slot) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}`} slot={slot} t={t} />
  ));
}

export function renderMetaBoxes(context?: string): ReactNode[] {
  const { t } = useTranslation();
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];

  return getSlots('metaBox')
    .filter((slot) => {
      if (!context) return true;
      if (slot.config.context === context) return true;
      const screens = slot.config.screens;
      return Array.isArray(screens) && screens.includes(context);
    })
    .map((slot) => <SlotWrapper key={`${slot.pluginId}-${slot.componentId}`} slot={slot} t={t} />);
}

export function renderActionLinks(): ReactNode[] {
  const { t } = useTranslation();
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];
  return getSlots('actionLink').map((slot) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}`} slot={slot} t={t} />
  ));
}

export function renderColumnExtensions(): ReactNode[] {
  const { t } = useTranslation();
  const { getSlots, isLoading } = useSlotRegistry();
  if (isLoading) return [];
  return getSlots('column').map((slot) => (
    <SlotWrapper key={`${slot.pluginId}-${slot.componentId}`} slot={slot} t={t} />
  ));
}

function SlotWrapper({ slot, t }: { slot: SlotComponent; t: (key: string, params?: Record<string, string | number>) => string }) {
  const Component = typeof slot.component === 'function' ? slot.component : null;

  return (
    <SlotErrorBoundary pluginSlug={slot.pluginSlug} componentId={slot.componentId} t={t}>
      <div
        data-plugin-slot={slot.slotName}
        data-plugin-id={slot.pluginId}
        data-component-id={slot.componentId}
      >
        {Component ? <Component config={slot.config} /> : (slot.component as ReactNode)}
      </div>
    </SlotErrorBoundary>
  );
}

class SlotErrorBoundary extends Component<
  { pluginSlug: string; componentId: string; children: ReactNode; t: (key: string, params?: Record<string, string | number>) => string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      `Failed to render component ${this.props.componentId} from plugin ${this.props.pluginSlug}:`,
      error,
      info.componentStack
    );
  }

  render() {
    if (this.state.error) {
      const { t } = this.props;
      return (
        <Alert variant="destructive">
          <AlertTitle>{t('cms.notifications.errorRenderingPlugin')}</AlertTitle>
          <AlertDescription>
            {t('notifications.pluginRenderFailed', { componentId: this.props.componentId, pluginSlug: this.props.pluginSlug, error: this.state.error.message })}
          </AlertDescription>
        </Alert>
      );
    }
    return this.props.children;
  }
}

/**
 * Registers a plugin's components outside of the bundle entry point
 * (e.g. from a module loaded lazily by the plugin itself).
 */
export function withSlotRegistration<T extends Record<string, any>>(
  PluginComponents: T,
  pluginId: string,
  pluginSlug: string
): T {
  const prefixed: Record<string, ComponentType<Record<string, unknown>>> = {};
  for (const [componentId, component] of Object.entries(PluginComponents)) {
    prefixed[`${pluginSlug}:${componentId}`] = component;
  }
  registerAdminComponents(prefixed);
  return PluginComponents;
}

/**
 * Hook for plugin pages that receive components from configuration instead of
 * a static import. Registers each component under `<pluginSlug>:<componentId>`.
 */
export function useRegisterPluginComponents(
  _pluginId: string,
  pluginSlug: string,
  components: Record<string, ComponentType<Record<string, unknown>>>
) {
  const { t: _t } = useTranslation();
  useEffect(() => {
    const prefixed: Record<string, ComponentType<Record<string, unknown>>> = {};
    for (const [componentId, component] of Object.entries(components)) {
      prefixed[`${pluginSlug}:${componentId}`] = component;
    }
    registerAdminComponents(prefixed);
  }, [pluginSlug, components]);
}
