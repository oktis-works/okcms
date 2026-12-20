# PLUGIN.md — Complete Plugin Development Guide

> **Stack:** TypeScript + Vite + Manifest JSON + Admin Bundles
> **Architecture:** Declarative + Isolated Runtime
> **Installation:** `okcms plugin:install` or `npm install`

---

## 1. Fundamental Concepts

### What is a Plugin
A plugin **extends** the CMS declaratively. It does not modify the core. It registers capabilities via manifest and optionally provides:
- **Field Types** — new field types for Field Type Groups
- **Admin Components** — Admin UI (sidebar, dashboard, meta boxes, etc.)
- **Server Logic** — API routes, hooks, jobs, webhooks
- **Theme** — can be a full theme (`type: "theme"`)

### Principles
| Principle | Description |
|-----------|-------------|
| **Declarative** | JSON manifest describes what the plugin does |
| **Isolated** | Plugin does not import internal CMS code |
| **Versioned** | `compatibility.cms` defines minimum/maximum version |
| **Declarative Admin** | UI declared in manifest, rendered via slots |
| **Isolated Bundle** | Admin bundle loaded dynamically (no bare imports) |

---

## 2. Folder Structure

```
plugins/meu-plugin/
├── package.json              # Dependencies + scripts
├── plugin.json               # Required manifest
├── vite.config.ts            # Admin bundle build
├── tsconfig.json
├── src/
│   ├── index.ts              # Entry point (server)
│   ├── admin/
│   │   ├── index.ts          # Admin bundle entry
│   │   ├── pages/            # Admin pages (plugin routes)
│   │   ├── components/       # React components (Shadcn UI + Tailwind)
│   │   │   ├── MyField.tsx
│   │   │   ├── MyWidget.tsx
│   │   │   └── MyMetaBox.tsx
│   │   └── styles.css        # Admin CSS (Tailwind)
│   ├── server/
│   │   ├── routes.ts         # Plugin API routes
│   │   ├── hooks.ts          # System hooks
│   │   ├── jobs.ts           # pg-boss jobs
│   │   └── services.ts       # Business logic
│   └── types.ts              # Shared types
├── locales/                  # Plugin translations
│   ├── pt-BR.json
│   └── en.json
└── dist/                     # Build output
    ├── server/               # Server bundle
    ├── admin/                # Admin bundle
    └── plugin.json           # Copied from source
```

---

## 3. plugin.json — Required Manifest

```json
{
  "name": "meu-plugin",
  "slug": "meu-plugin",
  "version": "1.0.0",
  "description": "Plugin description",
  "author": "Your Name",
  "type": "plugin",
  "compatibility": {
    "cms": ">=1.0.0 <3.0.0"
  },
  "permissions": [
    "content:read",
    "content:write",
    "field-types:register",
    "admin:sidebar"
  ],
  "entrypoints": {
    "server": "src/index.ts",
    "admin": "src/admin/index.ts"
  },
  "fieldTypes": [
    {
      "type": "meu-plugin:meu-campo",
      "label": "My Custom Field",
      "category": "advanced",
      "icon": "puzzle",
      "adminComponentPath": "admin/components/MeuCampo.tsx",
      "adminRendererPath": "admin/components/MeuCampoRenderer.tsx",
      "configSchema": {
        "type": "object",
        "properties": {
          "placeholder": { "type": "string", "default": "Type here..." }
        }
      },
      "supportsConditions": true
    }
  ],
  "admin": {
    "sidebar": {
      "label": "My Plugin",
      "icon": "puzzle",
      "position": 50,
      "pages": [
        { "slug": "dashboard", "label": "Dashboard", "component": "DashboardPage" },
        { "slug": "settings", "label": "Settings", "component": "SettingsPage" }
      ]
    },
    "dashboardWidgets": [
      { "componentId": "meu-plugin:MeuWidget", "label": "My Widget", "columnsSpan": 1 }
    ],
    "metaBoxes": [
      { "componentId": "meu-plugin:MinhaMetaBox", "label": "My Meta Box", "screens": ["post", "page"], "context": "normal", "priority": "high" }
    ],
    "columns": {
      "post": { "minha_coluna": "meu-plugin:MinhaColunaRenderer" }
    },
    "actionLinks": [
      { "label": "Custom Action", "componentId": "meu-plugin:AcaoLink" }
    ],
    "editors": [
      { "componentId": "meu-plugin:MeuEditor", "label": "My Editor", "mimeTypes": ["text/markdown"] }
    ]
  },
  "hooks": {
    "content.beforeCreate": "hooks.onContentBeforeCreate",
    "content.afterPublish": "hooks.onContentAfterPublish",
    "user.afterLogin": "hooks.onUserLogin"
  },
  "jobs": [
    { "name": "meu-plugin:limpeza-diaria", "schedule": "0 2 * * *", "handler": "jobs.limpezaDiaria" }
  ],
  "webhooks": {
    "events": ["content.published", "user.created"],
    "defaultUrl": "https://meu-site.com/webhook/meu-plugin"
  },
  "dependencies": [
    { "plugin": "outro-plugin", "versionRange": ">=1.0.0 <3.0.0" }
  ],
  "locales": ["pt-BR", "en", "es-ES", "ar-SA"]
}
```

