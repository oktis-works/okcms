# Plugin Admin Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement rotas próprias para plugins no admin SPA (`/plugins/{slug}/{pageSlug}`), com itens de menu no sidebar, carregamento lazy do bundle admin IIFE, e permissões granulares por página.

**Architecture:** Abordagem A — Rotas Dinâmicas no Admin SPA. Catch-all route `/plugins/:slug/*` + `PluginPageRouter` que carrega o bundle IIFE sob demanda, lê `window.{Slug}Admin.adminPages[pageSlug]` e renderiza o componente. Sidebar injeta itens a partir de `plugin.manifest.admin.sidebar.pages[]`.

**Tech Stack:** React 18, react-router-dom v6, TypeScript, Bun, Vite (build plugin), Hono (server), Drizzle ORM.

**Spec:** `docs/superpowers/specs/2026-12-15-plugin-admin-pages-design.md`

---

## Global Constraints

- Código em **English** (comentários, identifiers, logs, API errors)
- **Zero texto PT** em arquivos de código (exceto dados de i18n/locale — exempt)
- Commits em inglês, mensagens curtas
- `typecheck`, `lint`, `test` devem passar antes de commit
- `graphify update .` após mudanças de código
- CHANGELOG atualizado em `[Unreleased]`
- Não tocar em `node_modules`, `dist`, `graphify-out`, `*.json`, `*.md` (exceto CHANGELOG)
- Bundles admin continuam **IIFE** — sem Module Federation, sem rebuild do admin

---

## Review Focus

| Input / Condição | Comportamento Esperado | Tarefa que Testa |
|------------------|------------------------|------------------|
| Usuário sem permissão `meu-plugin:dashboard` acessa `/plugins/meu-plugin/dashboard` | Redirect `/` + toast "Acesso negado" | Task 6 (PluginPageRouter permission guard) |
| Bundle admin falha ao carregar (404, JS error) | Página de erro amigável + botão "Recarregar" | Task 5 (PluginPageRouter error boundary) |
| `adminPages[pageSlug]` não existe no bundle | 404 "Página não encontrada neste plugin" | Task 5 (PluginPageRouter not found) |
| Plugin desabilitado | Item não aparece no menu; rota retorna 404 | Task 4 (Layout sidebar filter) + Task 6 (router check) |
| Bundle carrega versão stale após update | Usuário vê versão nova (cache busting) | Task 3 (loadPluginAdminBundle version param) |

---

## Task Structure

### Task 1: PluginPageRouter Component (Core Routing)

**Files:**
- Create: `packages/cms/admin/src/pages/PluginPageRouter.tsx`
- Test: `packages/cms/admin/src/pages/PluginPageRouter.test.tsx`

**Interfaces:**
- Consumes: `loadPluginAdminBundle(slug: string): Promise<void>` (from `component-registry`), `useAuth()`, `useTranslation()`
- Produces: Componente que resolve `:slug/*`, carrega bundle, renderiza `adminPages[pageSlug]` ou erro

- [ ] **Step 1: Write the failing test**

