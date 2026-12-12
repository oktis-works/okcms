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
│   │   │   ├── MyField.tsx
│   │   │   ├── MyWidget.tsx
│   │   │   └── MyMetaBox.tsx
│   │   └── styles.css        # CSS do admin (Tailwind)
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
    ├── server/               # Server bundle
    ├── admin/                # Admin bundle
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
        { "slug": "dashboard", "label": "Dashboard", "component": "DashboardPage" },
        { "slug": "settings", "label": "Configurações", "component": "SettingsPage" }
      ]
    },
    "dashboardWidgets": [
      { "componentId": "meu-plugin:MeuWidget", "label": "Meu Widget", "columnsSpan": 1 }
    ],
    "metaBoxes": [
      { "componentId": "meu-plugin:MinhaMetaBox", "label": "Minha Meta Box", "screens": ["post", "page"], "context": "normal", "priority": "high" }
    ],
    "columns": {
      "post": { "minha_coluna": "meu-plugin:MinhaColunaRenderer" }
    },
    "actionLinks": [
      { "label": "Ação Personalizada", "componentId": "meu-plugin:AcaoLink" }
    ],
    "editors": [
      { "componentId": "meu-plugin:MeuEditor", "label": "Meu Editor", "mimeTypes": ["text/markdown"] }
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

**Campos obrigatórios:** `name`, `slug`, `version`, `entrypoints.server`, `entrypoints.admin`.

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
  
  // Registra rotas API
  routes,
  
  // Registra hooks do sistema
  hooks,
  
  // Registra jobs pg-boss
  jobs,
  
  // Inicialização assíncrona (opcional)
  async onLoad(api) {
    console.log('[meu-plugin] Carregado');
    // Registra field types, etc.
  },
  
  // Limpeza ao descarregar (opcional)
  async onUnload(api) {
    console.log('[meu-plugin] Descarregado');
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

// Registra todos os componentes declarados no plugin.json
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

**Estilos (Tailwind + Shadcn UI):**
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
  // Middleware de auth em todas as rotas do plugin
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
  // Antes de criar conteúdo
  'content.beforeCreate': async (ctx: HookContext): Promise<HookResult> => {
    const { content, user } = ctx.payload;
    // Validação customizada
    if (content.tipo === 'post' && !content.seo?.title) {
      return { success: false, error: 'SEO title obrigatório para posts' };
    }
    return { success: true };
  },
  
  // Após publicar conteúdo
  'content.afterPublish': async (ctx: HookContext): Promise<void> => {
    const { content, user } = ctx.payload;
    await meuService.notificarPublicacao(content, user);
    await meuService.atualizarIndiceBusca(content);
  },
  
  // Após login do usuário
  'user.afterLogin': async (ctx: HookContext): Promise<void> => {
    const { user } = ctx.payload;
    await meuService.registrarLogin(user.id);
  },
  
  // Antes de deletar mídia
  'media.beforeDelete': async (ctx: HookContext): Promise<HookResult> => {
    const { mediaId } = ctx.payload;
    const emUso = await meuService.verificarMidiaEmUso(mediaId);
    if (emUso) {
      return { success: false, error: 'Mídia está em uso, não pode ser excluída' };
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
  // Job diário às 02:00
  'meu-plugin:limpeza-diaria': {
    schedule: '0 2 * * *', // Cron expression
    handler: async (): Promise<void> => {
      console.log('[meu-plugin] Iniciando limpeza diária');
      await meuService.limparCacheExpirado();
      await meuService.limparLogsAntigos(30); // dias
      console.log('[meu-plugin] Limpeza diária concluída');
    },
  },
  
  // Job a cada hora
  'meu-plugin:sincronizacao-horaria': {
    schedule: '0 * * * *',
    handler: async (): Promise<void> => {
      await meuService.sincronizarDadosExternos();
    },
  },
  
  // Job sob demanda (manual)
  'meu-plugin:reindexar-busca': {
    schedule: null, // manual only
    handler: async (payload: { contentType?: string }): Promise<void> => {
      await meuService.reindexarBusca(payload.contentType);
    },
  },
};
```

---

## 9. Field Types Customizados

### Campo Admin (Configuração)
```tsx
// src/admin/components/MeuCampo.tsx
import { FieldTypeComponent } from '@oktis-works/okcms/admin-sdk';
import { Input, Label } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface MeuCampoProps {
  value: string;
  config: { placeholder?: string };
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
}

export const MeuCampo: FieldTypeComponent<MeuCampoProps> = ({
  value,
  config,
  onChange,
  required,
  disabled,
}) => {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        Meu Campo Customizado
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={config.placeholder}
        disabled={disabled}
        required={required}
        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                     bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 
                     focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                     min-h-[100px] resize-y"
      />
    </div>
  );
};
```

### Renderer (Frontend/Site Público)
```tsx
// src/admin/components/MeuCampoRenderer.tsx
import { FieldRendererComponent } from '@oktis-works/okcms/admin-sdk';

interface MeuCampoRendererProps {
  value: string;
  config: { placeholder?: string };
}

export const MeuCampoRenderer: FieldRendererComponent<MeuCampoRendererProps> = ({
  value,
  config,
}) => {
  if (!value) return null;
  
  return (
    <div className="meu-campo-rendered prose dark:prose-invert">
      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border-l-4 border-blue-500">
        <p className="whitespace-pre-wrap">{value}</p>
      </div>
    </div>
  );
}
```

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

## 12. Schema de Banco (Drizzle ORM)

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

## 13. Autenticação de Cliente (Customer Auth) — `public-routes`

O plugin pode registrar rotas públicas de autenticação de cliente no tema público (login, registro, refresh, logout, reset de senha), sem precisar do middleware de auth do admin. Isso permite criar sistemas de e-commerce, áreas de membro, portais B2B, marketplaces, etc.

### 13.1 Registro de Rotas Públicas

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

### 13.2 Middleware de Autenticação de Cliente

O core expõe `customerAuthMiddleware` para popular `c.get('customer')` automaticamente a partir do cookie de sessão:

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
export function Post({ page, customer, blocks, locale, isRTL }: any) {
  if (!customer) {
    return <div>Faça login para acessar este conteúdo</div>;
  }
  
  return (
    <article>
      <h1>{page.title}</h1>
      <p>Bem-vindo, {customer.name}</p>
      <BlocksArea blocks={blocks} />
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
  "meu-plugin": {
    "dashboard": {
      "title": "Dashboard",
      "stats": "Estatísticas"
    },
    "widget": {
      "title": "Meu Widget"
    },
    "metaBox": {
      "title": "Minha Meta Box"
    },
    "settings": {
      "title": "Configurações",
      "saved": "Configurações salvas com sucesso"
    }
  }
}
```

### Carregamento automático de locales de plugin

Declare os locales suportados no manifesto para que o sistema carregue automaticamente as traduções:

```json
// plugin.json
{
  "locales": ["pt-BR", "en", "es-ES", "ar-SA"]
}
```

Os arquivos devem ficar em `plugins/{slug}/locales/{locale}.json`. Eles são agregados automaticamente pelo endpoint `GET /api/v1/i18n/translations/:locale`, junto com os catálogos do core e do tema ativo. Não é necessário registrar manualmente.

---

## 14. Build e Deploy

### Desenvolvimento
```bash
# No diretório do plugin
cd plugins/meu-plugin

# Install deps
npm install

# Dev: HMR para admin bundle
npm run dev
# Vite dev server para admin bundle
```

### Build Produção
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

### Instalação no CMS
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

## 15. Hooks Disponíveis no Sistema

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
  useApiClient,
  useCurrentUser,
  useSettings,
  useTranslations,
  useToast,
  useModal,
  useConfirm
} from '@oktis-works/okcms/admin-sdk';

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

## 18. Boas Práticas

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

## 20. Checklist de Entrega

- [ ] `plugin.json` válido com todos campos obrigatórios
- [ ] `src/index.ts` exporta plugin com `routes`, `hooks`, `jobs`
- [ ] `src/admin/index.ts` registra todos componentes
- [ ] `src/admin/styles.css` com Tailwind
- [ ] `locales/` com `pt-BR.json` e `en.json` mínimo
- [ ] `plugin.json` → `fieldTypes` compatíveis com JSON Schema
- [ ] `plugin.json` → `admin` slots declarativos corretos
- [ ] `src/server/routes.ts` com `authMiddleware`
- [ ] `src/server/hooks.ts` com tipos corretos
- [ ] `src/server/jobs.ts` com `schedule` válido (cron)
- [ ] Build `npm run build` sem erros
- [ ] `okcms plugin:install ./plugins/meu-plugin` funciona
- [ ] Plugin aparece no Admin → Plugins
- [ ] Ativação/desativação funcional
- [ ] Field types aparecem no Field Type Group builder
- [ ] Widgets aparecem no Dashboard
- [ ] Meta boxes aparecem no editor de conteúdo
- [ ] Páginas admin acessíveis via sidebar
- [ ] Testes unitários passando
- [ ] Documentação do plugin (README próprio)

---

## 21. Referências

- [Plugin SDK Types](https://github.com/oktis-works/cms/tree/main/packages/cms/src/plugin-sdk)
- [Admin SDK](https://github.com/oktis-works/cms/tree/main/packages/cms/src/admin/src/lib)
- [Hook System](https://github.com/oktis-works/cms/tree/main/packages/cms/src/server/modules/plugins/runtime)
- [Field Type API](https://github.com/oktis-works/cms/tree/main/packages/cms/src/admin/src/components/shared/FieldRendererFactory.tsx)
- [Vite Plugin Build](https://vitejs.dev/guide/build.html)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Zod Validation](https://zod.dev/)