**Required fields:** `name`, `slug`, `version`, `entrypoints.server`, `entrypoints.admin`.

---

## 4. Server Entry Point — src/index.ts

```typescript
// src/index.ts
import { Plugin } from '@oktis-works/okcms/plugin-sdk';
import { routes } from './server/routes';
import { hooks } from './server/hooks';
import { jobs } from './server/jobs';

const plugin: Plugin = {
  name: 'meu-plugin',
  version: '1.0.0',

  // Register API routes
  routes,

  // Register system hooks
  hooks,

  // Register pg-boss jobs
  jobs,

  // Async initialization (optional)
  async onLoad(api) {
    console.log('[meu-plugin] Loaded');
    // Register field types, etc.
  },

  // Cleanup on unload (optional)
  async onUnload(api) {
    console.log('[meu-plugin] Unloaded');
  }
};

export default plugin;
```

---

## 5. Admin Bundle — src/admin/index.ts

```typescript
// src/admin/index.ts
import { registerAdminComponents } from '@oktis-works/okcms/admin-sdk';
import { MeuCampo } from './components/MeuCampo';
import { MeuCampoRenderer } from './components/MeuCampoRenderer';
import { MeuWidget } from './components/MeuWidget';
import { MinhaMetaBox } from './components/MinhaMetaBox';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import './styles.css';

// Register all components declared in plugin.json
registerAdminComponents({
  // Field Types
  'meu-plugin:meu-campo': MeuCampo,
  'meu-plugin:meu-campo-renderer': MeuCampoRenderer,
  
  // Dashboard Widgets
  'meu-plugin:MeuWidget': MeuWidget,
  
  // Meta Boxes
  'meu-plugin:MinhaMetaBox': MinhaMetaBox,
  
  // Admin Pages (sidebar)
  'meu-plugin:DashboardPage': DashboardPage,
  'meu-plugin:SettingsPage': SettingsPage,
});
```

**Styles (Tailwind + Shadcn UI):**
```css
/* src/admin/styles.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer components {
  .meu-plugin-widget {
    @apply p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700;
  }
}
```

---

## 6. Server Routes — src/server/routes.ts

```typescript
// src/server/routes.ts
import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware } from '@oktis-works/okcms';
import { meuService } from './services';

export const routes = new Hono()
  // Auth middleware on all plugin routes
  .use('*', authMiddleware)
  
  // GET /api/v1/meu-plugin/dashboard
  .get('/dashboard', async (c) => {
    const user = c.get('user');
    const stats = await meuService.getDashboardStats(user.id);
    return c.json({ stats });
  })
  
  // POST /api/v1/meu-plugin/acao
  .post('/acao', async (c) => {
    const body = await c.req.json();
    const schema = z.object({
      acao: z.string(),
      dados: z.record(z.unknown()),
    });
    const parsed = schema.parse(body);
    const resultado = await meuService.executarAcao(parsed.acao, parsed.dados);
    return c.json({ sucesso: true, resultado });
  })
  
  // GET /api/v1/meu-plugin/config
  .get('/config', async (c) => {
    const config = await meuService.getConfig();
    return c.json(config);
  })
  
  // PUT /api/v1/meu-plugin/config
  .put('/config', async (c) => {
    const body = await c.req.json();
    await meuService.updateConfig(body);
    return c.json({ sucesso: true });
  });
```

---

## 7. Server Hooks — src/server/hooks.ts

```typescript
// src/server/hooks.ts
import { HookContext, HookResult } from '@oktis-works/okcms/plugin-sdk';
import { meuService } from './services';

export const hooks = {
  // Before creating content
  'content.beforeCreate': async (ctx: HookContext): Promise<HookResult> => {
    const { content, user } = ctx.payload;
    // Custom validation
    if (content.tipo === 'post' && !content.seo?.title) {
      return { success: false, error: 'SEO title required for posts' };
    }
    return { success: true };
  },
  
  // After publishing content
  'content.afterPublish': async (ctx: HookContext): Promise<void> => {
    const { content, user } = ctx.payload;
    await meuService.notificarPublicacao(content, user);
    await meuService.atualizarIndiceBusca(content);
  },
  
  // After user login
  'user.afterLogin': async (ctx: HookContext): Promise<void> => {
    const { user } = ctx.payload;
    await meuService.registrarLogin(user.id);
  },
  
  // Before deleting media
  'media.beforeDelete': async (ctx: HookContext): Promise<HookResult> => {
    const { mediaId } = ctx.payload;
    const emUso = await meuService.verificarMidiaEmUso(mediaId);
    if (emUso) {
      return { success: false, error: 'Media is in use, cannot be deleted' };
    }
    return { success: true };
  },
};
```

---

## 8. Jobs pg-boss — src/server/jobs.ts

