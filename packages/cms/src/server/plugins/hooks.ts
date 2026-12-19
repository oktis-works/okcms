import { SpanKind, SpanStatusCode } from '@opentelemetry/api';
import { logger } from '../utils/logger';
import { registerPublicRoute } from '../modules/public-routes';
import { withSpan } from '../tracing';
import { db } from '../db';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type HookName = string;

export type HookHandler = (payload: Record<string, unknown>) => Promise<void> | void;

interface RegisteredHook {
  name: string;
  plugin: string;
  handler: HookHandler;
}

const registry: RegisteredHook[] = [];

export function registerHook(name: string, plugin: string, handler: HookHandler) {
  registry.push({ name, plugin, handler });
}

export function clearHooks(plugin?: string) {
  if (!plugin) {
    registry.length = 0;
    return;
  }
  for (let i = registry.length - 1; i >= 0; i--) {
    if (registry[i].plugin === plugin) registry.splice(i, 1);
  }
}

export function listHooks() {
  return registry.map(({ name, plugin }) => ({ name, plugin }));
}

/**
 * Run every handler registered for a hook. Handlers run sequentially and
 * failures are logged but never break the request (matches plugin isolation).
 */
export async function emitHook(name: string, payload: Record<string, unknown>): Promise<void> {
  const handlers = registry.filter((entry) => entry.name === name);
  if (handlers.length === 0) return;

  await withSpan(`plugin.hook ${name}`, { attributes: { 'okcms.hook.name': name, 'okcms.hook.handlers': handlers.length } }, async () => {
    for (const entry of handlers) {
      await withSpan(
        'plugin.hook.handler',
        { attributes: { 'okcms.hook.name': name, 'okcms.plugin.slug': entry.plugin } },
        async (span) => {
          try {
            await entry.handler(payload);
          } catch (error) {
            span.setStatus({ code: SpanStatusCode.ERROR, message: (error as Error).message });
            logger.error('plugin.hook', `Hook ${name} failed in plugin ${entry.plugin}`, error as Error);
          }
        }
      );
    }
  });
}

interface LoadedPlugin {
  slug: string;
  hooks?: Record<string, HookHandler>;
  routes?: unknown;
  onLoad?: (api: unknown) => Promise<void> | void;
}

const loadedPlugins = new Map<string, LoadedPlugin>();

export async function loadPluginModule(slug: string, entryPath: string, installPath?: string): Promise<LoadedPlugin | null> {
  return withSpan(
    'plugin.load',
    { kind: SpanKind.INTERNAL, attributes: { 'okcms.plugin.slug': slug } },
    async (span) => {
  try {
    const modulePath = installPath ? `${installPath}/${entryPath}` : entryPath;
    const mod = await import(modulePath);
    const plugin: LoadedPlugin = mod.default ?? mod;
    if (!plugin?.slug) plugin.slug = slug;

    if (plugin.hooks) {
      for (const [hookName, handler] of Object.entries(plugin.hooks)) {
        registerHook(hookName, slug, handler);
      }
    }

    const api = {
      registerHook: (hook: string, handler: HookHandler) => registerHook(hook, slug, handler),
      registerPublicRoute,
      log: (level: 'debug' | 'info' | 'warn' | 'error', context: string, message: string, data?: Record<string, unknown>) => {
        (logger as any)[level](context, message, { meta: data });
      },
      db,
      registerFieldType: async (definition: Record<string, unknown>) => {
        const [{ db: drizzleDb }, { fieldTypeExtensions }] = await Promise.all([
          import('../db'),
          import('../db/schema'),
        ]);
        const type = String(definition.type ?? '').trim();
        if (!type) throw new Error('Field type definition requires a type');
        const adminComponentId = String(definition.adminComponentId ?? `${slug}:${type}`);
        const configSchema = (definition.configSchema as Record<string, unknown>) ?? {};
        const valueSchema = (definition.valueSchema as Record<string, unknown>) ?? {};
        // Validação do contrato serializável: configSchema e valueSchema devem ser objetos (JSON Schema declarativo).
        if (!isPlainObject(configSchema)) throw new Error(`Field type "${type}": configSchema must be a JSON object`);
        if (!isPlainObject(valueSchema)) throw new Error(`Field type "${type}": valueSchema must be a JSON object`);
        const values = {
          type,
          label: String(definition.label ?? type),
          category: String(definition.category ?? 'plugin'),
          icon: definition.icon ? String(definition.icon) : null,
          adminComponentId,
          adminComponentPath: definition.adminComponentPath ? String(definition.adminComponentPath) : null,
          adminRendererPath: definition.adminRendererPath ? String(definition.adminRendererPath) : null,
          configSchema,
          valueSchema,
          version: Number(definition.version ?? 1),
          supportsConditions: Boolean(definition.supportsConditions),
          supportsChildren: Boolean(definition.supportsChildren),
          maxNestingDepth: definition.maxNestingDepth != null ? Number(definition.maxNestingDepth) : null,
          isPluginType: true,
          pluginName: slug,
        };
        await drizzleDb
          .insert(fieldTypeExtensions)
          .values(values)
          .onConflictDoUpdate({
            target: fieldTypeExtensions.type,
            set: { ...values, updatedAt: new Date() },
          });
        logger.info('plugin.field_type.registered', `Plugin ${slug} registered field type ${type}`, {
          plugin: slug,
          type,
          adminComponentId,
        });
      },
    };
    console.log('[hooks] api keys passed to onLoad:', Object.keys(api));
    console.log('[hooks] api.db type:', typeof api.db);
    await withSpan('plugin.on_load', { attributes: { 'okcms.plugin.slug': slug } }, () => plugin.onLoad?.(api));
    loadedPlugins.set(slug, plugin);
    logger.info('plugin.loaded', `Plugin ${slug} loaded`, { hooks: Object.keys(plugin.hooks ?? {}).length });
    return plugin;
  } catch (error) {
    span.setStatus({ code: SpanStatusCode.ERROR, message: (error as Error).message });
    logger.warn('plugin.load_failed', `Could not load plugin ${slug}`, {
      error: (error as Error).message,
      entryPath,
    });
    return null;
  }
    }
  );
}

export async function unloadPluginModule(slug: string) {
  clearHooks(slug);
  loadedPlugins.delete(slug);
}

export function getLoadedPlugins(): string[] {
  return Array.from(loadedPlugins.keys());
}

