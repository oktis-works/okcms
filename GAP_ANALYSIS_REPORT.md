# Relatório de Análise de Gaps - OkCMS

**Gerado em:** 16/12/2026  
**Versão Graphify:** 4.963 nós, 381 comunidades  
**Codebase:** 303 arquivos analisados, 4.610 símbolos  
**Build:** ✅ Passando (com warnings de bundle)  
**Testes:** ✅ 146 testes unitários passando  

---

## Sumário Executivo

O OkCMS possui uma **base sólida** com funcionalidades core funcionando (auth, conteúdo, mídia, settings, temas, plugins, webhooks, i18n). No entanto, existem **gaps críticos** entre o que está documentado (README.md, FUNCIONALIDADES.md, API.md) e o que está implementado, além de **problemas arquiteturais** decorrentes de duplicação de templates e scaffolding incompleto.

**Nível de completude estimado:** ~70% das features documentadas.

---

## 1. GAPS CRÍTICOS (Features Documentadas mas Não Implementadas)

### 1.1 CLI Commands - O Maior Gap

O README.md lista **17 comandos** na seção "🛠️ CLI Commands". Apenas **2 estão implementados**.

| Comando | Status | Arquivo Esperado | Detalhes do Gap |
|---------|--------|------------------|-----------------|
| `okcms dev` | ✅ Implementado | `packages/cms/src/cli/commands/dev.ts` | Funciona com auto-migrate, seed, theme:watch |
| `okcms dev:all` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/dev-all.ts` | Deveria subir Docker (postgres+redis) + rodar `dev` |
| `okcms deploy` | ✅ Implementado | `packages/cms/src/cli/commands/deploy.ts` | Cloudflare tunnel, build, migrate, health check |
| `okcms build` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/build.ts` | Build produção: server + admin + themes |
| `okcms start` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/start.ts` | Iniciar servidor produção (já builado) |
| `okcms migrate` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/migrate.ts` | Rodar migrations Drizzle (`bunx drizzle-kit migrate`) |
| `okcms db:seed` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/seed.ts` | Popular banco com dados iniciais |
| `okcms theme:build` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/theme-build.ts` | Build tema específico para produção |
| `okcms theme:dev` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/theme-dev.ts` | Dev server do tema (SSR + HMR) |
| `okcms theme:create` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/theme-create.ts` | Scaffold novo tema |
| `okcms plugin:build` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/plugin-build.ts` | Build plugin (admin bundle + server) |
| `okcms plugin:install` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/plugin-install.ts` | Instalar plugin de fonte local/remota |
| `okcms plugin:activate` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/plugin-activate.ts` | Ativar plugin + validar deps |
| `okcms plugin:deactivate` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/plugin-deactivate.ts` | Desativar plugin |
| `okcms plugin:create` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/plugin-create.ts` | Scaffold novo plugin |
| `okcms sync-version` | ❌ **FALTANDO** | `packages/cms/src/cli/commands/sync-version.ts` | Sincronizar versões entre packages |

**Código atual em `packages/cms/src/cli/commands/`:**
```bash
deploy.ts   dev.ts
```
**Onde deveriam estar:** 17 arquivos `.ts` exportando comandos `Command` do `commander`.

---

### 1.2 Autenticação de Cliente (Customer Auth) - Gap Total

**Documentado em:** `FUNCIONALIDADES.md` §1.5 (linhas 28-82) - especificação completa

**O que está documentado mas NÃO EXISTE:**

#### Rotas Públicas (fora de `/api/v1` com auth de admin):
```
POST /customer/login          # Login cliente → cookie session tipo 'customer'
POST /customer/register       # Registro cliente → status ACTIVE
POST /customer/refresh        # Refresh token cliente
POST /customer/logout         # Logout + limpar cookies
POST /customer/forgot-password # Gerar token reset + email
POST /customer/reset-password  # Validar token + atualizar senha
```

#### Middleware `customerAuthMiddleware`:
- Deve popular `c.get('customer')` a partir do cookie de sessão
- Compartilha nome do cookie com admin, mas diferencia por `session_type`

#### Dados do Cliente no SSR (`PageData`):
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
Acessível no tema via `pageData.customer`

#### Regras de Negócio Documentadas:
- Auth de cliente **independente** da auth de admin (`/admin`)
- Cliente autenticado **não tem acesso** ao admin
- Cookie compartilhado, mas `session_type` diferencia contextos
- Plugin armazena dados em tabelas próprias via Drizzle
- CMS só fornece infraestrutura; lógica de negócio (e-commerce, área de membro) é do plugin

**O que precisa ser criado:**
1. Tabelas: `customer_users`, `customer_sessions`, `customer_password_reset_tokens`
2. Rotas em `packages/cms/src/server/modules/customer-auth.ts`
3. Middleware `customerAuthMiddleware` em `packages/cms/src/server/middleware/`
4. Integração no `buildPageData()` para injetar `customer`
5. Plugin SDK para registrar rotas públicas via `registerPublicRoute`

---

### 1.3 Sistema de Field Types - Gap Massivo (~70% faltando)

**Documentado em:** `FUNCIONALIDADES.md` §9 (linhas 365-759) - 394 linhas de especificação detalhada

#### O que EXISTE (30%):
| Componente | Arquivo | Status |
|------------|---------|--------|
| Tabelas DB | `packages/cms/src/server/db/schema.ts` (linhas 433-531) | ✅ Completo: `field_type_groups`, `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`, `field_type_extensions` |
| API CRUD | `packages/cms/src/server/modules/field-groups.ts` | ✅ 17 endpoints |
| Location Rules | `packages/cms/src/server/modules/field-groups.ts` (resolução) | ✅ Avaliação AND/OR |
| Field Type Merger | `packages/cms/src/server/utils/field-type-merger.ts` | ⚠️ Existe mas não integrado |
| Testes | `packages/cms/src/server/modules/field-groups.test.ts` | ✅ Básicos |

#### O que NÃO EXISTE (70%):

| Feature | Documentação | Gap Técnico |
|---------|--------------|-------------|
| **Conditional Logic** | §9.6 (linhas 580-601) | Zero implementação. Precisa: parser de operadores (`==`, `!=`, `>`, `<`, `contains`, `in`, `empty`), eval client + server, reactivo no editor |
| **Repeater (Lista Repetível)** | §9.5 (linhas 563-567) | Subcampos em array, min/max rows, drag-drop reorder, botões add/remove/duplicate |
| **Group (Grupo de Subcampos)** | §9.5 (linhas 569-572) | Objeto único com subcampos nomeados, colapsável |
| **Flexible Content** | §9.5 (linhas 574-578) | Array de layouts, usuário escolhe layout (Hero, Galeria, Texto+Imagem), cada layout com subcampos próprios, reordenável |
| **Layout/Row/Column** | §9.3 (linhas 506-509) | Estrutura para Flexible Content |
| **JSON Schema Draft-07 Validation** | §9.4 (linhas 511-559) | Atual usa Zod schemas simples. Precisa: validação completa com `min/max`, `pattern`, `minLength`, `maxItems`, etc. |
| **Admin Editor Components** | §9.10 (linhas 698-744) | React components para cada field type: `TextField`, `RichTextField` (TipTap), `ImageField`, `RelationshipField`, `RepeaterField`, `FlexibleContentField`, `GroupField`, `SelectField`, `DatePickerField`, `ColorPickerField`, `CodeField`, `GoogleMapField`, `LinkField` |
| **Conditional Logic no Editor** | §9.6 | Show/hide campos em tempo real baseado em valores de outros campos |
| **Integração com `buildPageData()`** | §9.12 (linhas 762-832) | `field-type-merger.ts` existe mas **não é chamado** em `page-data.ts`. O `mergeFieldTypeGroupsWithValues()` não existe. |
| **Plugin Field Types** | §9.9 (linhas 667-689) | Schema `field_type_extensions` existe, mas: sem admin components, sem renderers, sem registro via manifesto |
| **Validação Dupla (Client + Server)** | §9.11 (regra 4) | Só validação server-side via Zod. Falta client-side reactivo |

#### Arquivos que precisam ser criados/modificados:
```
packages/cms/admin/src/components/content/field-types/
  ├── index.ts                    # Registry de componentes
  ├── TextField.tsx
  ├── RichTextField.tsx           # TipTap
  ├── ImageField.tsx
  ├── GalleryField.tsx
  ├── RelationshipField.tsx
  ├── RepeaterField.tsx           # NOVO - complexo
  ├── FlexibleContentField.tsx    # NOVO - complexo
  ├── GroupField.tsx              # NOVO
  ├── SelectField.tsx
  ├── DatePickerField.tsx
  ├── ColorPickerField.tsx
  ├── CodeField.tsx               # Monaco/CodeMirror
  ├── GoogleMapField.tsx
  ├── LinkField.tsx
  ├── ConditionalLogic.tsx        # NOVO - HOC/hook para show/hide
  └── FieldRenderer.tsx           # Dispatcher por tipo