```typescript
// src/server/jobs.ts
import { JobHandler } from '@oktis-works/okcms/plugin-sdk';
import { meuService } from './services';

export const jobs = {
  // Daily job at 02:00
  'meu-plugin:limpeza-diaria': {
    schedule: '0 2 * * *', // Cron expression
    handler: async (): Promise<void> => {
      console.log('[meu-plugin] Starting daily cleanup');
      await meuService.limparCacheExpirado();
      await meuService.limparLogsAntigos(30); // days
      console.log('[meu-plugin] Daily cleanup completed');
    },
  },
  
  // Hourly job
  'meu-plugin:sincronizacao-horaria': {
    schedule: '0 * * * *',
    handler: async (): Promise<void> => {
      await meuService.sincronizarDadosExternos();
    },
  },
  
  // On-demand job (manual)
  'meu-plugin:reindexar-busca': {
    schedule: null, // manual only
    handler: async (payload: { contentType?: string }): Promise<void> => {
      await meuService.reindexarBusca(payload.contentType);
    },
  },
};
```

---

## 9. Custom Field Types
## 9. Custom Field Types

Plugins can register **any** field type with an Admin component, a serializable
config schema, and a serializable value schema. The CMS handles registration,
discovery, automatic Admin component loading, validation, and persistence without
a fixed renderer or a `switch` per type.

There is **no Blocks system anymore**. Do not use `registerBlock`, `BlocksEditor`,
`BlockRenderer`, or `BlocksArea`. All content modeling goes through Field Groups
→ `DynamicFields` → `content.meta`/`content_meta` → `page.fields`.

### 9.1 Field Type Contract

A plugin field type is declared with `api.registerFieldType` inside `onLoad`.
The contract separates **config** (field settings) from **value** (the value
produced by the field), both as serializable JSON Schema Draft 2020-12 objects:

```ts
async onLoad(api) {
  await api.registerFieldType({
    type: 'meu-plugin:mermaid',          // stable type id
    label: 'Mermaid Diagram',
    category: 'content',
    icon: 'code',
    adminComponentId: 'meu-plugin:mermaid', // stable key: <pluginSlug>:<fieldType>
    adminComponentPath: 'src/admin/components/MermaidField.tsx',
    configSchema: {
      type: 'object',
      properties: { height: { type: 'number', default: 400 } },
    },
    valueSchema: {
      type: 'object',
      properties: { mermaid: { type: 'string' } },
      required: ['mermaid'],
    },
    version: 1,
    supportsConditions: false,
    supportsChildren: false,
  });
}
```

| Field | Purpose |
|-------|---------|
| `type` | Stable type identifier. |
| `adminComponentId` | Stable Admin component key (`<pluginSlug>:<fieldType>`). Never a client path. |
| `adminComponentPath` | Path hint for the Admin bundle. |
| `configSchema` | JSON Schema for field configuration (settings the editor chooses). |
| `valueSchema` | JSON Schema for the value the field produces (validated on save). |
| `version` | Contract version for evolving the schema without breaking existing data. |

### 9.2 Admin Component (Editor)

The plugin Admin bundle registers the component under its stable key. The CMS
loads the bundle automatically when the field type is used — not only when the
plugin declares sidebar/dashboard slots.

```tsx
// plugins/meu-plugin/src/admin/index.ts
import { registerFieldTypeComponent } from '@oktis-works/okcms/admin-sdk';
import { MermaidField } from './components/MermaidField';

registerFieldTypeComponent('meu-plugin:mermaid', MermaidField);
```

The component receives a stable contract:

```tsx
// plugins/meu-plugin/src/admin/components/MermaidField.tsx
import { FieldTypeComponent } from '@oktis-works/okcms/admin-sdk';

interface MermaidFieldProps {
  value: { mermaid: string };       // matches valueSchema
  config: { height?: number };      // matches configSchema
  onChange: (value: { mermaid: string }) => void;
  required?: boolean;
  disabled?: boolean;
  error?: string;
}

export const MermaidField: FieldTypeComponent<MermaidFieldProps> = ({
  value,
  config,
  onChange,
  required,
  disabled,
  error,
}) => {
  const mermaid = value?.mermaid ?? '';
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium">Mermaid Diagram</label>
      <textarea
        value={mermaid}
        onChange={(e) =>
          onChange({ mermaid: e.target.value })
        }
        disabled={disabled}
        required={required}
        rows={config.height ? Math.max(10, config.height / 16) : 12}
        className="w-full font-mono text-sm border rounded p-2"
        placeholder="graph TD\n  A[Start] --> B[End]"
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
```

The plugin Admin bundle is built as an IIFE with the Admin SDK externalized
(exactly like other Admin components). It is loaded once per plugin slug when
a field of that type is first rendered.

### 9.3 Field Group Builder

The Field Group Builder lists core types (35) plus plugin types returned by
`GET /api/v1/field-groups/types/list`, showing category, label, icon, and plugin
state. Plugin field types that belong to a disabled plugin are blocked from
selection.

The backend validates that every type used in a Field Group exists in
`field_type_extensions`.

### 9.4 Automatic Rendering in DynamicFields

