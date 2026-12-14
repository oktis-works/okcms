import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ChevronDown, LayoutDashboard, FileText, Image as ImageIcon, Users, MessageSquare, Tags, List, Settings, Database, Palette, Package, Webhook, Key, History, CalendarClock, Users2, FileStack } from 'lucide-react';
import { renderSidebarSlots } from '@/lib/component-registry.tsx';

import { useTranslation } from '@/hooks/useTranslation';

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
  { name: 'nav.settings', href: '/settings', icon: Settings, children: [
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

type NavigationItem = (typeof navigation)[number];
type Location = ReturnType<typeof useLocation>;

export function Sidebar({ collapsed = false }: { collapsed?: boolean }) {
  const location = useLocation();
  const { t } = useTranslation();
  const pluginSidebarItems = renderSidebarSlots();

  return (
    <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label={t('sidebar.mainNavigation') || 'Main navigation'}>
      {navigation.map((item) => (
        <NavItem key={item.name} item={item} location={location} collapsed={collapsed} t={t} />
      ))}

      {/* Plugin Sidebar Items */}
      {!collapsed && pluginSidebarItems.length > 0 && (
        <>
          <hr className="my-2 border-muted" />
          <div className="space-y-1">
            {pluginSidebarItems.map((slot, index) => (
              <div key={`plugin-sidebar-${index}`} className="animate-fade-in">
                {slot}
              </div>
            ))}
          </div>
        </>
      )}
    </nav>
  );
}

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