packages/cms/src/server/utils/
  ├── field-type-merger.ts        # EXISTE - precisa completar mergeFieldTypeGroupsWithValues()
  ├── conditional-logic.ts        # NOVO - parser + evaluator
  └── json-schema-validator.ts    # NOVO - validação Draft-07

packages/cms/src/server/modules/
  └── page-data.ts                # MODIFICAR - integrar field types no buildPageData()
```

---

### 1.4 Templates do create-okcms - Apenas Documentação

**README.md linha 66:** "Scaffolding with 4 templates (default, blog, ecommerce, minimal)"

**Realidade em `packages/create-okcms/src/templates/`:**
```
base/       # Apenas configs base (.env.example, docker-compose, Dockerfile, package.json.hbs)
default/    # APENAS: API.md, PLUGIN.md, THEME.md (docs copiadas do root)
blog/       # APENAS: API.md, PLUGIN.md, THEME.md
ecommerce/  # APENAS: API.md, PLUGIN.md, THEME.md
minimal/    # APENAS: API.md, PLUGIN.md, THEME.md
```

**O que CADA template deveria ter:**

| Template | Content Types | Field Groups | Theme Customizations | Plugins | Seed Data |
|----------|---------------|--------------|---------------------|---------|-----------|
| `default` | post, page | SEO, Hero | Default theme | - | Admin user, 3 posts, 2 pages |
| `blog` | post, page, author, category | SEO, Author Bio, Related Posts | Blog theme (sidebar, comments) | Comments, SEO | 10 posts, 5 categories, 3 authors |
| `ecommerce` | product, category, order | Price, Variants, Gallery, Inventory | Shop theme (cart, checkout) | Payments, Cart | 20 products, 5 categories |
| `minimal` | page | - | Bare theme | - | 1 page |

**Código de scaffold em `packages/create-okcms/src/commands/init.ts`** apenas copia arquivos base - **não processa templates específicos**.

---

### 1.5 SDKs - Stubs Quase Vazios

| SDK | Linhas | Exports Reais | O Que Falta |
|-----|--------|---------------|-------------|
| `admin-sdk` | 886 bytes | `AdminSDKTypes` (tipos apenas) | Hooks: `useContent`, `useMedia`, `useSettings`, `useUsers`; Components: `ContentEditor`, `MediaLibrary`, `SettingsForm`; Utils: `formatDate`, `cn`, `t` |
| `plugin-sdk` | 6.535 | Manifest types, `registerPublicRoute`, `definePlugin` | Admin bundle utilities, Server hooks helpers, Field type registration helpers, Settings schema builders |
| `theme-sdk` | 6.078 | `PageData`, `ThemePageData`, `renderTheme` types | Block helpers, Component registry, i18n helpers, SEO helpers, Theme settings types |

**Exemplo do que `admin-sdk` deveria exportar:**
```typescript
// packages/cms/src/admin-sdk/index.ts (ideal)
export { useContent, useContentList, useContentTypes } from './hooks/useContent';
export { useMedia, useMediaUpload } from './hooks/useMedia';
export { useSettings, useSettingsGroups } from './hooks/useSettings';
export { useUsers, useRoles } from './hooks/useUsers';
export { ContentEditor } from './components/ContentEditor';
export { MediaLibrary } from './components/MediaLibrary';
export { FieldRenderer, registerFieldType } from './components/FieldRenderer';
export { cn, formatDate, formatCurrency } from './utils';
export { useTranslation, useLocale } from './i18n';
```

---

### 1.6 Colaboração (Yjs/CRDT) - Persistência Apenas em Memória

**Arquivo:** `packages/cms/src/server/collaboration/index.ts` (357 linhas)

**O que funciona:**
- WebSocket handler com Bun
- Awareness (cursors, selections, presence)
- Auto-persist a cada 30s (`startAutoPersist`)
- Auth via `authorizeCollaborationAccess`

**O que NÃO funciona em produção:**
```typescript
// Linha 33: IN-MEMORY ONLY - não sobrevive a restart, não escala
const docStore = new Map<string, Y.Doc>();
const awarenessStore = new Map<string, awarenessProtocol.Awareness>();
const clientStore = new Map<string, Set<ServerWebSocket<CollaborationWSData>>>();
```

**Gaps:**
1. **Redis Persistence** - `y-redis` ou custom adapter para persistir `Y.Doc` updates
2. **Conflict Resolution UI** - Admin page para ver conflitos, resolver manualmente
3. **Field Types Integration** - Só funciona em `content.body` (TipTap). Field types em `content_meta` não sincronizam
4. **Offline Support** - y-indexeddb no cliente
5. **Document Cleanup** - Limpar docs órfãos, TTL

---

## 2. PROBLEMAS ARQUITETURAIS (Análise Graphify)

### 2.1 Mutant Duplicates - 29 Pares 100% Idênticos

**Causa Raiz:** `packages/create-okcms/themes/default/` duplica `packages/cms/themes/default/` e `packages/cms/src/scripts/templates/theme/src/`

| Arquivo | Cópias | Locais | Risco |
|---------|--------|--------|-------|
| `postcss.config.js` | 3 | `create-okcms/themes/default/`, `cms/themes/default/`, `cms/src/scripts/templates/theme/src/` | Build config drift |
| `vite.config.ts` | 2 | `create-okcms/themes/default/`, `cms/themes/default/` | Build config drift |
| `core-blocks.tsx` | 2 | `create-okcms/themes/default/src/blocks/`, `cms/themes/default/src/blocks/` | Block rendering divergence |
| `registry.ts` | 3 | `create-okcms/themes/default/src/blocks/`, `cms/src/blocks/`, `cms/themes/default/src/blocks/` | Block registry divergence |
| `entry-server.tsx` | 3 | `create-okcms/themes/default/src/`, `cms/src/scripts/templates/theme/src/`, `cms/themes/default/src/` | SSR entry divergence |
| `renderMetaFields.tsx` | 2 | `create-okcms/themes/default/src/lib/`, `cms/themes/default/src/lib/` | Field rendering divergence |
| `LocaleProvider.tsx` | 2 | `create-okcms/themes/default/src/lib/`, `cms/themes/default/src/lib/` | i18n provider divergence |
| `ThemeProvider.tsx` | 2 | `create-okcms/themes/default/src/lib/`, `cms/themes/default/src/lib/` | Theme provider divergence |

**Impacto Real:**
- Mudança em `cms/themes/default/src/blocks/core-blocks.tsx` **não propaga** para `create-okcms`
- Novo projeto criado com `create-okcms` recebe **código stale**
- Correções de bug no tema precisam ser aplicadas em 2-3 lugares

**Solução:** Single Source of Truth em `packages/cms/themes/default/`. `create-okcms` deve **copiar** de lá no scaffold, não manter cópia própria.

---

### 2.2 Architecture Violations - 886 Violações

**Padrão:** Código frontend (templates de tema) importando módulos backend/internos

**Exemplos Reais (do `sdd_drift_signals`):**
```
packages/create-okcms/themes/default/src/blocks/core-blocks.tsx: importa ./registry (frontend → backend)
packages/create-okcms/themes/default/src/lib/renderMetaFields.tsx: importa ./utils (frontend → backend)
packages/create-okcms/themes/default/src/lib/LocaleProvider.tsx: importa react (frontend → backend)
packages/create-okcms/themes/default/src/lib/ThemeProvider.tsx: importa react (frontend → backend)
packages/create-okcms/themes/default/src/entry-client.tsx: importa react-dom/client, react, @oktis-works/okcms/theme-sdk, ./App
packages/create-okcms/themes/default/src/components/Archive.tsx: importa lucide-react, ../lib/utils
```

**Causa:** Templates de tema colocados em `create-okcms` (ferramenta CLI) em vez de serem templates puros de tema.

**Solução:** Mover templates de tema para `packages/cms/themes/` apenas. `create-okcms` copia via `fs.copy()`.

---

### 2.3 Pattern Fragmentation

- Rotas duplicadas: `GET /api/v1/themes/:id` e `DELETE /api/v1/themes/:id` definidas duas vezes no grafo

---

## 3. COBERTURA DE TESTES - Crítica

### 3.1 Contagem de Testes vs Módulos

| Pacote | Módulos/Páginas | Arquivos de Teste | Cobertura Estimada |
|--------|-----------------|-------------------|-------------------|
| `cms` (server) | 30+ modules | 13 test files | ~40% |
| `cms/admin` | 20+ pages | 6 test files | ~30% |
| `create-okcms` | 5+ commands | 3 test files | ~60% |

### 3.2 Áreas Críticas SEM Testes

| Área | Testes Existentes | O Que Falta |
|------|-------------------|-------------|
| **E2E Tests** | 0 (`tests/e2e/` vazio) | Login, CRUD conteúdo, upload mídia, settings, plugins, temas |
| **Integration Tests** | 0 | API endpoints com banco real, auth flow, webhooks |
| **Visual Regression** | 0 (Playwright configurado) | Admin pages, theme rendering, RTL layouts |
| **Storage Drivers** | 1 (S3 `test()`) | Local, R2, MinIO, GCS, Azure, B2, Wasabi, DO Spaces - upload/download/delete |
| **Field Types** | 2 (registry apenas) | Editor components, conditional logic, repeaters, flexible content, validation |
| **Collaboration** | 0 | WebSocket connect, sync, awareness, persist, auth, conflict |
| **Plugin System** | 0 | Admin bundle load, slots (sidebar, dashboard, meta boxes), server hooks |
| **Theme SSR** | 0 | `renderTheme()`, `buildPageData()`, blocks, i18n, preview mode |
| **Customer Auth** | 0 | Todas as rotas, middleware, session, SSR integration |
| **CLI Commands** | 0 | Todos os 15 comandos faltantes |

---

## 4. DRIFT DOCUMENTAÇÃO VS CÓDIGO

### 4.1 FUNCIONALIDADES.md vs Implementação

| Seção | Documentado | Implementado | Gap Detalhado |
|-------|-------------|--------------|---------------|
| 1. Auth & Session | ✅ Completo | ✅ | Menor: cross-tab lock (linha 24) não implementado |
| 1.5 Customer Auth | ✅ Completo (54 linhas) | ❌ **ZERO** | Gap total - ver §1.2 |
| 2. Users/Roles | ✅ | ✅ | |
| 3. Conteúdo | ✅ | ✅ | |
| 4. Mídia + Storage | ✅ | ⚠️ | Migration UI (Admin) faltando |
| 4.1 Storage Drivers | ✅ 9 drivers | ⚠️ 2 testados | Local + S3 só; R2, MinIO, GCS, Azure, B2, Wasabi, DO não testados |
| 5. Taxonomias | ✅ | ✅ | |
| 6. Menus | ✅ | ✅ | |
| 7. Comentários | ✅ | ✅ | |
| 8. Settings | ✅ | ✅ | |
| 9. Field Types | ✅ Extensivo (394 lin) | ⚠️ ~30% | Gap massivo - ver §1.3 |
| 10. i18n | ✅ | ✅ | |
| 11. Temas | ✅ | ✅ | |
| 12. Plugins | ✅ | ⚠️ | Admin bundles OK, slots parciais (sidebar, dashboard widgets, meta boxes, columns, action links, editors) |
| 13. Webhooks | ✅ | ✅ | |
| 14. API Keys | ✅ | ✅ | |
| 15. Logging | ✅ | ✅ | |

### 4.2 API.md vs Rotas Reais

**API está bem alinhada** - principais gaps estão em CLI, SDKs e features avançadas.

---

## 5. PROBLEMAS DE QUALIDADE DE CÓDIGO

### 5.1 Bundle Warnings (Build Output)

```
dist/assets/vendor-DC4NRSAT.js        2,244.08 kB (gzip: 652.95 kB)  ⚠️ > 500kb
dist/assets/index-7NJBGRVz.js           428.66 kB (gzip: 88.33 kB)   ⚠️ > 500kb
dist/themes/default/client/entry.js     413.92 kB (gzip: 102.42 kB)  ⚠️ > 500kb
```

**Recomendação:** Habilitar code splitting no Vite:
```typescript
// vite.config.ts
build: {
  rolldownOptions: {
    output: {
      codeSplitting: true,
      manualChunks: {
        vendor: ['react', 'react-dom', 'react-router'],
        ui: ['@radix-ui/*', 'lucide-react'],
        editor: ['@tiptap/*'],
        yjs: ['yjs', 'y-protocols', 'lib0'],
      }
    }
  }
}
```

### 5.2 Module Directive Warnings

```
"use client" directive may not be preserved when bundling
```
Afeta: `core-blocks.tsx`, `renderMetaFields.tsx`, internals do `lucide-react`

**Causa:** Rolldown/Vite não preserva diretiva module-level `"use client"` (Next.js pattern). No Bun/Vite SSR, usar `entry-client.tsx` como client entry point.

### 5.3 Graph Health Warning (Graphify)

```
GRAPH HEALTH WARNING: 
  123 dangling-endpoint edges; 
  45 missing-endpoint edges; 
  12 self-loop edges
