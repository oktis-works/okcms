import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { useState, useEffect } from 'react';
import { ChevronDown, LogOut, LayoutDashboard, FileText, Image as ImageIcon, Users, MessageSquare, Tags, List, Database, Settings as SettingsIcon, Palette, Package, Webhook, Key, History, CalendarClock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { LOCALES } from '@/components/providers/LocaleProvider';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Conteúdo', href: '/content', icon: FileText, children: [
    { name: 'Todos', href: '/content' },
    { name: 'Tipos de Conteúdo', href: '/content-types' },
    { name: 'Adicionar Novo', href: '/content/create' },
    { name: 'Categorias', href: '/taxonomies?type=category' },
    { name: 'Tags', href: '/taxonomies?type=tag' },
  ]},
  { name: 'Mídia', href: '/media', icon: ImageIcon },
  { name: 'Comentários', href: '/comments', icon: MessageSquare },
  { name: 'Usuários', href: '/users', icon: Users, children: [
    { name: 'Todos', href: '/users' },
    { name: 'Papéis', href: '/roles' },
  ]},
  { name: 'Taxonomias', href: '/taxonomies', icon: Tags },
  { name: 'Menus', href: '/menus', icon: List },
  { name: 'Grupos de Campos', href: '/field-groups', icon: Database },
  { name: 'Agendamentos', href: '/scheduling', icon: CalendarClock },
  { name: 'Configurações', href: '/settings', icon: SettingsIcon, children: [
    { name: 'Geral', href: '/settings?tab=general' },
    { name: 'Leitura', href: '/settings?tab=reading' },
    { name: 'Escrita', href: '/settings?tab=writing' },
    { name: 'Mídia', href: '/settings?tab=media' },
    { name: 'i18n', href: '/settings?tab=i18n' },
    { name: 'SEO', href: '/settings?tab=seo' },
  ]},
  { name: 'Temas', href: '/themes', icon: Palette },
  { name: 'Plugins', href: '/plugins', icon: Package },
  { name: 'Webhooks', href: '/webhooks', icon: Webhook },
  { name: 'API Keys', href: '/api-keys', icon: Key },
  { name: 'Logs de Auditoria', href: '/audit-logs', icon: History },
];

type Location = ReturnType<typeof useLocation>;

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  const { locale, setLocale } = useTranslation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background flex">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 bg-card border-r transition-all duration-200',
          collapsed ? 'w-16' : 'w-64',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
        aria-label="Sidebar"
      >
        <div className="flex h-full flex-col">
          <div className={cn('flex h-16 items-center justify-between px-4 border-b', collapsed && 'justify-center')}>
            {!collapsed && (
              <NavLink to="/" className="flex items-center gap-2 text-xl font-bold text-primary">
                OkCMS
              </NavLink>
            )}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className={cn('p-2 rounded-lg hover:bg-accent transition-colors', collapsed && 'mx-auto')}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <ChevronDown className={cn('h-5 w-5', collapsed && 'rotate-180')} />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label="Main navigation">
            {navigation.map((item) => (
              <NavItem key={item.name} item={item} location={location} collapsed={collapsed} />
            ))}
          </nav>

          <div className="p-4 border-t">
            {!collapsed && (
              <div className="space-y-3">
                <LocaleSelector locale={locale} setLocale={setLocale} />
                <UserMenu user={user} onLogout={logout} />
              </div>
            )}
            {collapsed && (
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={() => setLocale(locale === 'pt-BR' ? 'en' : 'pt-BR')}
                  className="p-2 rounded-lg hover:bg-accent transition-colors text-xs"
                  title="Switch language"
                >
                  {locale === 'pt-BR' ? 'EN' : 'PT'}
                </button>
                <button
                  onClick={logout}
                  className="p-2 rounded-lg hover:bg-accent transition-colors"
                  title="Logout"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className={cn('flex-1 flex flex-col min-w-0 lg:ml-64', collapsed && 'lg:ml-16')}>
        <Header onMenuClick={() => setSidebarOpen(true)} collapsed={collapsed} />
        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

type NavigationItem = (typeof navigation)[number];

function NavItem({ item, location, collapsed }: { item: NavigationItem; location: Location; collapsed: boolean }) {
  const isActive = location.pathname === item.href || (item.children ? location.pathname.startsWith(item.href) && item.href !== '/' : false);
  const hasChildren = item.children && item.children.length > 0;

  if (hasChildren) {
    return (
      <details className={cn('group', isActive && 'open')}>
        <summary className={cn(
          'flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors',
          isActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
        )}>
          <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
          {!collapsed && <span className="flex-1 truncate font-medium">{item.name}</span>}
          {!collapsed && <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />}
        </summary>
        {!collapsed && (
          <ul className="mt-1 ml-8 space-y-1 border-l-2 border-muted pl-2">
            {item.children!.map((child) => (
              <li key={child.name}>
                <NavLink
                  to={child.href}
                  className={({ isActive }) => cn(
                    'block px-3 py-1.5 text-sm rounded-lg transition-colors',
                    isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  {child.name}
                </NavLink>
              </li>
            ))}
          </ul>
        )}
      </details>
    );
  }

  return (
    <NavLink
      to={item.href}
      end={item.href === '/'}
      className={({ isActive }) => cn(
        'flex items-center gap-3 px-3 py-2 rounded-lg transition-colors',
        isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        collapsed && 'justify-center'
      )}
      title={collapsed ? item.name : undefined}
    >
      <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
      {!collapsed && <span className="truncate font-medium">{item.name}</span>}
    </NavLink>
  );
}

function LocaleSelector({ locale, setLocale }: { locale: string; setLocale: (l: string) => Promise<void> | void }) {
  return (
    <select
      value={locale}
      onChange={(e) => void setLocale(e.target.value)}
      className="w-full px-3 py-2 text-sm border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {LOCALES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.nativeName}
        </option>
      ))}
    </select>
  );
}

interface UserMenuUser {
  name: string | null;
  email: string;
  avatarUrl: string | null;
}

function UserMenu({ user, onLogout }: { user: UserMenuUser | null; onLogout: () => Promise<void> | void }) {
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
        <p className="text-sm font-medium truncate">{user.name || 'Usuário'}</p>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      </div>
      <button
        onClick={() => void onLogout()}
        className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground"
        title="Sair"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}
