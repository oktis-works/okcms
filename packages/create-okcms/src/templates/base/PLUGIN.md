# PLUGIN.md — Guia Completo de Desenvolvimento de Plugins

> **Stack:** TypeScript + Vite + Manifest JSON + Admin Bundles
> **Arquitetura:** Declarativa + Runtime Isolado
> **Instalação:** `okcms plugin:install` ou `npm install`

---

## 1. Conceitos Fundamentais

### O que é um Plugin
Um plugin **estende** o CMS de forma declarativa. Não modifica o core. Registra capacidades via manifesto e opcionalmente fornece:
- **Field Types** — novos tipos de campo para Field Type Groups
- **Admin Components** — UI no Admin (sidebar, dashboard, meta boxes, etc.)
- **Server Logic** — rotas API, hooks, jobs, webhooks
- **Theme** — pode ser um tema completo (`type: "theme"`)

### Princípios
| Princípio | Descrição |
|-----------|-----------|
| **Declarativo** | Manifesto JSON descreve o que o plugin faz |
| **Isolado** | Plugin não importa código interno do CMS |
| **Versionado** | `compatibility.cms` define versão mínima/máxima |
| **Declarativo Admin** | UI declarada no manifest, renderizada via slots |
| **Bundle Isolado** | Admin bundle carregado dinamicamente (sem bare imports) |

---

## 2. Estrutura de Pastas

```
plugins/meu-plugin/
├── package.json              # Dependências + scripts
├── plugin.json               # Manifesto obrigatório
├── vite.config.ts            # Build do admin bundle
├── tsconfig.json
├── src/
│   ├── index.ts              # Entry point do plugin (server)
│   ├── admin/
│   │   ├── index.ts          # Entry do admin bundle
│   │   ├── pages/            # Páginas do admin (rotas do plugin)
│   │   ├── components/       # Componentes React (Shadcn UI + Tailwind)
│   │   ├── styles.css        # CSS do admin (Tailwind)
│   ├── server/
│   │   ├── routes.ts         # Rotas API do plugin
│   │   ├── hooks.ts          # Hooks do sistema
│   │   ├── jobs.ts           # Jobs pg-boss
│   │   └── services.ts       # Lógica de negócio
│   └── types.ts              # Types compartilhados
├── locales/                  # Traduções do plugin
│   ├── pt-BR.json
│   └── en.json
└── dist/                     # Gerado pelo build
    ├── server/
    ├── admin/
    └── plugin.json           # Copiado do source
```

---

## 3. plugin.json — Manifesto Obrigatório

```json
{
  "name": "meu-plugin",
  "slug": "meu-plugin",
  "version": "1.0.0",
  "description": "Descrição do plugin",
  "author": "Seu Nome",
  "type": "plugin",
  "compatibility": {
    "cms": ">=1.0.0 <2.0.0"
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
      "label": "Meu Campo Customizado",
      "category": "advanced",
      "icon": "puzzle",
      "adminComponentPath": "admin/components/MeuCampo.tsx",
      "adminRendererPath": "admin/components/MeuCampoRenderer.tsx",
      "configSchema": {
        "type": "object",
        "properties": {
          "placeholder": { "type": "string", "default": "Digite aqui..." }
        }
      },
      "supportsConditions": true
    }
  ],
  "admin": {
    "sidebar": {
      "label": "Meu Plugin",
      "icon": "puzzle",
      "position": 50,
      "pages": [
        { "slug": "dashboard", "label": "Dashboard", "component": "DashboardPage" }
      ]
    },
    "dashboardWidgets": [
      { "componentId": "meu-plugin:MeuWidget", "label": "Meu Widget", "columnsSpan": 1 }
    ],
    "metaBoxes": [
      { "componentId": "meu-plugin:MinhaMetaBox", "label": "Minha Meta Box", "screens": ["post", "page"], "context": "normal", "priority": "high" }
    ]
  },
  "hooks": {
    "content.beforeCreate": "hooks.onContentBeforeCreate",
    "content.afterPublish": "hooks.onContentAfterPublish"
  },
  "dependencies": [
    { "plugin": "outro-plugin", "versionRange": ">=1.0.0 <2.0.0" }
  ],
  "locales": ["pt-BR", "en"]
}
```

