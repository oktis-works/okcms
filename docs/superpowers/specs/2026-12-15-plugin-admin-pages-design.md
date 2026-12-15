# Design Doc: Plugin Admin Pages — Rotas Próprias no Admin SPA

**Data:** 2026-12-15  
**Branch:** `release/v2.2.2` (base) → nova feature branch  
**Autor:** Judah Aragão

---

## 1. Intent & Why

Permitir que plugins criem **páginas completas no admin** com URLs próprias (ex: `/plugins/meu-plugin/dashboard`, `/plugins/meu-plugin/settings`), acessíveis via menu lateral, integradas ao sistema de permissões e ao tema do admin — sem quebrar o modelo atual de bundles IIFE independentes.

Hoje plugins só injetam componentes em páginas existentes (slots: sidebar, dashboardWidget, metaBox, etc.). Não há rotas próprias, nem itens de menu navegáveis, nem páginas de configuração dedicadas.

---

## 2. Goals

| Goal | Descrição |
|------|-----------|
| **G1** | Plugin define páginas no `plugin.json` → `admin.sidebar.pages[]` |
| **G2** | URLs funcionais: `/plugins/{slug}/{pageSlug}` |
| **G3** | Itens de menu no sidebar com `href` correto, ícone, permissão, posição |
| **G4** | Bundle admin (IIFE) exporta `adminPages` mapa → carregado sob demanda |
| **G5** | Permissões granulares por página (definidas no manifest) |
| **G6** | Carregamento lazy do bundle (só quando usuário acessa a página) |
| **G7** | Fallback gracioso se bundle falhar (página de erro amigável) |

## 3. Non-Goals

| Non-Goal | Razão |
|----------|-------|
| SSR das páginas do plugin | Bundles são IIFE client-only; SSR adicionaria complexidade de build |
| Module Federation / Vite dynamic import | Quebra compatibilidade com bundles atuais; over-engineering |
| Iframe / proxy server-side | Quebra SPA, tema, providers, auth cookies |
| Rebuild do admin a cada plugin | Um dos princípios do sistema: admin é estável, plugins são dinâmicos |

## 4. Anti-Goals (o que seria falha)

| Anti-Goal | Por que falha |
|-----------|---------------|
| Plugin precisa rebuildar o admin para adicionar página | Quebra o modelo "admin estável, plugins dinâmicos" |
| Páginas do plugin não herdam tema/tokens/providers | UX quebrada, inconsistente |
| Permissão só `plugins:read` genérica | Inseguro; plugins diferentes precisam permissões diferentes |
| Bundle carrega no boot do admin | Performance ruim; plugins não usados não devem pesar |

---

## 5. Approaches Consideradas

| Abordagem | Resumo | Trade-offs | Decisão |
|-----------|--------|------------|---------|
| **A — Rotas Dinâmicas no Admin SPA** (escolhida) | Catch-all `/plugins/:slug/*` + lazy load bundle | ✅ Mínima mudança core, ✅ IIFE mantido, ✅ Lazy load | **Escolhida** |
| B — Server Proxy + Iframe | Proxy `/admin/plugins/:slug/*` → iframe | ❌ Quebra SPA, tema, auth | Rejeitada |
| C — Module Federation / Dynamic Import | Vite MF + React.lazy | ❌ Rebuild admin, quebra IIFE | Rejeitada |

---

## 6. Decisões de Design (as 3 recomendadas)

| Decisão | Escolha | Justificativa |
|---------|---------|---------------|
| **Como o bundle expõe páginas?** | `export const adminPages = { 'dashboard': DashboardPage, 'settings': SettingsPage }` (named export) | Explícito, tree-shakeável, fácil de validar no build |
| **Onde definem as páginas?** | `plugin.json` → `admin.sidebar.pages[]` (já no schema Zod) | Declarativo, server valida, serve no `/api/v1/plugins/:slug` |
| **Permissões?** | Cada página define `permission` string no manifest | Granular, consistente com core (`nav.media` tem `media:read`) |

---

## 7. Arquitetura

### 7.1 Fluxo de Dados

```
plugin.json (manifest)
    │
    ├─ admin.sidebar.pages[] → { slug, label, component, icon?, permission?, position? }
    │
    ▼
/api/v1/plugins/:slug  (server lê manifest, serve admin.sidebar)
    │
    ▼
Layout.tsx (sidebar) → lê plugins, injeta itens com href="/plugins/{slug}/{pageSlug}"
    │
    ▼
App.tsx → <Route path="/plugins/:slug/*" element={<PluginPageRouter />} />
    │
    ▼
PluginPageRouter
    ├─ Carrega plugin manifest via /api/v1/plugins/:slug
    ├─ Encontra pageSlug no manifest
    ├─ loadPluginAdminBundle(slug) → injeta <script>
    ├─ Lê window.{Slug}Admin.adminPages[pageSlug]
    └─ Renderiza componente (ou erro se não encontrado)
```

### 7.2 Estrutura do Bundle Admin (Plugin)

```ts
// src/admin/index.ts (entry do plugin)
import { registerAdminComponents } from '@oktis-works/okcms/admin-sdk';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';

// 1. Componentes de slots (existente)
registerAdminComponents({
  'meu-plugin:MeuWidget': MeuWidget,
});

// 2. PÁGINAS COMPLETAS (NOVO)
export const adminPages = {
  dashboard: DashboardPage,   // → /plugins/meu-plugin/dashboard
  settings: SettingsPage,     // → /plugins/meu-plugin/settings
};
```