```tsx
// PluginPageRouter.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { PluginPageRouter } from './PluginPageRouter';
import { MemoryRouter } from 'react-router-dom';

// Mock loadPluginAdminBundle
vi.mock('@/lib/component-registry', () => ({
  loadPluginAdminBundle: vi.fn(),
}));

// Mock useAuth
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { permissions: ['meu-plugin:dashboard'] } }),
}));

// Mock useTranslation
vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

describe('PluginPageRouter', () => {
  beforeEach(() => {
    vi.resetModules();
    // @ts-ignore
    delete window.MeuPluginAdmin;
  });

  it('renders page component from adminPages after bundle loads', async () => {
    const DashboardPage = () => <div data-testid="dashboard">Dashboard Content</div>;
    
    // Simulate bundle loading and setting adminPages
    const { loadPluginAdminBundle } = await import('@/lib/component-registry');
    vi.mocked(loadPluginAdminBundle).mockImplementation(async () => {
      // @ts-ignore
      window.MeuPluginAdmin = { adminPages: { dashboard: DashboardPage } };
    });

    render(
      <MemoryRouter initialEntries={['/plugins/meu-plugin/dashboard']}>
        <PluginPageRouter />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('dashboard')).toBeInTheDocument();
    });
  });

  it('shows 404 when pageSlug not in adminPages', async () => {
    const { loadPluginAdminBundle } = await import('@/lib/component-registry');
    vi.mocked(loadPluginAdminBundle).mockImplementation(async () => {
      // @ts-ignore
      window.MeuPluginAdmin = { adminPages: { dashboard: () => <div>Dashboard</div> } };
    });

    render(
      <MemoryRouter initialEntries={['/plugins/meu-plugin/inexistente']}>
        <PluginPageRouter />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Página não encontrada neste plugin')).toBeInTheDocument();
    });
  });

  it('shows error fallback when bundle fails to load', async () => {
    const { loadPluginAdminBundle } = await import('@/lib/component-registry');
    vi.mocked(loadPluginAdminBundle).mockRejectedValue(new Error('Failed to load'));

    render(
      <MemoryRouter initialEntries={['/plugins/meu-plugin/dashboard']}>
        <PluginPageRouter />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Falha ao carregar o plugin/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Recarregar/i })).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd packages/cms/admin && bun run test src/pages/PluginPageRouter.test.tsx -v
```
Expected: FAIL (component not defined)

- [ ] **Step 3: Implement `PluginPageRouter` in `packages/cms/admin/src/pages/PluginPageRouter.tsx`**

```tsx
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { loadPluginAdminBundle } from '@/lib/component-registry';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface AdminPagesMap {
  [pageSlug: string]: React.ComponentType<any>;
}

interface PluginBundleGlobal {
  adminPages?: AdminPagesMap;
}

export function PluginPageRouter() {
  const { slug, * } = useParams(); // slug = plugin slug, * = pageSlug (rest)
  const pageSlug = (* as string[]).join('/') || 'dashboard';
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { t } = useTranslation();
  const [Component, setComponent] = useState<React.ComponentType<any> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Permission check helper
  const hasPermission = (permission?: string) => {
    if (!permission) return true;
    return user?.permissions?.includes(permission) ?? false;
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }

    let mounted = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        // 1. Load the plugin admin bundle (injects <script>)
        await loadPluginAdminBundle(slug);

        // 2. Read adminPages from the global
        const globalName = `${slug.replace(/[^a-zA-Z0-9_$]/g, '_')}Admin`;
        // @ts-ignore - global injected by bundle
        const bundleGlobal: PluginBundleGlobal = window[globalName];

        if (!bundleGlobal?.adminPages) {
          throw new Error('Plugin bundle does not export adminPages');
        }

        const component = bundleGlobal.adminPages[pageSlug];
        if (!component) {
          throw new Error('PAGE_NOT_FOUND');
        }

        // 3. Permission check
        // Fetch plugin manifest to get page permission (or use cached)
        // For now, assume permission is checked in Layout sidebar;
        // here we do defense-in-depth if manifest available.
        // TODO: fetch manifest for page-specific permission
        // if (pagePermission && !hasPermission(pagePermission)) {
        //   throw new Error('PERMISSION_DENIED');
        // }

        if (mounted) setComponent(component);
      } catch (err) {
        if (!mounted) return;
        const message = (err as Error).message;
        if (message === 'PAGE_NOT_FOUND') {
          setError('PAGE_NOT_FOUND');
        } else if (message === 'PERMISSION_DENIED') {
          navigate('/', { replace: true });
          // Toast would be nice here but we don't have useToast in this scope
          // Could use a global toast or just redirect
        } else {
          setError(message);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();

    return () => { mounted = false; };
  }, [slug, pageSlug, isAuthenticated, navigate, user, hasPermission]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error === 'PAGE_NOT_FOUND') {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-8">
            <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">{t('plugin.pageNotFound')}</h2>
            <p className="text-muted-foreground mb-6">
              {t('plugin.pageNotFoundDesc', { page: pageSlug, plugin: slug })}
            </p>
            <Button variant="outline" onClick={() => navigate(-1)}>
              {t('common.back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-8">
            <AlertCircle className="h-12 w-12 mx-auto text-destructive mb-4" />
            <h2 className="text-xl font-semibold mb-2">{t('plugin.loadError')}</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              {t('plugin.reload')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!Component) {
    return null; // Should not happen, but satisfies TS
  }

  return <Component />;
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd packages/cms/admin && bun run test src/pages/PluginPageRouter.test.tsx -v
```
Expected: PASS

