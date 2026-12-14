import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { useState, useEffect } from 'react';
import { ChevronDown, LogOut, LayoutDashboard, FileText, Image as ImageIcon, Users, MessageSquare, Tags, List, Database, Settings as SettingsIcon, Palette, Package, Webhook, Key, History, CalendarClock, Users2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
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

const navigation = [
  { name: 'nav.dashboard', href: '/', icon: LayoutDashboard },
  { name: 'nav.content', href: '/content', icon: FileText, children: [
    { name: 'nav.content.list', href: '/content' },
    { name: 'nav.content.types', href: '/content-types' },
    { name: 'nav.content.create', href: '/content/create' },
    { name: 'nav.content.categories', href: '/taxonomies?type=category' },
    { name: 'nav.content.tags', href: '/taxonomies?type=tag' },
  ]},
  { name: 'nav.media', href: '/media', icon: ImageIcon },
  { name: 'nav.comments', href: '/comments', icon: MessageSquare },
  { name: 'nav.users', href: '/users', icon: Users, children: [
    { name: 'nav.users.list', href: '/users' },
    { name: 'nav.users.roles', href: '/roles' },
  ]},
  { name: 'nav.taxonomies', href: '/taxonomies', icon: Tags },
  { name: 'nav.menus', href: '/menus', icon: List },
  { name: 'nav.fieldGroups', href: '/field-groups', icon: Database },
  { name: 'nav.scheduling', href: '/scheduling', icon: CalendarClock, children: [
    { name: 'nav.scheduling.list', href: '/scheduling/list' },
    { name: 'nav.content.create', href: '/content/create' },
  ]},
  { name: 'nav.settings', href: '/settings', icon: SettingsIcon, children: [
    { name: 'settings.general', href: '/settings?tab=general' },
    { name: 'settings.media', href: '/settings?tab=media' },
    { name: 'settings.seo', href: '/settings?tab=seo' },
    { name: 'settings.history', href: '/settings/history' },
    { name: 'settings.emailTemplates', href: '/settings/email-templates' },
  ]},
  { name: 'nav.themes', href: '/themes', icon: Palette, children: [
    { name: 'nav.themes.list', href: '/themes' },
    { name: 'nav.themes.configHistory', href: '/themes/history' },
  ]},
  { name: 'nav.plugins', href: '/plugins', icon: Package },
  { name: 'nav.webhooks', href: '/webhooks', icon: Webhook },
  { name: 'nav.apiKeys', href: '/api-keys', icon: Key },
  { name: 'nav.auditLogs', href: '/audit-logs', icon: History },
  { name: 'nav.collaboration', href: '/collaboration', icon: Users2 },
];

type Location = ReturnType<typeof useLocation>;

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  const { t, locale, setLocale } = useTranslation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background flex">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden bg-card border-r transition-all duration-200 lg:block',
          collapsed ? 'w-16' : 'w-64'
        )}
        aria-label={t('sidebar.mainNavigation')}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed(!collapsed)}
          location={location}
          t={t}
          locale={locale}
          setLocale={setLocale}
          user={user}
          logout={logout}
        />
      </aside>

      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>{t('sidebar.mainNavigation')}</SheetTitle>
            <SheetDescription>{t('sidebar.mainNavigation')}</SheetDescription>
          </SheetHeader>
          <SidebarContent
            collapsed={false}
            location={location}
            t={t}
            locale={locale}
            setLocale={setLocale}
            user={user}
            logout={logout}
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
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  location: Location;
  t: (key: string) => string;
  locale: string;
  setLocale: (l: string) => Promise<void> | void;
  user: UserMenuUser | null;
  logout: () => Promise<void> | void;
}

function SidebarContent({ collapsed, onToggleCollapsed, location, t, locale, setLocale, user, logout }: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 items-center justify-between px-4 border-b', collapsed && 'justify-center')}>
        {!collapsed && (
          <NavLink to="/" className="flex items-center gap-2 text-xl font-bold text-primary">
            OkCMS
          </NavLink>
        )}
        {onToggleCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapsed}
            className={cn(collapsed && 'mx-auto')}
            aria-label={collapsed ? t('sidebar.expand') : t('sidebar.collapse')}
          >
            <ChevronDown className={cn('h-5 w-5', collapsed && 'rotate-180')} />
          </Button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label={t('sidebar.mainNavigation')}>
        {navigation.map((item) => (
          <NavItem key={item.name} item={item} location={location} collapsed={collapsed} t={t} />
        ))}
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
              title={t('header.language')}
            >
              {locale === 'pt-BR' ? 'EN' : 'PT'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              title={t('header.logout')}
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

type NavigationItem = (typeof navigation)[number];

function NavItem({ item, location, collapsed, t }: { item: NavigationItem; location: Location; collapsed: boolean; t: (key: string) => string }) {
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
          {!collapsed && <span className="flex-1 truncate font-medium">{t(item.name)}</span>}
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
                  {t(child.name)}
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
      title={collapsed ? t(item.name) : undefined}
    >
      <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
      {!collapsed && <span className="truncate font-medium">{t(item.name)}</span>}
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
        <p className="text-sm font-medium truncate">{user.name || t('common.unknown')}</p>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => void onLogout()}
        className="h-8 w-8 text-muted-foreground"
        title={t('header.logout')}
      >
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}
