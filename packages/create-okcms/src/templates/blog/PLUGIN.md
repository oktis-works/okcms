# PLUGIN.md — Complete Plugin Development Guide

> **Stack:** TypeScript + Vite + Manifest JSON + Admin Bundles
> **Architecture:** Declarative + Isolated Runtime
> **Installation:** `okcms plugin:install` or `npm install`

---

## 1. Fundamental Concepts

### What is a Plugin
A plugin **extends** the CMS declaratively. It does not modify the core. It registers capabilities via manifest and optionally provides:
- **Field Types** — new field types for Field Type Groups
- **Admin Components** — UI in Admin (sidebar, dashboard, meta boxes, etc.)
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
        { "slug": "dashboard", "label": "Dashboard", "component": "DashboardPage" }
      ]
    },
    "dashboardWidgets": [
      { "componentId": "meu-plugin:MeuWidget", "label": "My Widget", "columnsSpan": 1 }
    ],
    "metaBoxes": [
      { "componentId": "meu-plugin:MinhaMetaBox", "label": "My Meta Box", "screens": ["post", "page"], "context": "normal", "priority": "high" }
    ]
  },
  "hooks": {
    "content.beforeCreate": "hooks.onContentBeforeCreate",
    "content.afterPublish": "hooks.onContentAfterPublish"
  },
  "dependencies": [
    { "plugin": "outro-plugin", "versionRange": ">=1.0.0 <3.0.0" }
  ],
  "locales": ["pt-BR", "en"]
}
```

**Required fields:** `name`, `slug`, `version`, `entrypoints.server`, `entrypoints.admin`.

---

## 4. Version Compatibility Check

On install, the CMS automatically validates `plugin.json` → `compatibility.cms` against the running CMS version using `semver.satisfies()`. If not satisfied, installation is rejected with error 400.

---

## 5. Server Entry Point — src/index.ts

```typescript
// src/index.ts
import { Plugin } from '@oktis-works/okcms/plugin-sdk';
import { routes } from './server/routes';
import { hooks } from './server/hooks';
import { jobs } from './server/jobs';

const plugin: Plugin = {
  name: 'meu-plugin',
  version: '1.0.0',
  routes,
  hooks,
  jobs,
  async onLoad(api) {
    console.log('[meu-plugin] Loaded');
  },
  async onUnload(api) {
    console.log('[meu-plugin] Unloaded');
  }
};

export default plugin;
```

---

## 6. Admin Bundle — src/admin/index.ts

```typescript
// src/admin/index.ts
import { registerAdminComponents } from '@oktis-works/okcms/admin-sdk';

// Registra um tipo de bloco no editor de conteúdo do admin.
// O tema precisa saber renderizar o mesmo `type`.
registerBlock({
  type: 'meu-banner',
  label: 'Meu Banner',
  category: 'layout',
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true },
    { name: 'image', label: 'Imagem', type: 'media' },
  ],
});

import { MeuCampo } from './components/MeuCampo';
import { MeuCampoRenderer } from './components/MeuCampoRenderer';
import { MeuWidget } from './components/MeuWidget';
import { MinhaMetaBox } from './components/MinhaMetaBox';
import { DashboardPage } from './pages/DashboardPage';

registerAdminComponents({
  'meu-plugin:meu-campo': MeuCampo,
  'meu-plugin:meu-campo-renderer': MeuCampoRenderer,
  'meu-plugin:MeuWidget': MeuWidget,
  'meu-plugin:MinhaMetaBox': MinhaMetaBox,
  'meu-plugin:DashboardPage': DashboardPage,
});
```

---

## 7. Server Routes — src/server/routes.ts

```typescript
// src/server/routes.ts
import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware } from '@oktis-works/okcms';

export const routes = new Hono()
  .use('*', authMiddleware)
  .get('/dashboard', async (c) => {
    const user = c.get('user');
    return c.json({ stats: { usuarios: 0, conteudos: 0 } });
  });
```

---

## 8. Server Hooks — src/server/hooks.ts

```typescript
// src/server/hooks.ts
import { HookContext, HookResult } from '@oktis-works/okcms/plugin-sdk';

export const hooks = {
  'content.beforeCreate': async (ctx: HookContext): Promise<HookResult> => {
    return { success: true };
  },
  'content.afterPublish': async (ctx: HookContext): Promise<void> => {
    // Notify, index, webhook
  },
};
```

---

## 9. Jobs pg-boss — src/server/jobs.ts

```typescript
// src/server/jobs.ts
import { JobHandler } from '@oktis-works/okcms/plugin-sdk';