`DynamicFields` resolves components in this order:

1. Core containers: `group`, `repeater`, `flexible_content`
2. Core renderer when the type is native
3. Plugin dynamic renderer by `field.type` (via `pluginSlug:fieldType`)
4. Controlled fallback (error UI — never a silent generic input)

If a plugin bundle fails to load, the field shows a controlled error and the
saved value is preserved. It does **not** fall back to a generic text input.

`onChange` accepts scalars, objects, arrays, and nested structures, preserving
paths inside groups, repeaters, and layouts. A plugin component may implement
its own internal UI (including a blocks-like editor) without creating a parallel
CMS system.

### 9.5 Value Validation (Backend)

Create/update of content resolves the applicable Field Groups and validates each
value against `valueSchema`. Validation traverses subfields, rows, and layouts,
applies `isRequired`, returns HTTP 400 with deterministic paths, and occurs
before the transaction. This authority is used in create, update, bulk, revisions,
and publish. Admin-side validation is UX only.

### 9.6 Persistence, SSR, and Theme

Valid values are stored in `content.meta` / `content_meta`. SSR continues using
`resolveFieldTypeGroupsForContent`, `mergeFieldTypeGroupsWithValues`, and
`page.fields`.

The theme **does not** receive the plugin Admin component. For a field whose
editor is blocks-like, the theme interprets `page.fields.<group>.<field>` and
implements its own renderer map. This does not recreate the removed Blocks
system:

```tsx
// theme component
import { registerFieldRenderer } from '@oktis-works/okcms/theme-sdk';

registerFieldRenderer('meu-plugin:mermaid', ({ value, config }) => {
  if (!value?.mermaid) return null;
  return (
    <div className="mermaid-render">
      <Mermaid diagram={value.mermaid} />
    </div>
  );
});
```

Native field types (text, group, repeater, flexible_content, choices, etc.) are
already resolved by the theme server data merger.

---

## 10. Admin Components — Widgets, Meta Boxes, Pages

### Dashboard Widget
```tsx
// src/admin/components/MeuWidget.tsx
import { useEffect, useState } from 'react';
import { DashboardWidgetComponent } from '@oktis-works/okcms/admin-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MeuWidgetProps {
  config: { titulo?: string; limite?: number };
}

export const MeuWidget: DashboardWidgetComponent = ({ config }) => {
  const [dados, setDados] = useState<DashboardStats | null>(null);
  const [carregando, setCarregando] = useState(true);
  
  useEffect(() => {
    fetch('/api/v1/meu-plugin/dashboard')
      .then(r => r.json())
      .then(data => { setDados(data.stats); setCarregando(false); });
  }, []);
  
  if (carregando) return <div className="animate-pulse h-32 bg-gray-100 dark:bg-gray-800 rounded" />;
  
  return (
    <Card className={cn('meu-plugin-widget', config.className)}>
      <CardHeader>
        <CardTitle>{config.titulo || 'Meu Widget'}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
              {dados?.totalUsuarios || 0}
            </p>
            <p className="text-sm text-muted-foreground">Usuários</p>
          </div>
          {/* mais cards... */}
        </div>
      </CardContent>
    </Card>
  );
}
```

### Meta Box
```tsx
// src/admin/components/MinhaMetaBox.tsx
import { MetaBoxComponent } from '@oktis-works/okcms/admin-sdk';
import { Input, Textarea, Button } from '@/components/ui';

interface MinhaMetaBoxProps {
  value: { campo1: string; campo2: string };
  onChange: (value: { campo1: string; campo2: string }) => void;
}

export const MinhaMetaBox: MetaBoxComponent<MinhaMetaBoxProps> = ({ value, onChange }) => {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-1">Campo 1</label>
        <Input
          value={value.campo1}
          onChange={e => onChange({ ...value, campo1: e.target.value })}
          placeholder="Digite o campo 1"
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Campo 2</label>
        <Textarea
          value={value.campo2}
          onChange={e => onChange({ ...value, campo2: e.target.value })}
          placeholder="Digite o campo 2"
          rows={3}
        />
      </div>
    </div>
  );
}
```

### Admin Page (Sidebar)
```tsx
// src/admin/pages/DashboardPage.tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function DashboardPage() {
  return (
    <div className="container mx-auto px-4 py-6">
      <h1 className="text-3xl font-bold mb-6">Meu Plugin</h1>
      <Tabs defaultValue="visao-geral">
        <TabsList>
          <TabsTrigger value="visao-geral">Visão Geral</TabsTrigger>
          <TabsTrigger value="configuracoes">Configurações</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
        </TabsList>
        
        <TabsContent value="visao-geral" className="mt-6">
          <div className="grid gap-4 md:grid-cols-3">
            {/* Stats cards */}
          </div>
        </TabsContent>
        
        <TabsContent value="configuracoes" className="mt-6">
          <SettingsForm />
        </TabsContent>
        
        <TabsContent value="logs" className="mt-6">
          <LogsTable />
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

---

## 11. Services — Lógica de Negócio

```typescript
// src/server/services.ts
import { db } from '@oktis-works/okcms/db';
import { eq, and } from 'drizzle-orm';
import { meuPluginTable } from './schema';