```
Indica extração incompleta ou edges stale no grafo. Executar `graphify --update --force` para rebuild limpo.

---

## 6. PLANO DE AÇÃO PRIORIZADO

### P0 - CRÍTICO (Bloqueia Uso em Produção)

#### 1. Implementar CLI Commands Faltantes (Mínimo Viável)
```bash
# Ordem de prioridade:
1. build.ts       # Build produção completo
2. start.ts       # Iniciar servidor produção
3. migrate.ts     # rodar drizzle-kit migrate
4. seed.ts        # db:seed
5. sync-version.ts # sincronizar versões packages
6. theme-build.ts # build tema
7. theme-dev.ts   # dev server tema
8. theme-create.ts # scaffold tema
9. plugin-build.ts # build plugin
10. plugin-install.ts
11. plugin-activate.ts
12. plugin-deactivate.ts
13. plugin-create.ts
14. dev-all.ts    # docker-compose + dev
```

**Estimativa:** ~2-3 dias para MVP (1-5), ~1 semana para completo.

#### 2. Customer Authentication (Gap Total)
```bash
# Arquivos a criar:
packages/cms/src/server/db/schema.ts          # + customer_users, customer_sessions, customer_password_reset_tokens
packages/cms/src/server/modules/customer-auth.ts  # 6 rotas POST
packages/cms/src/server/middleware/customer-auth.ts # middleware
packages/cms/src/server/page-data.ts              # integrar customer no buildPageData
packages/cms/src/plugin-sdk/index.ts              # registerPublicRoute
packages/cms/admin/src/pages/auth/                # páginas login/register cliente (opcional)
```

**Estimativa:** ~3-4 dias.

#### 3. Fix Mutant Duplicates (Single Source of Truth)
```bash
# 1. Deletar packages/create-okcms/themes/default/ (manter apenas base/)
# 2. Modificar init.ts para copiar de packages/cms/themes/default/
# 3. Verificar packages/cms/src/scripts/templates/theme/src/ - consolidar
# 4. Rodar graphify --force para rebuild limpo
```

**Estimativa:** ~4 horas.

#### 4. Redis Persistence para Collaboration
```bash
# Adicionar y-redis ou custom adapter
# packages/cms/src/server/collaboration/index.ts
# - Substituir Map por Redis-backed storage
# - Persistir Y.Doc updates em Redis
# - Cleanup TTL para docs órfãos
```

**Estimativa:** ~2 dias.

---

### P1 - ALTO (Paridade de Features Documentadas)

#### 5. Completar Field Types System
```bash
# Fases:
Fase 1 - Core Types (1 semana):
  - Conditional Logic parser + evaluator (client + server)
  - RepeaterField component + subfields
  - GroupField component
  - Integração mergeFieldTypeGroupsWithValues() em page-data.ts