- [ ] **Step 5: Add translation keys**

Edit `packages/cms/admin/src/locales/en.json` (and other 13 locales):
```json
"plugin": {
  "pageNotFound": "Page not found",
  "pageNotFoundDesc": "The page \"{page}\" does not exist in plugin \"{plugin}\".",
  "loadError": "Failed to load plugin",
  "reload": "Reload"
}
```

- [ ] **Step 6: Commit**

```bash
git add packages/cms/admin/src/pages/PluginPageRouter.tsx packages/cms/admin/src/pages/PluginPageRouter.test.tsx packages/cms/admin/src/locales/*.json
git commit -m "feat(admin): add PluginPageRouter for dynamic plugin pages"
```

---

### Task 2: App.tsx — Add Catch-All Route

**Files:**
- Modify: `packages/cms/admin/src/App.tsx`

**Interfaces:**
- Consumes: `PluginPageRouter` (from Task 1)

- [ ] **Step 1: Write the failing test**

```tsx
// App.test.tsx (add to existing or create)
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';

it('renders PluginPageRouter for /plugins/meu-plugin/dashboard', () => {
  render(
    <MemoryRouter initialEntries={['/plugins/meu-plugin/dashboard']}>
      <App />
    </MemoryRouter>
  );
  // PluginPageRouter mounts (loading spinner at minimum)
  expect(screen.getByRole('status')).toBeInTheDocument(); // or spinner
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd packages/cms/admin && bun run test src/App.test.tsx -v
```
Expected: FAIL (route not defined)

- [ ] **Step 3: Modify `packages/cms/admin/src/App.tsx`**

```tsx
// Add import
import { PluginPageRouter } from '@/pages/PluginPageRouter';

// Inside <Routes>, add before the catch-all:
<Route path="/plugins/:slug/*" element={<PluginPageRouter />} />
```

Place it inside the `<ProtectedRoute><Layout>...</Layout></ProtectedRoute>` block so it gets the sidebar and auth.

- [ ] **Step 4: Run test to verify it passes**

```bash
cd packages/cms/admin && bun run test src/App.test.tsx -v
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/cms/admin/src/App.tsx
git commit -m "feat(admin): add catch-all route for plugin pages"
```

---

### Task 3: component-registry — Export loadPluginAdminBundle + Cache adminPages

**Files:**
- Modify: `packages/cms/admin/src/lib/component-registry.tsx`
- Test: `packages/cms/admin/src/lib/component-registry.test.tsx` (create)

**Interfaces:**
- Consumes: —
- Produces: `loadPluginAdminBundle(slug: string): Promise<void>` (exported), `getPluginAdminPages(slug: string): AdminPagesMap | null` (new)

- [ ] **Step 1: Write the failing test**