export const jobs = {
  'meu-plugin:limpeza-diaria': {
    schedule: '0 2 * * *',
    handler: async (): Promise<void> => {
      console.log('[meu-plugin] Daily cleanup');
    },
  },
};
```

---

## 10. Custom Field Types

### Admin Field
```tsx
// src/admin/components/MeuCampo.tsx
import { FieldTypeComponent } from '@oktis-works/okcms/admin-sdk';

interface MeuCampoProps {
  value: string;
  config: { placeholder?: string };
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
}

export const MeuCampo: FieldTypeComponent<MeuCampoProps> = ({
  value, config, onChange, required, disabled,
}) => (
  <textarea
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={config.placeholder}
    required={required}
    disabled={disabled}
    className="w-full px-3 py-2 border rounded-lg"
  />
);
```

### Renderer (Frontend)
```tsx
// src/admin/components/MeuCampoRenderer.tsx
import { FieldRendererComponent } from '@oktis-works/okcms/admin-sdk';

export const MeuCampoRenderer: FieldRendererComponent<{ value: string }> = ({
  value,
}) => value ? <p>{value}</p> : null;
```

---

## 11. Admin Components — Widgets, Meta Boxes, Pages

```tsx
// src/admin/components/MeuWidget.tsx
import { DashboardWidgetComponent } from '@oktis-works/okcms/admin-sdk';

export const MeuWidget: DashboardWidgetComponent = ({ config }) => (
  <div className="p-4 bg-white rounded-lg border">
    <h3>{config.titulo || 'Meu Widget'}</h3>
  </div>
);
```

```tsx
// src/admin/pages/DashboardPage.tsx
export function DashboardPage() {
  return <div className="p-6"><h1 className="text-3xl font-bold">Meu Plugin</h1></div>;
}
```

---

## 12. Services and Database Schema

Plugins can access the database via Drizzle. Example service:

```typescript
// src/server/services.ts
export const meuService = {
  async getDashboardStats() {
    return { usuarios: 0, conteudos: 0 };
  },
};
```

---

## 13. Build and Deploy

### Development
```bash
cd plugins/meu-plugin
npm install
npm run dev
```

### Production Build
```bash
npm run build
# Generates dist/server/ and dist/admin/
```

### Installation in CMS
```bash
okcms plugin:install ./plugins/meu-plugin
okcms plugin:activate meu-plugin
okcms plugin:deactivate meu-plugin
```

---

## 14. Hooks Available in the System

| Hook | Payload | Use |
|------|---------|-----|
| `content.beforeCreate` | `{ content, user }` | Validate/alter before create |
| `content.afterCreate` | `{ content, user }` | After create |
| `content.beforePublish` | `{ content, user }` | Validate before publish |
| `content.afterPublish` | `{ content, user }` | Notify, index, webhook |
| `content.beforeDelete` | `{ contentId, user }` | Validate deletion |
| `user.afterLogin` | `{ user, session }` | Register login |
| `media.beforeUpload` | `{ file, user }` | Validate file |
| `settings.beforeSave` | `{ key, value, user }` | Validate config |

---

## 15. Admin SDK — Available API

```typescript
import {
  registerAdminComponents,
  registerBlock,
  useApiClient,
  useCurrentUser,
  useSettings,
  useTranslations,
  useToast,
} from '@oktis-works/okcms/admin-sdk';
```

---

## 16. Best Practices

### Security
- Always validate input with Zod on server
- Use `authMiddleware` on all routes
- Never expose secrets in admin bundle

### Performance
- Use `Promise.all` for parallel queries
- Lazy-load admin components

### Versioning
```json
{
  "version": "1.2.3",
  "compatibility": { "cms": ">=1.0.0 <3.0.0" }
}
```

---

## 17. Delivery Checklist

- [ ] `plugin.json` valid with all required fields
- [ ] `src/index.ts` exports plugin with `routes`, `hooks`, `jobs`
- [ ] `src/admin/index.ts` registers all components
- [ ] `src/server/routes.ts` with `authMiddleware`
- [ ] Build `npm run build` without errors
- [ ] `okcms plugin:install ./plugins/meu-plugin` works
- [ ] Activation/deactivation works
- [ ] Field types appear in Field Type Group builder
- [ ] Widgets appear on Dashboard
- [ ] Meta boxes appear in content editor
- [ ] Admin pages accessible via sidebar

---

## 18. References

- [Plugin SDK Types](https://github.com/oktis-works/cms/tree/main/packages/cms/src/plugin-sdk)
- [Admin SDK](https://github.com/oktis-works/cms/tree/main/packages/cms/src/admin/src/lib)
- [Hono Docs](https://hono.dev/)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Zod Validation](https://zod.dev/)