export const meuService = {
  async getDashboardStats(userId: string) {
    const [usuarios, conteudos, midias] = await Promise.all([
      db.$count(usersTable),
      db.$count(contentTable, eq(contentTable.status, 'PUBLISHED')),
      db.$count(mediaTable),
    ]);
    return { usuarios, conteudos, midias };
  },
  
  async executarAcao(acao: string, dados: Record<string, unknown>) {
    switch (acao) {
      case 'limpar-cache':
        return await this.limparCache();
      case 'reindexar':
        return await this.reindexarBusca();
      default:
        throw new Error(`Ação desconhecida: ${acao}`);
    }
  },
  
  async notificarPublicacao(content: Content, user: User) {
    // Envia webhook, email, push notification, etc.
  },
  
  async verificarMidiaEmUso(mediaId: string): Promise<boolean> {
    const count = await db.$count(contentTable, 
      sql`${contentTable.body}::jsonb @> ${JSON.stringify({ midia_id: mediaId })}`
    );
    return count > 0;
  },
};
```

---

## 12. Database Schema (Drizzle ORM)

```typescript
// src/server/schema.ts
import { pgTable, uuid, varchar, text, timestamp, boolean, jsonb, index } from 'drizzle-orm/pg-core';

export const meuPluginTable = pgTable('meu_plugin_dados', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => usersTable.id),
  chave: varchar('chave', { length: 100 }).notNull(),
  valor: jsonb('valor').notNull(),
  criadoEm: timestamp('criado_em').defaultNow(),
  atualizadoEm: timestamp('atualizado_em').defaultNow(),
}, (table) => ({
  userChaveIdx: index('idx_meu_plugin_user_chave').on(table.userId, table.chave),
}));
```

```typescript
// src/server/db.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle(pool, { schema });
```

---

## 13. Customer Authentication (Customer Auth) — `public-routes`

The plugin can register public customer authentication routes on the public theme (login, registration, refresh, logout, password reset), without needing the admin auth middleware. This allows creating e-commerce systems, member areas, B2B portals, marketplaces, etc.

### 13.1 Public Route Registration

Use `registerPublicRoute` no `onLoad` do plugin para registrar rotas que ficam acessíveis publicamente (fora do prefixo `/api/v1` com auth do admin):

```typescript
// src/server/index.ts
import { Plugin } from '@oktis-works/okcms/plugin-sdk';
import { registerPublicRoute } from '@oktis-works/okcms/plugin-sdk';

const plugin: Plugin = {
  name: 'customer-auth',
  version: '1.0.0',

  async onLoad(api) {
    // Login do cliente
    api.registerPublicRoute({
      method: 'post',
      path: '/customer/login',
      handler: async (c) => {
        const { email, password } = await c.req.json();
        // Valide credenciais, gere token de sessão tipo 'customer'
        // Use setAuthCookies para setar cookies HttpOnly
        return c.json({ user: { id, email, name, roles: ['customer'] } });
      },
    });

    // Registro de novo cliente
    api.registerPublicRoute({
      method: 'post',
      path: '/customer/register',
      handler: async (c) => {
        const { email, password, name } = await c.req.json();
        // Crie usuário com status 'ACTIVE' e retorne os dados
        return c.json({ user: { id, email, name } }, 201);
      },
    });

    // Refresh de token
    api.registerPublicRoute({
      method: 'post',
      path: '/customer/refresh',
      handler: async (c) => {
        // Valide refresh token, gere novo access token
        return c.json({ success: true });
      },
    });

    // Logout do cliente
    api.registerPublicRoute({
      method: 'post',
      path: '/customer/logout',
      handler: async (c) => {
        // Limpe a sessão e cookies
        return c.json({ success: true });
      },
    });

    // Esqueci a senha
    api.registerPublicRoute({
      method: 'post',
      path: '/customer/forgot-password',
      handler: async (c) => {
        const { email } = await c.req.json();
        // Gere token de reset, envie email
        return c.json({ success: true });
      },
    });

    // Reset de senha
    api.registerPublicRoute({
      method: 'post',
      path: '/customer/reset-password',
      handler: async (c) => {
        const { token, password } = await c.req.json();
        // Valide token, atualize senha
        return c.json({ success: true });
      },
    });
  },
};

export default plugin;
```

### 13.2 Client Authentication Middleware

The core exposes `customerAuthMiddleware` to automatically populate `c.get('customer')` from the session cookie:

```typescript
// src/server/middleware/customer-auth.ts
import { customerAuthMiddleware } from '@oktis-works/okcms/plugin-sdk';

export const customerAuth = customerAuthMiddleware;