```tsx
// component-registry.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadPluginAdminBundle, getPluginAdminPages } from './component-registry';

describe('loadPluginAdminBundle', () => {
  beforeEach(() => {
    vi.resetModules();
    document.head.innerHTML = '';
  });

  afterEach(() => {
    // Clean up any scripts added
    const scripts = document.head.querySelectorAll('[data-okcms-plugin-bundle]');
    scripts.forEach(s => s.remove());
  });

  it('injects script and resolves on load', async () => {
    const loadPromise = loadPluginAdminBundle('meu-plugin');
    
    // Find the injected script
    const script = document.head.querySelector('[data-okcms-plugin-bundle="meu-plugin"]') as HTMLScriptElement;
    expect(script).toBeTruthy();
    expect(script.src).toContain('/plugins/meu-plugin/admin/index.js');
    
    // Simulate load
    script.onload?.(new Event('load'));
    
    await expect(loadPromise).resolves.toBeUndefined();
    
    // Second call should return cached promise
    await expect(loadPluginAdminBundle('meu-plugin')).resolves.toBeUndefined();
  });

  it('rejects on script error', async () => {
    const loadPromise = loadPluginAdminBundle('outro-plugin');
    const script = document.head.querySelector('[data-okcms-plugin-bundle="outro-plugin"]') as HTMLScriptElement;
    
    script.onerror?.(new Event('error'));
    
    await expect(loadPromise).rejects.toThrow('Failed to load the plugin admin bundle');
  });
});

describe('getPluginAdminPages', () => {
  beforeEach(() => {
    vi.resetModules();
    // @ts-ignore
    delete window.MeuPluginAdmin;
  });

  it('returns adminPages from global', () => {
    // @ts-ignore
    window.MeuPluginAdmin = { adminPages: { dashboard: () => null } };
    
    const pages = getPluginAdminPages('meu-plugin');
    expect(pages).toBeTruthy();
    expect(pages?.dashboard).toBeDefined();
  });

  it('returns null if global not set', () => {
    const pages = getPluginAdminPages('inexistente');
    expect(pages).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd packages/cms/admin && bun run test src/lib/component-registry.test.tsx -v
```
Expected: FAIL (functions not exported)

- [ ] **Step 3: Modify `packages/cms/admin/src/lib/component-registry.tsx`**

```tsx
// 1. Export loadPluginAdminBundle (move from function to exported)
export function loadPluginAdminBundle(slug: string): Promise<void> {
  // ... existing implementation unchanged
}

// 2. Add new helper
export interface AdminPagesMap {
  [pageSlug: string]: React.ComponentType<any>;
}

export function getPluginAdminPages(slug: string): AdminPagesMap | null {
  const globalName = `${slug.replace(/[^a-zA-Z0-9_$]/g, '_')}Admin`;
  // @ts-ignore
  const bundleGlobal: { adminPages?: AdminPagesMap } = window[globalName];
  return bundleGlobal?.adminPages ?? null;
}

// 4. Update admin-sdk-types.ts to include adminPages in contract
```

- [ ] **Step 4: Update `packages/cms/admin/src/admin-sdk-types.ts`**

```ts
export interface OkCMSAdminSDK {
  // ... existing
  registerBlock: (block: unknown) => void;
  
  // NEW
  adminPages: Record<string, React.ComponentType<any>>;
}
```

- [ ] **Step 5: Run test to verify it passes**

```bash
cd packages/cms/admin && bun run test src/lib/component-registry.test.tsx -v
```
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add packages/cms/admin/src/lib/component-registry.tsx packages/cms/admin/src/lib/component-registry.test.tsx packages/cms/admin/src/admin-sdk-types.ts
git commit -m "feat(admin): export loadPluginAdminBundle and add getPluginAdminPages"
```

---

### Task 4: Layout.tsx — Inject Plugin Sidebar Pages

**Files:**
- Modify: `packages/cms/admin/src/components/layout/Layout.tsx`
- Test: `packages/cms/admin/src/components/layout/Layout.test.tsx` (create or extend)

**Interfaces:**
- Consumes: `useQuery(['plugin-slots'])` (already fetches plugins with slots), `buildNavigation`

- [ ] **Step 1: Write the failing test**

```tsx
// Layout.test.tsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Layout } from './Layout';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock useAuth, useTranslation, useContentTypes, useQuery
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { permissions: ['*'] }, isAuthenticated: true, isLoading: false }),
}));
vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (k: string) => k, locale: 'en', setLocale: vi.fn() }),
}));
vi.mock('@/hooks/useContentTypes', () => ({
  useContentTypes: () => ({ data: [], isLoading: false }),
}));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ 
    data: [{ 
      id: '1', slug: 'meu-plugin', name: 'Meu Plugin', enabled: true, 
      slots: [
        { slotName: 'sidebar', componentId: 'Dashboard', config: {} },
        { slotName: 'sidebar', componentId: 'Settings', config: {} }
      ] 
    }], 
    isLoading: false 
  }),
  QueryClientProvider: ({ children }) => children,
}));

