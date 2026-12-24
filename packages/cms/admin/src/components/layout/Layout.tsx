import { Outlet, NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { Header } from './Header';
import { useState, useEffect, useMemo } from 'react';
import { PanelLeftClose, PanelLeftOpen, LogOut, LayoutDashboard, FileText, Image as ImageIcon, Users, MessageSquare, Tags, List, Database, Settings, Palette, Package, Webhook, Key, History, CalendarClock, Users2, Plus, BarChart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { useContentTypes, pluralLabelOf, singularLabelOf, type ContentType } from '@/hooks/useContentTypes';
import { renderSidebarSlots } from '@/lib/component-registry.tsx';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { LOCALES } from '@/components/providers/LocaleProvider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

interface NavigationChild {
  name: string;
  href: string;
  permission?: string;
  /** Parameters for the `t()` lookup of `name`. */
  params?: Record<string, string | number>;
  /** `name` is data (a content type or taxonomy label), not a translation key. */
  raw?: boolean;
  /** Highlight only when the path matches exactly (no child route). */
  exact?: boolean;
  /** Draw a separator above this entry. */
  dividerBefore?: boolean;
}

interface NavigationItem extends NavigationChild {
  icon: typeof LayoutDashboard;
  children?: NavigationChild[];
}

/** Static entries. Content types are appended from the API in `buildNavigation`. */
const staticNavigation: NavigationItem[] = [
  { name: 'cms.nav.dashboard', href: '/', icon: LayoutDashboard },
  { name: 'cms.nav.media', href: '/media', icon: ImageIcon, permission: 'media:read' },
  { name: 'cms.nav.comments', href: '/comments', icon: MessageSquare, permission: 'comments:read' },
  { name: 'cms.nav.users', href: '/users', icon: Users, permission: 'users:read', children: [
    { name: 'cms.nav.users.list', href: '/users' },
    { name: 'cms.nav.users.roles', href: '/roles' },
  ]},
  { name: 'cms.nav.menus', href: '/menus', icon: List, permission: 'menus:read' },
  { name: 'cms.nav.fieldGroups', href: '/field-groups', icon: Database, permission: 'field-types:read' },
  { name: 'cms.nav.taxonomyTypes', href: '/taxonomies', icon: Tags, permission: 'taxonomies:read' },
  { name: 'cms.nav.contentTypes', href: '/content-types', icon: LayoutDashboard, permission: 'content:write' },
  { name: 'cms.nav.scheduling', href: '/scheduling', icon: CalendarClock, permission: 'content:read', children: [
    { name: 'cms.nav.scheduling.list', href: '/scheduling/list' },
  ]},
  { name: 'cms.nav.settings', href: '/settings?tab=general', icon: Settings, permission: 'settings:read', children: [
    { name: 'cms.settings.tabGeneral', href: '/settings?tab=general' },
    { name: 'cms.settings.tabReading', href: '/settings?tab=reading' },
    { name: 'cms.settings.tabWriting', href: '/settings?tab=writing' },
    { name: 'cms.settings.tabMedia', href: '/settings?tab=media' },
    { name: 'cms.settings.tabI18n', href: '/settings?tab=i18n' },
    { name: 'cms.settings.tabSeo', href: '/settings?tab=seo' },
    { name: 'cms.settings.tabSecurity', href: '/settings?tab=security' },
    { name: 'cms.settings.history', href: '/settings/history' },
    { name: 'cms.settings.emailTemplates', href: '/settings/email-templates' },
  ]},
  { name: 'cms.nav.themes', href: '/themes', icon: Palette, permission: 'themes:read', children: [
    { name: 'cms.nav.themes.list', href: '/themes', exact: true },
    { name: 'cms.nav.themes.configHistory', href: '/themes/history' },
  ]},
  { name: 'cms.nav.plugins', href: '/plugins', icon: Package, permission: 'plugins:read' },
  { name: 'cms.nav.translations', href: '/translations', icon: Database, permission: 'i18n:read' },
  { name: 'cms.nav.webhooks', href: '/webhooks', icon: Webhook, permission: 'webhooks:read' },
  { name: 'cms.nav.apiKeys', href: '/api-keys', icon: Key, permission: 'api-keys:read' },
  { name: 'cms.nav.auditLogs', href: '/audit-logs', icon: History, permission: 'audit:read' },
  { name: 'cms.nav.collaboration', href: '/collaboration', icon: Users2, permission: 'content:read' },
];

/**
 * Sidebar menu: one entry per content type, WordPress style.
 * Clicking the label opens the type listing. The chevron opens the children:
 * the current listing, "new item", the taxonomies attached to the type and the
 * type settings.
 */
function buildNavigation(contentTypes: ContentType[]): NavigationItem[] {
  const typeItems: NavigationItem[] = contentTypes.map((type) => {
    const base = `/content/${type.slug}`;
    const plural = pluralLabelOf(type);
    const singular = singularLabelOf(type);

    const children: NavigationChild[] = [
      { name: 'cms.sidebar.allOf', params: { name: plural }, href: base, exact: true },
    ];
    if (!type.singleton) {
      children.push({ name: 'cms.sidebar.newOf', params: { name: singular }, href: `${base}/new`, permission: 'content:write' });
    }
    type.taxonomies.forEach((taxonomy, index) => {
      children.push({
        name: taxonomy.name,
        raw: true,
        href: `${base}/taxonomy/${taxonomy.slug}`,
        permission: 'taxonomies:read',
        dividerBefore: index === 0,
      });
    });
    children.push({
      name: 'cms.sidebar.typeSettings',
      href: `/content-types/${type.id}`,
      permission: 'content:write',
      dividerBefore: type.taxonomies.length > 0,
    });

    return {
      name: plural,
      raw: true,
      href: base,
      icon: FileText,
      permission: 'content:read',
      children,
    };
  });

  const [dashboard, ...rest] = staticNavigation;
  return [dashboard, ...typeItems, ...rest];
}

type Location = ReturnType<typeof useLocation>;

/**
 * A link is active when both its path and its query string match.
 * `/settings?tab=seo` and `/content/type/posts` must not all highlight at once,
 * which is what NavLink's path-only check does.
 */
function isHrefActive(href: string, location: Location, exact = false): boolean {
  const [path, query] = href.split('?');
  if (query !== undefined) {
    return location.pathname === path && location.search === `?${query}`;
  }
  if (exact || path === '/') return location.pathname === path;
  return location.pathname === path || location.pathname.startsWith(`${path}/`);
}

function isItemActive(item: NavigationItem, location: Location): boolean {
  if (item.children?.some((child) => isHrefActive(child.href, location, child.exact))) return true;
  return isHrefActive(item.href, location);
}

function getLucideIcon(name: string) {
  const icons: Record<string, any> = {
    LayoutDashboard, Settings, Users, Database, FileText, BarChart, Package, Webhook, Key, History, CalendarClock, Users2, Plus, ImageIcon, MessageSquare, Tags, List, Palette,
  };
  return icons[name] || Package;
}

function SidebarPluginSlots() {
  return <>{renderSidebarSlots()}</>;
}

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { t, locale, setLocale } = useTranslation();
  const { data: contentTypes = [], isLoading: isLoadingTypes } = useContentTypes();

  // Fetch plugins with sidebar pages for navigation
  const { data: pluginsData, isLoading: _pluginsLoading } = useQuery({
    queryKey: ['plugin-sidebar-pages'],
    queryFn: async () => {
      const response = await api.get('/api/v1/plugins?limit=100');
      return response.data.data;
    },
  });

  // Global navigation shortcuts: press g followed by d/m/u/c. The sequence is
  // intentionally small and never intercepts typing inside form controls.
  useEffect(() => {
    let prefix = false;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key.toLowerCase() === 'g') {
        prefix = true;
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { prefix = false; }, 800);
        return;
      }
      if (!prefix) return;
      prefix = false;
      if (resetTimer) clearTimeout(resetTimer);
      const destinations: Record<string, string> = { d: '/', m: '/media', u: '/users', c: '/content' };
      const destination = destinations[event.key.toLowerCase()];
      if (destination) {
        event.preventDefault();
        navigate(destination);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [navigate]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const visibleNavigation = useMemo(() => {
    const permissions = user?.permissions ?? [];
    const canSee = (permission?: string) => !permission || permissions.includes(permission);
    // Add plugin sidebar pages
    const pluginItems: NavigationItem[] = [];
    const plugins = pluginsData ?? [];
    
    for (const plugin of plugins) {
      if (!plugin.enabled) continue;
      
      const manifest = plugin.manifest as any;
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

    // Merge plugin items after the "Plugins" menu item
    const staticBase = buildNavigation(contentTypes)
      .filter((item) => canSee(item.permission))
      .map((item) => ({
        ...item,
        children: item.children?.filter((child) => canSee(child.permission)),
      }));
    
    // Find the index of "nav.plugins" to insert plugin items after it
    const pluginsIndex = staticBase.findIndex(item => item.name === 'nav.plugins');
    const merged = pluginsIndex >= 0
      ? [...staticBase.slice(0, pluginsIndex + 1), ...pluginItems, ...staticBase.slice(pluginsIndex + 1)]
      : [...staticBase, ...pluginItems];
    
    return merged;
  }, [contentTypes, user, pluginsData]);

  // Sincroniza qual dropdown deve ficar aberto com base na rota ativa.
  // Quando o usuário navega por URL diretamente, o dropdown do item pai
  // correspondente permanece aberto.
  useEffect(() => {
    const parentWithActiveChild = visibleNavigation.find((item) =>
      item.children?.some((child) => isHrefActive(child.href, location, child.exact))
    );
    setActiveDropdown(parentWithActiveChild?.name ?? null);
  }, [location, visibleNavigation]);

  return (
    <div className="min-h-screen bg-background flex">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden bg-card border-r transition-all duration-200 lg:block',
          collapsed ? 'w-16' : 'w-64'
        )}
        aria-label={t('cms.sidebar.mainNavigation')}
      >
        <SidebarContent
          items={visibleNavigation}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed(!collapsed)}
          location={location}
          t={t}
          locale={locale}
          setLocale={setLocale}
          user={user}
          logout={logout}
          isLoadingTypes={isLoadingTypes && contentTypes.length === 0}
          activeDropdown={activeDropdown}
          setActiveDropdown={setActiveDropdown}
        />
      </aside>

      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>{t('cms.sidebar.mainNavigation')}</SheetTitle>
            <SheetDescription>{t('cms.sidebar.mainNavigation')}</SheetDescription>
          </SheetHeader>
          <SidebarContent
            items={visibleNavigation}
            collapsed={false}
            location={location}
            t={t}
            locale={locale}
            setLocale={setLocale}
            user={user}
            logout={logout}
            isLoadingTypes={isLoadingTypes && contentTypes.length === 0}
            activeDropdown={activeDropdown}
            setActiveDropdown={setActiveDropdown}
          />
        </SheetContent>
      </Sheet>

      <div className={cn('flex-1 flex flex-col min-w-0 lg:ml-64', collapsed && 'lg:ml-16')}>
        <Header onMenuClick={() => setSidebarOpen(true)} collapsed={collapsed} />
        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

interface SidebarContentProps {
  items: NavigationItem[];
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  location: Location;
  t: (key: string, params?: Record<string, string | number>) => string;
  locale: string;
  setLocale: (l: string) => Promise<void> | void;
  user: UserMenuUser | null;
  logout: () => Promise<void> | void;
  isLoadingTypes?: boolean;
  activeDropdown: string | null;
  setActiveDropdown: (id: string | null) => void;
}

function SidebarContent({ items, collapsed, onToggleCollapsed, location, t, locale, setLocale, user, logout, isLoadingTypes, activeDropdown, setActiveDropdown }: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 items-center justify-between px-4 border-b', collapsed && 'justify-center')}>
        {!collapsed && (
          <NavLink to="/" aria-label="OkCMS" className="flex items-center">
            <BrandLogo />
          </NavLink>
        )}
        {onToggleCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapsed}
            className={cn(collapsed && 'mx-auto')}
            aria-label={collapsed ? t('cms.sidebar.expand') : t('cms.sidebar.collapse')}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </Button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label={t('cms.sidebar.mainNavigation')}>
        {items.map((item) => (
          <NavItem
            key={`${item.name}-${item.href}`}
            item={item}
            location={location}
            collapsed={collapsed}
            t={t}
            activeDropdown={activeDropdown}
            setActiveDropdown={setActiveDropdown}
          />
        ))}
        {isLoadingTypes && !collapsed && (
          <div className="space-y-2 px-3 py-2" aria-hidden="true">
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        )}
        <SidebarPluginSlots />
      </nav>

      <div className="p-4 border-t">
        {!collapsed && (
          <div className="space-y-3">
            <LocaleSelector locale={locale} setLocale={setLocale} t={t} />
            <UserMenu user={user} onLogout={logout} t={t} />
          </div>
        )}
        {collapsed && (
          <div className="flex flex-col items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocale(locale === 'pt-BR' ? 'en' : 'pt-BR')}
              className="text-xs"
              title={t('cms.header.language')}
            >
              {locale === 'pt-BR' ? 'EN' : 'PT'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              title={t('cms.header.logout')}
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function NavItem({
  item,
  location,
  collapsed,
  t,
  activeDropdown,
  setActiveDropdown,
}: {
  item: NavigationItem;
  location: Location;
  collapsed: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  activeDropdown: string | null;
  setActiveDropdown: (id: string | null) => void;
}) {
  const hasChildren = Boolean(item.children && item.children.length > 0);
  const isSelfActive = isHrefActive(item.href, location, true);
  const hasActiveChild = hasChildren && item.children!.some((child) => isHrefActive(child.href, location, child.exact));
  const isActive = isSelfActive || hasActiveChild;
  const open = activeDropdown === item.name;

  const label = (node: NavigationChild) =>
    node.raw ? node.name : t(node.name, node.params);

  // Clicar no link pai: se tem children, abre/mantém este dropdown;
  // se não tem children, fecha qualquer dropdown aberto.
  const handleParentClick = () => {
    if (hasChildren) {
      setActiveDropdown(item.name);
    } else {
      setActiveDropdown(null);
    }
  };

  // Clicar em um sublink: fecha o dropdown.
  const handleChildClick = () => {
    setActiveDropdown(null);
  };

  if (hasChildren) {
    return (
      <div>
        <div className={cn(
          'flex items-center rounded-lg transition-colors',
          isSelfActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
        )}>
          <Link
            to={item.href}
            onClick={handleParentClick}
            aria-current={isActive ? 'page' : undefined}
            aria-expanded={open}
            className={cn('flex min-w-0 flex-1 items-center gap-3 px-3 py-2', collapsed && 'justify-center')}
            title={collapsed ? label(item) : undefined}
          >
            <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
            {!collapsed && <span className="flex-1 truncate font-medium">{label(item)}</span>}
          </Link>
        </div>
        {!collapsed && open && (
          <ul className="mt-1 ml-8 space-y-1 border-l-2 border-muted pl-2">
            {item.children!.map((child) => {
              const childActive = isHrefActive(child.href, location, child.exact);
              return (
                <li key={`${child.name}-${child.href}`}>
                  {child.dividerBefore && <div className="my-1 border-t border-muted" role="presentation" />}
                  <Link
                    to={child.href}
                    onClick={handleChildClick}
                    aria-current={childActive ? 'page' : undefined}
                    className={cn(
                      'block px-3 py-1.5 text-sm rounded-lg transition-colors',
                      childActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                    )}
                  >
                    {label(child)}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  return (
    <NavLink
      to={item.href}
      onClick={() => setActiveDropdown(null)}
      end={item.href === '/'}
      className={({ isActive: navActive }) => cn(
        'flex items-center gap-3 px-3 py-2 rounded-lg transition-colors',
        navActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        collapsed && 'justify-center'
      )}
      title={collapsed ? label(item) : undefined}
    >
      <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
      {!collapsed && <span className="truncate font-medium">{label(item)}</span>}
    </NavLink>
  );
}

function LocaleSelector({ locale, setLocale, t }: { locale: string; setLocale: (l: string) => Promise<void> | void; t: (key: string) => string }) {
  return (
    <Select value={locale} onValueChange={(value) => void setLocale(value)}>
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LOCALES.map((l) => (
          <SelectItem key={l.code} value={l.code}>
            {t(`locale.${l.code}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface UserMenuUser {
  name: string | null;
  email: string;
  avatarUrl: string | null;
}

function UserMenu({ user, onLogout, t }: { user: UserMenuUser | null; onLogout: () => Promise<void> | void; t: (key: string) => string }) {
  if (!user) return null;

  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors">
      {user.avatarUrl ? (
        <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
      ) : (
        <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-medium">
          {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{user.name || t('cms.common.unknown')}</p>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => void onLogout()}
        className="h-8 w-8 text-muted-foreground"
        title={t('cms.header.logout')}
      >
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}