// Uso em uma rota pública protegida:
api.registerPublicRoute({
  method: 'get',
  path: '/customer/me',
  middlewares: [customerAuthMiddleware],
  handler: async (c) => {
    const customer = c.get('customer');
    if (!customer) return c.json({ error: 'Não autenticado' }, 401);
    return c.json({ customer });
  },
});
```

### 13.3 Acesso ao Cliente no Tema (SSR)

O cliente autenticado é exposto no `PageData` e `ThemePageData` como `customer`:

```typescript
// No tema (Post.tsx, Page.tsx, etc.)
export function Post({ page, customer, locale, isRTL }: any) {
  if (!customer) {
    return <div>Faça login para acessar este conteúdo</div>;
  }
  
  return (
    <article>
      <h1>{page.title}</h1>
      <p>Bem-vindo, {customer.name}</p>
      {/* Renderize page.fields via Field Groups */}
    </article>
  );
}
```

O tipo `CustomerUser` está disponível no `@oktis-works/okcms/theme-sdk` e no `page-data.ts` do core:

```typescript
interface CustomerUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}
```

### 13.4 Casos de Uso Comuns

| Realidade | O que o plugin pode criar |
|-----------|---------------------------|
| **E-commerce** | Conta do cliente, carrinho, pedidos, favoritos, endereços, histórico de compras |
| **Área de membro** | Conteúdo restrito por papel, planos de assinatura, perfis privados |
| **Portal B2B** | Conta corporativa, múltiplos usuários por empresa, orçamentos, faturas |
| **Marketplace** | Conta de vendedor, produtos anunciados, vendas, comissões |
| **Reservas** | Conta do cliente, histórico de reservas, check-ins, check-outs |
| **Fidelidade** | Conta do cliente, pontos, resgates, níveis de fidelidade |
| **Fórum/Comunidade** | Perfil de usuário, mensagens privadas, reputação, badges |

O plugin armazena dados em tabelas próprias via Drizzle ORM e usa o sistema de autenticação de cliente do core apenas para validação de sessão. O login de cliente **não** dá acesso ao admin (`/admin`) — é totalmente separado.

---

## 14. Locales do Plugin

O catálogo de UI dos plugins vive no banco (`locale_strings`) com namespace
isolado (`plugin.<slug>` ou `i18nNamespace` do manifesto). As traduções de
plugin são **apenas para a UI de admin** — telas de gestão do próprio plugin
em `/admin/plugins/:slug/*`. Elas **não** são entregues no site público, nem
no SSR, nem no endpoint público de i18n.

Declare o namespace e os locales suportados no manifesto:

```json
// plugin.json
{
  "slug": "meu-plugin",
  "i18nNamespace": "plugin.meu-plugin",
  "locales": ["pt-BR", "en", "es-ES", "ar-SA"]
}
```

`i18nNamespace` é opcional; o padrão é `plugin.<slug>`.

```
locales/
├── pt-BR.json
├── en.json
├── es-ES.json
└── ar-SA.json
```

```json
// locales/pt-BR.json
{
  "plugin.meu-plugin.dashboard": {
    "title": "Painel",
    "stats": "Estatísticas"
  },
  "plugin.meu-plugin.widget": {
    "title": "Meu Widget"
  },
  "plugin.meu-plugin.settings": {
    "title": "Configurações",
    "saved": "Configurações salvas",
    "items": "{count, plural, one {# item} other {# itens}}"
  }
}
```

### Carregamento e ciclo de vida

- Os arquivos `plugins/{slug}/locales/{locale}.json` são fontes de seed. A
  ativação do plugin (API, CLI `plugin:activate` e `db:seed`) importa os
  arquivos para `locale_strings` no namespace do plugin, validando ICU.
- Desativar o plugin marca as strings do namespace como `is_obsolete = true`
  sem apagar; reativar importa os arquivos novamente e reativa as linhas.
- Desinstalar marca o namespace como obsoleto. Use
  `okcms i18n:cleanup --namespace=plugin.<slug> --grace-period-days=30` para
  aplicar período de carência e remover linhas antigas.
- O endpoint público `GET /api/v1/i18n/translations/:locale` retorna **apenas**
  o catálogo do core (`cms`). Namespaces de `plugin.*` nunca são expostos
  publicamente e não fazem parte do SSR (`pageData.translations` não inclui
  strings de plugin).

### Uso no admin (sob demanda)

Componentes admin do plugin recebem o SDK em `window.OkCMSAdminSDK`:

```tsx
const sdk = (window as any).OkCMSAdminSDK;

export function MeuWidget() {
  const { t } = sdk.useTranslation();
  return <h2>{t('plugin.meu-plugin.widget.title')}</h2>;
}
```

O registro do namespace de tradução acontece **sob demanda**, apenas quando o
usuário abre uma página de gestão do plugin em
`/admin/plugins/:slug/*`. O admin **não** carrega automaticamente os
namespaces de todos os plugins ativos na inicialização.

Registro manual opcional (o loader de página de plugin já registra
automaticamente):

```tsx
sdk.registerNamespace('plugin.meu-plugin');
```

Sempre prefira a chave completa com prefixo do namespace.

### Uso no servidor

Strings de plugin **não** são carregadas no servidor para o site público nem
para SSR. Se precisar ler strings de plugin no servidor (ex.: em uma rota
própria do plugin), use explicitamente o namespace:

```ts
import { loadCatalog, resolveKey } from '@oktis-works/okcms';

const catalog = await loadCatalog('pt-BR', ['plugin.meu-plugin']);
const title = await resolveKey('plugin.meu-plugin', 'plugin.meu-plugin.widget.title', 'pt-BR');
```

### Cache Redis

O catálogo de i18n (incluindo namespaces de plugin carregados sob demanda)
usa a camada de cache de dois níveis do CMS: L1 (memória) + L2 (Redis, via
`REDIS_URL`), com TTL configurável por `OKCMS_I18N_CACHE_TTL_SECONDS`
(default 300s) e invalidação via pub/sub Redis quando strings são atualizadas
pela API de i18n.

### CLI

```bash
okcms i18n:import --format=json --namespace=plugin.meu-plugin --locale=pt-BR --file=plugins/meu-plugin/locales/pt-BR.json
okcms i18n:validate --namespace=plugin.meu-plugin --locale=en
okcms i18n:cleanup --namespace=plugin.meu-plugin --grace-period-days=30
```

> Guia completo: `docs/i18n-for-theme-plugin-devs.md`.

---

## 14. Build and Deploy

### Development
```bash
# No diretório do plugin
cd plugins/meu-plugin

# Install deps
npm install

# Dev: HMR para admin bundle
npm run dev
# Vite dev server para admin bundle
```

### Production Build
```bash
# Build único (server + admin)
npm run build

# Gera:
# dist/
# ├── server/
# │   ├── index.js          # Server bundle
# │   ├── routes.js
# │   ├── hooks.js
# │   ├── jobs.js
# ├── admin/
# │   ├── index.js          # Admin bundle (ESM)
# │   ├── MeuCampo.js
# │   ├── MeuWidget.js
# └── plugin.json           # Copiado do source
```

### CMS Installation
```bash
# Via CLI (instala de npm/github/local)
okcms plugin:install meu-plugin
# ou
okcms plugin:install ./plugins/meu-plugin
# ou
okcms plugin:install github:usuario/meu-plugin

# Ativa (verifica dependências e versão do CMS)
okcms plugin:activate meu-plugin

# Desativa (verifica se não há plugins dependentes ativos)
okcms plugin:deactivate meu-plugin
```

### Version Compatibility Check
Ao instalar, o CMS valida automaticamente `plugin.json` → `compatibility.cms` (e `theme.json` → `compatibility.cms` para temas) contra a versão rodando do CMS usando `semver.satisfies()`. Se não satisfizer, a instalação/ativação é rejeitada com erro 400.

Exemplo no `plugin.json`:
```json
{
  "compatibility": {
    "cms": ">=1.0.0 <3.0.0"
  }
}
```

Exemplo no `theme.json`:
```json
{
  "compatibility": {
    "cms": "^1.0.0 || ^2.0.0"
  }
}
```

### Scripts de Ativação/Desativação
Os scripts `activate-plugin` e `deactivate-plugin` implementam a lógica completa:
- **activate**: verifica se todas as dependências do plugin estão ativas antes de ativar
- **deactivate**: impede a desativação se outros plugins ativos dependem deste

---

## 15. System Hooks Available

| Hook | Payload | Uso |
|------|---------|-----|
| `content.beforeCreate` | `{ content, user }` | Validar/alterar antes de criar |
| `content.afterCreate` | `{ content, user }` | Pós-criação (indexar, notificar) |
| `content.beforeUpdate` | `{ content, user, changes }` | Validar alterações |
| `content.afterUpdate` | `{ content, user }` | Pós-atualização |
| `content.beforePublish` | `{ content, user }` | Validar antes de publicar |
| `content.afterPublish` | `{ content, user }` | Notificar, indexar, webhook |
| `content.beforeDelete` | `{ contentId, user }` | Validar exclusão |
| `content.afterDelete` | `{ contentId, user }` | Limpar referências |
| `content.afterUnpublish` | `{ content, user }` | Reverter indexação, notificar |
| `content.beforePreview` | `{ content, user? }` | Intercepta geração/uso de preview token |
| `content.afterTranslate` | `{ content, locale, user }` | Reprocessar SEO/hreflang da tradução |
| `content.beforeCollab` | `{ contentId, user }` | Autorizar entrada na sessão colaborativa |
| `content.afterCollab` | `{ contentId, user, event }` | Auditoria de eventos de colaboração |
| `user.afterLogin` | `{ user, session }` | Registrar login, analytics |
| `user.afterRegister` | `{ user }` | Boas-vindas, setup inicial |
| `media.beforeUpload` | `{ file, user }` | Validar arquivo |
| `media.afterUpload` | `{ media, user }` | Processar imagem, gerar thumbnails |
| `media.beforeDelete` | `{ mediaId, user }` | Verificar uso |
| `settings.beforeSave` | `{ key, value, user }` | Validar config |
| `webhook.beforeSend` | `{ webhook, payload }` | Modificar payload |

---

## 16. Permissões

```json
// plugin.json
{
  "permissions": [
    "content:read",
    "content:write",
    "content:publish",
    "content:delete",
    "media:read",
    "media:write",
    "media:delete",
    "users:read",
    "users:write",
    "settings:read",
    "settings:write",
    "field-types:register",
    "admin:sidebar",
    "admin:dashboard",
    "webhooks:manage",
    "api-keys:manage",
    "plugins:manage"
  ]
}
```

---

## 17. Admin SDK — API Disponível

```typescript
import { 
  registerAdminComponents,
  registerNamespace,
  useApiClient,
  useCurrentUser,
  useSettings,
  useTranslations,
  useToast,
  useModal,
  useConfirm
} from '@oktis-works/okcms/admin-sdk';

// Optional: register the plugin i18n namespace explicitly.
registerNamespace('plugin.meu-plugin');

// Em qualquer componente admin
export function MeuComponente() {
  const api = useApiClient();
  const user = useCurrentUser();
  const { t } = useTranslations();
  const toast = useToast();
  const modal = useModal();
  
  const handleAction = async () => {
    const result = await api.post('/api/v1/meu-plugin/acao', { 
      acao: 'teste', 
      dados: {} 
    });
    toast.success('Ação executada!');
  };
  
  return <Button onClick={handleAction}>Executar</Button>;
}
```

---

## 18. Best Practices

### Segurança
- Sempre valide input com Zod no server
- Use `authMiddleware` em todas as rotas
- Nunca exponha secrets no admin bundle
- Valide permissões: `if (!user.hasPermission('content:write')) throw ...`

### Performance
- Use `Promise.all` para queries paralelas
- Cache dados frequentes (Redis opcional)
- Lazy-load admin components: `lazy(() => import('./MeuWidget'))`

### Testes
```typescript
// src/server/services.test.ts
import { meuService } from './services';

describe('meuService', () => {
  it('deve retornar stats do dashboard', async () => {
    const stats = await meuService.getDashboardStats('user-id');
    expect(stats).toHaveProperty('usuarios');
    expect(stats).toHaveProperty('conteudos');
  });
});
```

### Versionamento
```json
{
  "version": "1.2.3",
  "compatibility": {
    "cms": ">=1.0.0 <3.0.0"
  }
}
```
- **Major:** Breaking changes na API do plugin
- **Minor:** Novas features compatíveis
- **Patch:** Bugfixes

---

## 19. Debug e Troubleshooting

### Logs
```bash
# Logs do plugin no dev
DEBUG=meu-plugin:* okcms dev

# Logs do Hono
DEBUG=hono:* okcms dev
```

### Erros Comuns
| Erro | Causa | Solução |
|------|-------|---------|
| `Plugin not found` | `plugin.json` não encontrado | Verifique `entrypoints` no manifest |
| `Component not registered` | `registerAdminComponents` não chamado | Verifique `src/admin/index.ts` |
| `Field type not found` | Tipo não registrado | Verifique `fieldTypes` no manifest |
| `Hook not firing` | Hook não registrado | Verifique `hooks` export no `index.ts` |
| `Job not running` | Cron inválido ou job não registrado | Verifique `jobs` export e `schedule` |

---

## 20. Delivery Checklist

- [ ] `plugin.json` valid with all required fields
- [ ] `src/index.ts` exports plugin with `routes`, `hooks`, `jobs`
- [ ] `src/admin/index.ts` registers all components
- [ ] `src/admin/styles.css` with Tailwind
- [ ] `locales/` with `pt-BR.json` and `en.json` minimum (seed source for `locale_strings`; optional if strings are imported via CLI/API)
- [ ] `plugin.json` → `fieldTypes` compatible with JSON Schema
- [ ] `plugin.json` → `admin` declarative slots correct
- [ ] `src/server/routes.ts` with `authMiddleware`
- [ ] `src/server/hooks.ts` with correct types
- [ ] `src/server/jobs.ts` with valid `schedule` (cron)
- [ ] Build `npm run build` without errors
- [ ] `okcms plugin:install ./plugins/meu-plugin` works
- [ ] Plugin appears in Admin → Plugins
- [ ] Activation/deactivation works
- [ ] Field types appear in Field Type Group builder
- [ ] Widgets appear on Dashboard
- [ ] Meta boxes appear in content editor
- [ ] Admin pages accessible via sidebar
- [ ] Unit tests passing
- [ ] Plugin documentation (own README)

---

## 21. References

- [Plugin SDK Types](https://github.com/oktis-works/cms/tree/main/packages/cms/src/plugin-sdk)
- [Admin SDK](https://github.com/oktis-works/cms/tree/main/packages/cms/src/admin/src/lib)
- [Hook System](https://github.com/oktis-works/cms/tree/main/packages/cms/src/server/modules/plugins/runtime)
- [Field Type API](https://github.com/oktis-works/cms/tree/main/packages/cms/src/admin/src/components/shared/FieldRendererFactory.tsx)
- [Vite Plugin Build](https://vitejs.dev/guide/build.html)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Zod Validation](https://zod.dev/)