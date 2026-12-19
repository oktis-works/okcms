import { Hono } from 'hono';
import { db } from '../server/db';

// Plugin SDK types
export interface Plugin {
  name: string;
  version: string;
  routes?: Hono;
  hooks?: Record<string, HookHandler>;
  jobs?: Record<string, JobDefinition>;
  onLoad(api: PluginAPI): Promise<void>;
  onUnload(api: PluginAPI): Promise<void>;
}

export interface PluginManifest {
  name: string;
  slug: string;
  version: string;
  description: string;
  author: string;
  type: 'plugin' | 'theme';
  compatibility: {
    cms: string;
  };
  permissions: string[];
  entrypoints: {
    server: string;
    admin: string;
  };
  fieldTypes?: FieldTypeDefinition[];
  admin?: AdminManifest;
  hooks?: Record<string, string>;
  jobs?: JobManifest[];
  webhooks?: WebhookManifest;
  dependencies?: DependencyManifest[];
  /** Namespace of the plugin UI strings, e.g. `plugin.my-plugin`. */
  i18nNamespace?: string;
  locales?: string[];
}

export interface FieldTypeDefinition {
  type: string;
  label: string;
  category: string;
  icon?: string;
  /**
   * Estável identificador do componente Admin no bundle do plugin.
   * Chave composta: <pluginSlug>:<fieldType> (ex: "meu-plugin:mermaid").
   * Não depende de caminho arbitrário vindo do cliente.
   */
  adminComponentId: string;
  /** Admin editor component path (used inside the admin SPA). */
  adminComponentPath: string;
  /**
   * Admin renderer path. This is for the admin SPA only.
   * For the public theme, register a client-side renderer with
   * `registerFieldRenderer(type, component)` from `@oktis-works/okcms/theme-sdk`.
   */
  adminRendererPath?: string;
  /** Schema serializável (JSON Schema Draft 2020-12) de configurações do field. */
  configSchema: Record<string, unknown>;
  /** Schema serializável (JSON Schema Draft 2020-12) do valor produzido pelo field. */
  valueSchema: Record<string, unknown>;
  /** Versão do contrato do field (para evolução do schema sem quebrar dados existentes). */
  version?: number;
  supportsConditions?: boolean;
  supportsChildren?: boolean;
  maxNestingDepth?: number;
  isPluginType?: boolean;
  pluginName?: string;
}

export interface AdminManifest {
  sidebar?: {
    label: string;
    icon: string;
    position: number;
    pages: Array<{ slug: string; label: string; component: string }>;
  };
  dashboardWidgets?: Array<{ componentId: string; label: string; columnsSpan: number }>;
  metaBoxes?: Array<{ componentId: string; label: string; screens: string[]; context: string; priority: string }>;
  columns?: Record<string, Record<string, string>>;
  actionLinks?: Array<{ label: string; componentId: string }>;
  editors?: Array<{ componentId: string; label: string; mimeTypes: string[] }>;
}

export interface JobManifest {
  name: string;
  schedule: string | null;
  handler: string;
}

export interface WebhookManifest {
  events: string[];
  defaultUrl: string;
}

export interface DependencyManifest {
  plugin: string;
  versionRange: string;
}

export type HookHandler = (context: HookContext) => Promise<HookResult | void>;

export interface HookContext {
  payload: Record<string, unknown>;
  user: User | null;
}

export interface HookResult {
  success: boolean;
  error?: string;
  data?: unknown;
}

export interface JobDefinition {
  schedule: string | null;
  handler: (payload: unknown) => Promise<void>;
}

export interface User {
  id: string;
  email: string;
  name: string | null;
  roles: string[];
  permissions: string[];
}

// Plugin API provided to plugins
export interface PluginAPI {
  // Database access
  db: typeof db;
  
  // Register field type (persists the field type extension in the database)
  registerFieldType: (definition: FieldTypeDefinition) => void | Promise<void>;
  
  // Register admin component
  registerAdminComponent: (componentId: string, component: React.ComponentType<any>) => void;
  
  // Add admin menu item
  addAdminMenuItem: (item: AdminMenuItem) => void;
  
  // Add dashboard widget
  addDashboardWidget: (widget: DashboardWidget) => void;
  
  // Add meta box
  addMetaBox: (metaBox: MetaBox) => void;
  
  // Add content column
  addContentColumn: (column: ContentColumn) => void;
  
  // Add action link
  addActionLink: (link: ActionLink) => void;
  
  // Register editor
  registerEditor: (editor: Editor) => void;
  
  // Register hook
  registerHook: (name: string, handler: HookHandler) => void;
  
  // Register job
  registerJob: (name: string, definition: JobDefinition) => void;
  
  // Register webhook
  registerWebhook: (webhook: WebhookRegistration) => void;
  
  // Register public route (for customer auth, public API, etc.)
  registerPublicRoute: (route: PublicRouteDefinition) => void;
  
  // Get setting
  getSetting: (key: string) => Promise<unknown>;
  
  // Set setting
  setSetting: (key: string, value: unknown) => Promise<void>;
  
  // Log
  log: (level: 'debug' | 'info' | 'warn' | 'error', context: string, message: string, data?: Record<string, unknown>) => void;
}

// Public route definition for client authentication (login, register, refresh, logout)
export interface PublicRouteDefinition {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  handler: (c: any) => any;
  middlewares?: Array<any>;
}

// Customer user type for public theme routes
export interface CustomerUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}

export interface AdminMenuItem {
  slug: string;
  label: string;
  component: string;
  icon?: string;
  position?: number;
  parent?: string;
}

export interface DashboardWidget {
  componentId: string;
  label: string;
  columnsSpan: number;
}

export interface MetaBox {
  componentId: string;
  label: string;
  screens: string[];
  context: 'normal' | 'side' | 'after_title';
  priority: 'high' | 'default' | 'low';
}

export interface ContentColumn {
  name: string;
  label: string;
  componentId: string;
}

export interface ActionLink {
  label: string;
  componentId: string;
}

export interface Editor {
  componentId: string;
  label: string;
  mimeTypes: string[];
}

export interface WebhookRegistration {
  name: string;
  url: string;
  events: string[];
  authType: 'none' | 'bearer' | 'basic' | 'api_key' | 'hmac_sha256';
  authConfig: Record<string, unknown>;
}

// Helper to create plugin
export function createPlugin(plugin: Plugin): Plugin {
  return plugin;
}

// Types for admin components
export interface FieldTypeComponent<P = Record<string, unknown>> {
  (props: P & { 
    value: unknown; 
    config: Record<string, unknown>; 
    onChange: (value: unknown) => void; 
    required?: boolean; 
    disabled?: boolean; 
  }): React.ReactElement;
}

export interface FieldRendererComponent<P = Record<string, unknown>> {
  (props: P & { 
    value: unknown; 
    config: Record<string, unknown>; 
  }): React.ReactElement | null;
}

export interface DashboardWidgetComponent<P = Record<string, unknown>> {
  (props: { config: P }): React.ReactElement;
}

export interface MetaBoxComponent<P = Record<string, unknown>> {
  (props: { value: P; onChange: (value: P) => void }): React.ReactElement;
}

// React import for types
import React from 'react';