Fase 2 - Advanced Types (1 semana):
  - FlexibleContentField (layouts, rows, columns)
  - RichTextField (TipTap completo)
  - RelationshipField (busca + seleção)
  - Image/GalleryField (media library integration)

Fase 3 - Plugin Types + Validation (3 dias):
  - JSON Schema Draft-07 validator
  - Plugin field type registration
  - Admin components para plugin types
```

#### 6. Templates Reais do create-okcms
```bash
# Cada template precisa:
packages/create-okcms/src/templates/default/
  ├── content-types.json        # Definições de content types
  ├── field-groups.json         # Field groups com location rules
  ├── theme-config.json         # Config do tema
  ├── plugins.json              # Plugins pré-instalados
  ├── seed.ts                   # Dados iniciais
  └── README.md                 # Docs do template

# Modificar init.ts para processar template específico
```

#### 7. Build Out SDKs
```bash
# admin-sdk (prioridade alta - usado no admin)
packages/cms/src/admin-sdk/
  ├── hooks/
  │   ├── useContent.ts
  │   ├── useMedia.ts
  │   ├── useSettings.ts
  │   └── useUsers.ts
  ├── components/
  │   ├── ContentEditor.tsx
  │   ├── MediaLibrary.tsx
  │   ├── FieldRenderer.tsx
  │   └── SettingsForm.tsx
  ├── utils/
  │   ├── format.ts
  │   └── validation.ts
  └── i18n/
      └── useTranslation.ts