### 7.3 Manifest do Plugin (plugin.json)

```json
{
  "slug": "meu-plugin",
  "admin": {
    "entry": "src/admin/index.ts",
    "sidebar": {
      "pages": [
        {
          "slug": "dashboard",
          "label": "Dashboard",
          "component": "DashboardPage",
          "icon": "LayoutDashboard",
          "permission": "meu-plugin:dashboard",
          "position": 10
        },
        {
          "slug": "settings",
          "label": "Configurações",
          "component": "SettingsPage",
          "icon": "Settings",
          "permission": "meu-plugin:settings",
          "position": 20
        }
      ]
    }
  }
}
```

---

## 8. Arquivos a Modificar / Criar

### Core (packages/cms/admin)

| Arquivo | Mudança |
|---------|---------|
| `src/App.tsx` | Adicionar `<Route path="/plugins/:slug/*" element={<PluginPageRouter />} />` |
| `src/components/layout/Layout.tsx` | Processar `plugin.manifest.admin.sidebar.pages[]` e injetar itens no `visibleNavigation` |
| `src/lib/component-registry.tsx` | Exportar `loadPluginAdminBundle` (já existe, só tornar público), adicionar cache de `adminPages` por plugin |
| `src/pages/PluginPageRouter.tsx` | **NOVO** — Componente que resolve slug/page, carrega bundle, renderiza página |

### Server (packages/cms)

| Arquivo | Mudança |
|---------|---------|
| `src/server/modules/plugins.ts` | `GET /api/v1/plugins/:slug` já serve manifest completo; garantir que `admin.sidebar` vem no response |
| `src/server/plugins/loader.ts` | Validar `admin.sidebar.pages[]` no load (opcional, já validado no install) |

### Plugin SDK / Template

| Arquivo | Mudança |
|---------|---------|
| `src/plugin-sdk/index.ts` | Atualizar `AdminManifest` types se necessário (já cobre) |
| `src/scripts/templates/plugin/src/admin/index.ts` | Exemplo de `export const adminPages = {...}` no template |

### Tipos Compartilhados

| Arquivo | Mudança |
|---------|---------|
| `packages/cms/admin/src/admin-sdk-types.ts` | Adicionar `adminPages` no `OkCMSAdminSDK` type contract |

---

## 9. Permissões

- Cada página no manifest pode ter `permission?: string`
- Se definido, `Layout.tsx` filtra o item do menu via `canSee(permission)` (já existe)
- `PluginPageRouter` re-checa permissão antes de renderizar (defesa em profundidade)
- Se plugin não definir, usa `plugins:read` como fallback (consistente com `/plugins` page)

---

## 10. Tratamento de Erros

| Cenário | Comportamento |
|---------|---------------|
| Bundle falha ao carregar (404, JS error) | Página de erro amigável: "Falha ao carregar o plugin. Tente recarregar." + botão "Recarregar" |
| `adminPages[pageSlug]` não existe | Página 404: "Página não encontrada neste plugin" |
| Permissão negada | Redirect para `/` com toast "Acesso negado" |
| Plugin desabilitado | Item não aparece no menu; rota retorna 404 |

---

## 11. Testes Necessários

| Teste | O que valida |
|-------|--------------|
| Unit: `PluginPageRouter` | Carrega bundle, acha componente, renderiza |
| Unit: `Layout.tsx` sidebar | Injeta itens de plugin no menu com href correto |
| Integration: Plugin com 2 páginas | Acessa `/plugins/meu-plugin/dashboard` → renderiza DashboardPage |
| Integration: Permissão | Usuário sem `meu-plugin:dashboard` não vê item no menu |
| E2E: Bundle error | Simula bundle 404 → mostra fallback amigável |

---

## 12. Riscos & Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Bundle IIFE não exporta `adminPages` | Baixa (template orienta) | Página não carrega | Validação no build-plugin: warn se `admin.sidebar.pages[]` existe mas `adminPages` não exportado |
| Conflito de nome de global (`window.MeuPluginAdmin`) | Média | Bundle errado carrega | `adminGlobalName(slug)` já sanitiza; documentar que slug deve ser único |
| Cache de bundle stale após update | Média | Usuário vê versão velha | `loadPluginAdminBundle` já usa `loadedBundles` Set; adicionar `version` query param no script src |

---

## 13. Próximos Passos

1. **Aprovação deste design** → human partner confirma
2. **Invoke `writing-plans`** → gera plano de implementação passo a passo
3. **Implementação** em feature branch `feature/plugin-admin-pages`
4. **Testes** + `graphify update .`
5. **PR para `release/v2.2.2`** (ou nova release branch)

---

## 14. Referências

- `packages/cms/admin/src/App.tsx` — rotas atuais
- `packages/cms/admin/src/components/layout/Layout.tsx` — sidebar navigation
- `packages/cms/admin/src/lib/component-registry.tsx` — `loadPluginAdminBundle`, `registerAdminComponents`
- `packages/cms/src/server/modules/plugins.ts` — `/api/v1/plugins` endpoints
- `packages/cms/src/scripts/build-plugin.ts` — build do bundle admin (IIFE)
- `packages/cms/src/scripts/templates/plugin/src/admin/index.ts` — template do bundle admin
- `packages/cms/src/plugin-sdk/index.ts` — `AdminManifest`, `AdminMenuItem` types