**Campos obrigatórios:** `name`, `slug`, `version`, `entrypoints.server`, `entrypoints.admin`.

---

## 4. Version Compatibility Check

Ao instalar, o CMS valida automaticamente `plugin.json` → `compatibility.cms` contra a versão rodando do CMS usando `semver.satisfies()`. Se não satisfizer, a instalação é rejeitada com erro 400.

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
    console.log('[meu-plugin] Carregado');
  },
  async onUnload(api) {
    console.log('[meu-plugin] Descarregado');
  }
};

export default plugin;
```

---

## 6. Admin Bundle — src/admin/index.ts

```typescript
// src/admin/index.ts
import { registerAdminComponents } from '@oktis-works/okcms/admin-sdk';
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
    // Notificar, indexar, webhook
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
      console.log('[meu-plugin] Limpeza diária');
    },
  },
};
```

---

## 10. Field Types Customizados

### Campo Admin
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

## 12. Serviços e Schema de Banco

Plugins podem acessar o banco via Drizzle. Exemplo de serviço:

```typescript
// src/server/services.ts
export const meuService = {
  async getDashboardStats() {
    return { usuarios: 0, conteudos: 0 };
  },
};
```

---

## 13. Build e Deploy

### Desenvolvimento
```bash
cd plugins/meu-plugin
npm install
npm run dev
```

### Build Produção
```bash
npm run build
# Gera dist/server/ e dist/admin/
```

### Instalação no CMS
```bash
okcms plugin:install ./plugins/meu-plugin
okcms plugin:activate meu-plugin
okcms plugin:deactivate meu-plugin
```

---

## 14. Hooks Disponíveis no Sistema

| Hook | Payload | Uso |
|------|---------|-----|
| `content.beforeCreate` | `{ content, user }` | Validar/alterar antes de criar |
| `content.afterCreate` | `{ content, user }` | Pós-criação |
| `content.beforePublish` | `{ content, user }` | Validar antes de publicar |
| `content.afterPublish` | `{ content, user }` | Notificar, indexar, webhook |
| `content.beforeDelete` | `{ contentId, user }` | Validar exclusão |
| `user.afterLogin` | `{ user, session }` | Registrar login |
| `media.beforeUpload` | `{ file, user }` | Validar arquivo |
| `settings.beforeSave` | `{ key, value, user }` | Validar config |

---

## 15. Admin SDK — API Disponível

```typescript
import {
  registerAdminComponents,
  useApiClient,
  useCurrentUser,
  useSettings,
  useTranslations,
  useToast,
} from '@oktis-works/okcms/admin-sdk';
```

---

## 16. Boas Práticas

### Segurança
- Sempre valide input com Zod no server
- Use `authMiddleware` em todas as rotas
- Nunca exponha secrets no admin bundle

### Performance
- Use `Promise.all` para queries paralelas
- Lazy-load admin components

### Versionamento
```json
{
  "version": "1.2.3",
  "compatibility": { "cms": ">=1.0.0 <2.0.0" }
}
```

---

## 17. Checklist de Entrega

- [ ] `plugin.json` válido com todos campos obrigatórios
- [ ] `src/index.ts` exporta plugin com `routes`, `hooks`, `jobs`
- [ ] `src/admin/index.ts` registra todos componentes
- [ ] `src/server/routes.ts` com `authMiddleware`
- [ ] Build `npm run build` sem erros
- [ ] `okcms plugin:install ./plugins/meu-plugin` funciona
- [ ] Ativação/desativação funcional
- [ ] Field types aparecem no Field Type Group builder
- [ ] Widgets aparecem no Dashboard
- [ ] Meta boxes aparecem no editor de conteúdo
- [ ] Páginas admin acessíveis via sidebar

---

## 18. Referências

- [Plugin SDK Types](https://github.com/oktis-works/cms/tree/main/packages/cms/src/plugin-sdk)
- [Admin SDK](https://github.com/oktis-works/cms/tree/main/packages/cms/src/admin/src/lib)
- [Hono Docs](https://hono.dev/)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Zod Validation](https://zod.dev/)