# plugin-sdk + theme-sdk similares
```

#### 8. Migration UI no Admin (Settings → Media)
```bash
# packages/cms/admin/src/pages/settings/MediaSettingsPage.tsx (novo)
# - Driver selector
# - Driver config forms (por driver)
# - "Testar Conexão" button → POST /api/v1/media/storage/test
# - "Migrar Arquivos" button → POST /api/v1/media/migrate {from, to, batchSize, dryRun}
# - Progress indicator (polling job status)
```

---

### P2 - MÉDIO (Qualidade e Completude)

#### 9. E2E Tests com Playwright
```bash
# tests/e2e/
├── auth.spec.ts           # login, logout, protected routes, refresh
├── content.spec.ts        # CRUD, publish, unpublish, delete, revisions
├── media.spec.ts          # upload, list, filter, replace, delete
├── settings.spec.ts       # all tabs, bulk update, history
├── field-types.spec.ts    # editor, conditional logic, repeaters
├── plugins.spec.ts        # install, activate, admin bundles
├── themes.spec.ts         # activate, config, preview, build
├── collaboration.spec.ts  # multi-user editing, awareness
└── customer-auth.spec.ts  # login, register, SSR integration
```

#### 10. Integration Tests (API + DB)
```bash
# packages/cms/tests/integration/
├── auth.test.ts
├── content.test.ts
├── media.test.ts
├── webhooks.test.ts
└── plugins.test.ts
```

#### 11. Code Splitting + Bundle Optimization
```bash
# vite.config.ts (admin + theme)
build: {
  chunkSizeWarningLimit: 1000,
  rolldownOptions: {
    output: {
      codeSplitting: true,
      manualChunks: (id) => {
        if (id.includes('node_modules')) {
          if (id.includes('@radix-ui') || id.includes('lucide-react')) return 'ui';
          if (id.includes('@tiptap')) return 'editor';
          if (id.includes('yjs') || id.includes('y-protocols') || id.includes('lib0')) return 'collab';
          return 'vendor';
        }
      }
    }
  }
}
```

#### 12. Fix Architecture Violations
```bash
# 1. Mover templates de tema de create-okcms para cms/themes/
# 2. Atualizar init.ts para copiar de cms/themes/
# 3. Remover imports backend dos templates frontend
# 4. Garantir que theme-sdk não vaze para código do tema
```

---

### P3 - BAIXO (Polimento)

#### 13. Completar Plugin Slots
- Dashboard widgets
- Meta boxes no editor de conteúdo
- Colunas na listagem de conteúdo
- Action links (bulk actions)
- Editores customizados

#### 14. Visual Regression Tests
```bash
# Playwright + pixelmatch
# Baseline screenshots para cada admin page + theme templates
# Testar RTL (ar-SA, he-IL, fa-IR)
```

#### 15. Documentation Sync
- Verificar todos `.md` (README, API, PLUGIN, THEME, CLI, CHANGELOG) contra implementação
- Atualizar `packages/create-okcms/src/templates/*/` docs
- Gerar API.md automaticamente do código (OpenAPI/Swagger)

---

## 7. INSIGHTS DO GRAPHIFY

### God Nodes (Abstrações Core - Mais Conectadas)
| Rank | Nó | Edges | Significado |
|------|-----|-------|-------------|
| 1 | `useTranslation()` | 141 | i18n onipresente |
| 2 | `cn()` | 116 | Utility className (Tailwind merge) |
| 3 | `Button` | 102 | Componente base Shadcn |
| 4 | `Card` / `CardContent` | 90 | Layout wrapper |
| 5 | `useToast()` | 70 | Notificações |
| 6 | `Badge()` | 68 | Status labels |
| 7 | `CardTitle` | 66 | Headings |
| 8 | `CardHeader` | 64 | Section headers |
| 9 | `Input` | 64 | Form input base |

**Insight:** UI components e i18n são o verdadeiro core - não business logic. Típico de React admin apps.

---

### Surprising Connections (Conexões Surpreendentes)
| Conexão | Tipo | Arquivos | Significado |
|---------|------|----------|-------------|
| `Task 4: Layout.tsx` → `buildNavigation()` | INFERRED | `docs/superpowers/plans/2026-12-15-plugin-admin-pages.md` → `packages/cms/admin/src/components/layout/Layout.tsx` | Plugin system injeta sidebar no core layout |
| `CHANGELOG.md` → `renderTheme()` | INFERRED | `CHANGELOG.md` → `packages/cms/src/server/theme-runtime.ts` | Docs referenciam implementação |
| `Core (packages/cms/admin)` → `loadPluginAdminBundle()` | INFERRED | `docs/superpowers/specs/2026-12-15-plugin-admin-pages-design.md` → `packages/cms/admin/src/lib/component-registry.tsx` | Spec drive implementation |
| `Task 8: build-plugin.ts` → `buildAdminBundle()` | INFERRED | `docs/superpowers/plans/2026-12-15-plugin-admin-pages.md` → `packages/cms/src/scripts/build-plugin.ts` | Build script para plugin admin |
| `9.12 buildPageData()` → `PageData` | INFERRED | `FUNCIONALIDADES.md` → `packages/cms/src/server/page-data.ts` | Função central do SSR |

---

### Suggested Questions (Perguntas que o Grafo Responde)
1. **"Por que `PageData` conecta `field-type-merger.ts`, `13. Customer Auth`, `ssr.ts`, `THEME.md` (6x), `page-data.ts`?"**  
   → High betweenness centrality (0.068) - **cross-community bridge**. `PageData` é o contrato entre server, theme, field types, customer auth.

2. **"O que conecta `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended` ao resto?"**  
   → 2 weakly-connected nodes - **documentation gaps ou missing edges**. Config de lint isolada.

3. **"`dependencies` community deveria ser splitada?"**  
   → Cohesion 0.043 - **nodes fracamente interconectados**. 46 deps em um community.

4. **"Por que `API Reference` conecta 15+ módulos?"**  
   → High betweenness (0.054) - **cross-community bridge**. API docs referenciam tudo.

5. **"Por que `registerPublicRoute()` conecta `PageData`, `plugins/hooks.ts`, `page-data.ts`, `13. Customer Auth`?"**  
   → Bridge entre plugin system, SSR e customer auth.

---

## 8. COMANDOS DE VERIFICAÇÃO

```bash
# Testes unitários (passando)
bun run test

# Build check (passa com warnings)
bun run build

# Type check (não configurado globalmente)
# cd packages/cms && bunx tsc --noEmit
# cd packages/cms/admin && bunx tsc --noEmit

# Lint (não configurado globalmente)
# bunx oxlint .

# Graphify health check
graphify query "architecture issues"

# Clone detection
sdd_clone_detection

# Drift signals
sdd_drift_signals

# Code quality
sdd_code_quality --action analyze_codebase

# Graphify rebuild limpo (se health warning persistir)
graphify . --force --update
```

---

## 9. ANÁLISE DETALHADA POR MÓDULO (Server)

### Módulos Implementados vs Documentados

| Módulo | Arquivo | Linhas | Endpoints | Testes | Status |
|--------|---------|--------|-----------|--------|--------|
| `auth.ts` | `modules/auth.ts` | 12.965 | 6 | ✅ | Completo |
| `content.ts` | `modules/content.ts` | 27.184 | 14 | ❌ | Core OK, faltam testes |
| `media.ts` | `modules/media.ts` | 13.767 | 11 | ❌ | Core OK, faltam testes drivers |
| `users.ts` | `modules/users.ts` | 15.677 | 10 | ❌ | Completo |
| `settings.ts` | `modules/settings.ts` | 9.206 | 6 | ❌ | Completo |
| `themes.ts` | `modules/themes.ts` | 10.608 | 9 | ❌ | Completo |
| `plugins.ts` | `modules/plugins.ts` | 20.315 | 8 | ❌ | Admin bundles OK, slots parciais |
| `webhooks.ts` | `modules/webhooks.ts` | 6.174 | 7 | ✅ | Completo |
| `api-keys.ts` | `modules/api-keys.ts` | 5.852 | 5 | ❌ | Completo |
| `comments.ts` | `modules/comments.ts` | 9.606 | 4 | ❌ | Completo |
| `taxonomies.ts` | `modules/taxonomies.ts` | 13.767 | 12 | ❌ | Completo |
| `menus.ts` | `modules/menus.ts` | 10.629 | 7 | ❌ | Completo |
| `field-groups.ts` | `modules/field-groups.ts` | 54.252 | 17 | ✅ | API OK, editor faltando |
| `revisions.ts` | `modules/revisions.ts` | 8.994 | 5 | ✅ | Completo |
| `scheduling.ts` | `modules/scheduling.ts` | 12.607 | 5 | ❌ | Completo |
| `seo.ts` | `modules/seo.ts` | 17.064 | 5 | ❌ | Completo |
| `i18n.ts` | `modules/i18n.ts` | 18.433 | 10 | ❌ | Completo |
| `blocks.ts` | `modules/blocks.ts` | 4.149 | 6 | ❌ | Básico |
| `audit.ts` | `modules/audit.ts` | 7.519 | 2 | ✅ | Completo |
| `dashboard.ts` | `modules/dashboard.ts` | 7.644 | 3 | ❌ | Completo |
| `search.ts` | `modules/search.ts` | 8.185 | 1 | ❌ | Básico |
| `notifications.ts` | `modules/notifications.ts` | 2.881 | 1 | ❌ | Básico |
| `email-templates.ts` | `modules/email-templates.ts` | 2.794 | 5 | ❌ | Completo |
| `storage.ts` | `modules/storage.ts` | 3.430 | 6 | ❌ | Config OK, migration UI faltando |
| `public-routes.ts` | `modules/public-routes.ts` | 2.993 | - | ❌ | **Customer auth routes faltando** |
| `collaboration.ts` | `modules/collaboration.ts` | 2.051 | - | ❌ | WS handler OK, persistence não |

**Total:** ~270K linhas de código server-side

---

## 10. ANÁLISE DETALHADA POR PÁGINA (Admin)

### Páginas Admin Implementadas (23)

| Página | Arquivo | Testes | Status |
|--------|---------|--------|--------|
| Dashboard | `DashboardPage.tsx` | ❌ | Widgets básicos |
| Content List | `ContentListPage.tsx` | ❌ | Por content type |
| Content Edit | `ContentEditPage.tsx` | ❌ | **Field types editor incompleto** |
| Content Types | `ContentTypesPage.tsx` + `ContentTypeFormPage.tsx` | ❌ | CRUD completo |
| Media Library | `MediaLibraryPage.tsx` | ❌ | Upload, list, filter |
| Settings | `SettingsPage.tsx` + `EmailTemplatesPage.tsx` + `SettingsHistoryPage.tsx` | ❌ | Grupos, bulk, history |
| Users | `UsersPage.tsx` + `RolesPage.tsx` | ❌ | CRUD + permissions matrix |
| Themes | `ThemesPage.tsx` + `ThemeConfigHistoryPage.tsx` + `ThemeConfigHistoryListPage.tsx` | ❌ | Activate, config, history |
| Plugins | `PluginsPage.tsx` | ❌ | List, install, activate, config |
| Webhooks | `WebhooksPage.tsx` | ❌ | CRUD + test + logs |
| API Keys | `APIKeysPage.tsx` | ❌ | CRUD + revoke |
| Comments | `CommentsPage.tsx` | ❌ | Moderation workflow |
| Taxonomies | `TaxonomiesPage.tsx` + `TaxonomyTermsPage.tsx` | ❌ | Types + terms |
| Menus | `MenusPage.tsx` | ❌ | Drag-drop builder |
| Field Groups | `FieldGroupsPage.tsx` + `FieldGroupEditor.tsx` | ❌ | **Editor incompleto** |
| Scheduling | `SchedulingPage.tsx` + `SchedulingListPage.tsx` | ❌ | Publish/unpublish agendado |
| Translations | `TranslationsPage.tsx` | ❌ | Content translations |
| Revisions | `RevisionsPage.tsx` | ❌ | Diff + restore |
| Audit Logs | `AuditLogsPage.tsx` | ❌ | Filters + stats |
| Collaboration | `CollaborationPage.tsx` | ❌ | Monitor sessions |
| Profile | `ProfilePage.tsx` | ✅ | User profile |
| Auth | `LoginPage.tsx` + `ForgotPasswordPage.tsx` + `RegisterPage.tsx` + `ResetPasswordPage.tsx` | ✅ | Admin auth |

**Gap Principal:** `ContentEditPage.tsx` e `FieldGroupEditor.tsx` não suportam conditional logic, repeaters, flexible content.

---

## Conclusão

**OkCMS está ~70% completo** em relação à especificação documentada. O core CMS (auth, conteúdo, mídia, settings, temas, plugins, webhooks, i18n) **funciona**. Os gaps maiores estão em:

1. **Tooling CLI** (2 de 17 comandos) - bloqueia workflow de desenvolvimento/produção
2. **Customer Auth** (zero implementado) - bloqueia qualquer site público com área de membro
3. **Field Types** (30% implementado) - feature diferenciadora do CMS, editor admin incompleto
4. **Scaffolding Templates** (apenas docs) - `create-okcms` não scaffolding real
5. **SDKs** (stubs) - ecossistema de plugins/temas/admin não viável
6. **Collaboration Persistence** (in-memory only) - não escala, não sobrevive restart
7. **Test Coverage** (sem E2E/integration) - risco de regressão

**Recomendação Estratégica:** Focar em **P0 primeiro** (CLI, Customer Auth, Duplicates, Redis Collab) para tornar o sistema **production-viable**, depois **P1** para **feature parity** com documentação.