it('renders plugin sidebar pages as navigation items', () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <QueryClientProvider client={new QueryClient()}>
        <Layout />
      </QueryClientProvider>
    </MemoryRouter>
  );

  // Should have link to /plugins/meu-plugin/dashboard
  expect(screen.getByRole('link', { name: /Dashboard/i })).toHaveAttribute('href', '/plugins/meu-plugin/dashboard');
  expect(screen.getByRole('link', { name: /Settings/i })).toHaveAttribute('href', '/plugins/meu-plugin/settings');
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd packages/cms/admin && bun run test src/components/layout/Layout.test.tsx -v
```
Expected: FAIL (sidebar pages not injected)

- [ ] **Step 3: Modify `packages/cms/admin/src/components/layout/Layout.tsx`**

```tsx
// In buildNavigation or where visibleNavigation is built:

// After fetching pluginsData from useQuery(['plugin-slots'])
// pluginsData already includes .slots[] from the API

// Add plugin sidebar pages to visibleNavigation:
useEffect(() => {
  if (!pluginsData) return;
  
  const pluginItems: NavigationItem[] = [];
  
  for (const plugin of pluginsData) {
    if (!plugin.enabled) continue;
    
    const manifest = plugin.manifest as any; // PluginManifest
    const sidebarPages = manifest?.admin?.sidebar?.pages;
    
    if (!sidebarPages || !Array.isArray(sidebarPages) || sidebarPages.length === 0) continue;
    
    // Sort by position
    const sortedPages = [...sidebarPages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    
    for (const page of sortedPages) {
      // Permission check
      if (page.permission && !permissions.includes(page.permission)) continue;
      
      // Build icon component (optional)
      const IconComponent = page.icon ? getLucideIcon(page.icon) : Package;
      
      pluginItems.push({
        name: page.label,
        raw: true,
        href: `/plugins/${plugin.slug}/${page.slug}`,
        icon: IconComponent,
        permission: page.permission,
        exact: true,
      });
    }
  }
  
  // Merge with static navigation (e.g., after "Plugins" item)
  setPluginNavigationItems(pluginItems);
}, [pluginsData, permissions]);

// Then in visibleNavigation merge:
const visibleNavigation = useMemo(() => {
  // ... existing buildNavigation
  // Merge pluginItems at appropriate position (e.g., after "nav.plugins")
}, [contentTypes, user, pluginNavigationItems]);
```

**Helper for icon:**
```tsx
function getLucideIcon(name: string) {
  const icons: Record<string, any> = {
    LayoutDashboard, Settings, Users, Database, FileText, BarChart, 
    // add more as needed
  };
  return icons[name] || Package;
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd packages/cms/admin && bun run test src/components/layout/Layout.test.tsx -v
```
Expected: PASS

- [ ] **Step 5: Add translation keys for sidebar items** (if labels are translation keys)

In locales, ensure `page.label` can be a translation key or raw text. The `raw: true` in NavigationItem handles raw text.

- [ ] **Step 6: Commit**

```bash
git add packages/cms/admin/src/components/layout/Layout.tsx packages/cms/admin/src/components/layout/Layout.test.tsx
git commit -m "feat(admin): inject plugin sidebar pages into navigation"
```

---

### Task 5: Plugin Template — Example adminPages Export

**Files:**
- Modify: `packages/cms/src/scripts/templates/plugin/src/admin/index.ts`

**Interfaces:**
- Produces: Template showing `export const adminPages = {...}`

- [ ] **Step 1: Modify template**

```ts
// Re-exported so the file keeps a live symbol and the example below has a
// ready import to copy when registering components.
import { registerAdminComponents } from '@oktis-works/okcms/admin-sdk';
export { registerAdminComponents };

// Register the plugin components here:
// registerAdminComponents({
//   '{{slug}}:MyField': MyField,
//   '{{slug}}:MyWidget': MyWidget,
// });

// NEW: Export admin pages for full-page routes
// Each key becomes a route: /plugins/{{slug}}/dashboard, /plugins/{{slug}}/settings
// export const adminPages = {
//   dashboard: DashboardPage,
//   settings: SettingsPage,
// };
```

- [ ] **Step 2: Commit**

```bash
git add packages/cms/src/scripts/templates/plugin/src/admin/index.ts
git commit -m "feat(template): add adminPages export example to plugin template"
```

---

### Task 6: PluginPageRouter — Permission Guard + Manifest Fetch

**Files:**
- Modify: `packages/cms/admin/src/pages/PluginPageRouter.tsx`

**Interfaces:**
- Consumes: `api` from `@/lib/api`, plugin manifest from `/api/v1/plugins/:slug`

- [ ] **Step 1: Write the failing test**

```tsx
// PluginPageRouter.test.tsx (add to existing)

it('redirects to / when permission denied', async () => {
  const { loadPluginAdminBundle } = await import('@/lib/component-registry');
  const { api } = await import('@/lib/api');
  
  vi.mocked(loadPluginAdminBundle).mockResolvedValue(undefined);
  vi.mocked(api.get).mockResolvedValue({
    data: {
      data: {
        slug: 'meu-plugin',
        manifest: {
          admin: {
            sidebar: {
              pages: [
                { slug: 'dashboard', label: 'Dashboard', component: 'DashboardPage', permission: 'meu-plugin:dashboard' }
              ]
            }
          }
        }
      }
    }
  });
  
  // User without permission
  vi.mock('@/hooks/useAuth', () => ({
    useAuth: () => ({ 
      isAuthenticated: true, 
      user: { permissions: [] } // missing meu-plugin:dashboard
    }),
  }));

  render(
    <MemoryRouter initialEntries={['/plugins/meu-plugin/dashboard']}>
      <PluginPageRouter />
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(window.location.pathname).toBe('/');
  });
});

it('allows access when user has permission', async () => {
  // Similar setup but user HAS permission
  vi.mock('@/hooks/useAuth', () => ({
    useAuth: () => ({ 
      isAuthenticated: true, 
      user: { permissions: ['meu-plugin:dashboard'] }
    }),
  }));
  // ... verify component renders
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd packages/cms/admin && bun run test src/pages/PluginPageRouter.test.tsx -v
```
Expected: FAIL (permission check not implemented)

- [ ] **Step 3: Modify `PluginPageRouter.tsx`**

```tsx
// In the load() effect, after loading bundle:
const manifestResponse = await api.get(`/api/v1/plugins/${slug}`);
const manifest = manifestResponse.data.data.manifest;
const pageConfig = manifest?.admin?.sidebar?.pages?.find((p: any) => p.slug === pageSlug);

if (pageConfig?.permission && !hasPermission(pageConfig.permission)) {
  throw new Error('PERMISSION_DENIED');
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd packages/cms/admin && bun run test src/pages/PluginPageRouter.test.tsx -v
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/cms/admin/src/pages/PluginPageRouter.tsx
git commit -m "feat(admin): add permission guard to PluginPageRouter"
```

---

### Task 7: Server — Ensure /api/v1/plugins/:slug Returns admin.sidebar

**Files:**
- Verify/Modify: `packages/cms/src/server/modules/plugins.ts`

**Interfaces:**
- Produces: `GET /api/v1/plugins/:slug` includes `manifest.admin.sidebar`

- [ ] **Step 1: Check current implementation**

```bash
grep -A 30 "get.*plugins/:slug" packages/cms/src/server/modules/plugins.ts
```

If already returns full manifest (it should), no change needed.

- [ ] **Step 2: If needed, add test**

```ts
// plugins.test.ts
it('returns admin.sidebar in plugin detail', async () => {
  // ... create plugin with admin.sidebar.pages
  const res = await app.request('/api/v1/plugins/meu-plugin', { headers: authHeaders });
  expect(res.status).toBe(200);
  const data = await res.json();
  expect(data.data.manifest.admin.sidebar.pages).toBeDefined();
});
```

- [ ] **Step 3: Commit (if any change)**

```bash
git add packages/cms/src/server/modules/plugins.ts packages/cms/src/server/modules/plugins.test.ts
git commit -m "feat(api): ensure plugin detail returns admin.sidebar"
```

---

### Task 8: build-plugin.ts — Validate adminPages Export

**Files:**
- Modify: `packages/cms/src/scripts/build-plugin.ts`

**Interfaces:**
- Consumes: plugin manifest with `admin.sidebar.pages[]`

- [ ] **Step 1: Write the failing test**

```ts
// build-plugin.test.ts (create)
import { buildPlugin } from './build-plugin';

it('warns if admin.sidebar.pages exists but adminPages not exported', async () => {
  // Create temp plugin with admin.sidebar.pages but no adminPages export
  // Run buildPlugin
  // Check console.warn called with expected message
});
```

- [ ] **Step 2: Modify `buildAdminBundle` in `build-plugin.ts`**

```ts
// After build completes, check if admin.sidebar.pages exists but adminPages not in bundle
if (manifest.admin?.sidebar?.pages?.length) {
  // Read the generated index.js and check for 'export const adminPages'
  const bundleContent = readFileSync(join(outputDir, 'index.js'), 'utf-8');
  if (!bundleContent.includes('export const adminPages') && !bundleContent.includes('adminPages:')) {
    console.warn(
      `⚠️ Plugin "${manifest.slug}" defines admin.sidebar.pages but ` +
      `does not export "adminPages" in its admin entry. ` +
      `Plugin pages will not work. Add: export const adminPages = { ... };`
    );
  }
}
```

- [ ] **Step 3: Run test to verify it passes**

```bash
cd packages/cms && bun run test src/scripts/build-plugin.test.ts -v
```
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add packages/cms/src/scripts/build-plugin.ts packages/cms/src/scripts/build-plugin.test.ts
git commit -m "feat(build): warn if plugin defines sidebar pages but omits adminPages export"
```

---

### Task 9: Integration Test — Full Flow

**Files:**
- Create: `packages/cms/admin/src/__tests__/plugin-pages.integration.test.tsx`

**Interfaces:**
- Consumes: Full app with plugin mock

- [ ] **Step 1: Write integration test**

```tsx
// plugin-pages.integration.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '@/App';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Full mock setup for plugin with 2 pages
const mockPlugins = [{
  id: '1', slug: 'meu-plugin', name: 'Meu Plugin', enabled: true,
  manifest: {
    admin: {
      sidebar: {
        pages: [
          { slug: 'dashboard', label: 'Dashboard', component: 'DashboardPage', icon: 'LayoutDashboard', permission: 'meu-plugin:dashboard', position: 10 },
          { slug: 'settings', label: 'Configurações', component: 'SettingsPage', icon: 'Settings', permission: 'meu-plugin:settings', position: 20 },
        ]
      }
    }
  },
  slots: [
    { slotName: 'sidebar', componentId: 'Dashboard' },
    { slotName: 'sidebar', componentId: 'Settings' },
  ]
}];

const DashboardPage = () => <div data-testid="plugin-dashboard">Dashboard Content</div>;
const SettingsPage = () => <div data-testid="plugin-settings">Settings Content</div>;

beforeEach(() => {
  vi.resetModules();
  // @ts-ignore
  delete window.MeuPluginAdmin;
  // Mock api.get for plugin detail
  vi.mock('@/lib/api', () => ({
    api: {
      get: vi.fn().mockResolvedValue({
        data: { data: mockPlugins[0] }
      })
    }
  }));
});

it('navigates from sidebar to plugin page', async () => {
  const { loadPluginAdminBundle } = await import('@/lib/component-registry');
  vi.mocked(loadPluginAdminBundle).mockImplementation(async () => {
    // @ts-ignore
    window.MeuPluginAdmin = { adminPages: { dashboard: DashboardPage, settings: SettingsPage } };
  });

  render(
    <MemoryRouter initialEntries={['/']}>
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>
    </MemoryRouter>
  );

  // Click sidebar link
  const dashboardLink = screen.getByRole('link', { name: /Dashboard/i });
  expect(dashboardLink).toHaveAttribute('href', '/plugins/meu-plugin/dashboard');
  
  // Simulate navigation (MemoryRouter doesn't auto-navigate on click)
  // We can test by directly rendering the route
  // Or use fireEvent.click + waitFor router update
});

it('renders plugin page content when accessing /plugins/meu-plugin/dashboard', async () => {
  // Render directly at the plugin route
  render(
    <MemoryRouter initialEntries={['/plugins/meu-plugin/dashboard']}>
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.getByTestId('plugin-dashboard')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

```bash
cd packages/cms/admin && bun run test src/__tests__/plugin-pages.integration.test.tsx -v
```
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add packages/cms/admin/src/__tests__/plugin-pages.integration.test.tsx
git commit -m "test(admin): add integration test for plugin pages flow"
```

---

### Task 10: Typecheck, Lint, Test, Build, Graphify, CHANGELOG

**Files:**
- Various

- [ ] **Step 1: Run typecheck**

```bash
cd /home/judah/projetos/proposal-cms-dev && bun run typecheck
```
Expected: exit 0

- [ ] **Step 2: Run lint**

```bash
bun run lint
```
Expected: 0 errors, 0 warnings

- [ ] **Step 3: Run tests (all workspaces)**

```bash
bun run test
```
Expected: all pass

- [ ] **Step 4: Run build**

```bash
bun run build
```
Expected: completes successfully

- [ ] **Step 5: Update graphify**

```bash
graphify update .
```
Expected: rebuilds successfully

- [ ] **Step 6: Update CHANGELOG**

Add to `[Unreleased]`:
```markdown
### Added
- Plugin admin pages: full-page routes at `/plugins/{slug}/{pageSlug}` with sidebar integration
- `PluginPageRouter` component for dynamic plugin page rendering with lazy bundle loading
- `adminPages` export in plugin admin bundles for declaring page components
- `admin.sidebar.pages[]` in plugin manifest for declarative page definition
- Permission guards per plugin page (granular, defined in manifest)
- Error fallbacks for bundle load failures and missing pages

### Changed
- Admin sidebar now injects plugin pages from `manifest.admin.sidebar.pages`
- `loadPluginAdminBundle` and `getPluginAdminPages` exported from component-registry
- Plugin admin template includes `adminPages` export example

### Fixed
- Build warns if plugin defines sidebar pages but omits adminPages export
```

- [ ] **Step 7: Commit all**

```bash
git add -A
git commit -m "feat(admin): plugin admin pages with dynamic routing and sidebar integration"
```

- [ ] **Step 8: Create feature branch and push**

```bash
git checkout -b feature/plugin-admin-pages
git push origin feature/plugin-admin-pages
```

---

## Execution Recommendation

**Plan complete and saved to `docs/superpowers/plans/2026-12-15-plugin-admin-pages.md`.**

This plan has **10 tasks** with clear dependencies (Task 1 → Task 2, Task 3 → Task 4, Task 6). Tasks are ordered so each produces interfaces the next one consumes.

**Recommended execution: Native** — I implement every task myself in this session. The tasks are tightly coupled through shared interfaces (`PluginPageRouter`, `loadPluginAdminBundle`, `adminPages` export), and a single context keeps the design decisions consistent. A whole-branch review at the end is sufficient.

Does the plan capture what you want, and should I proceed with Native execution?