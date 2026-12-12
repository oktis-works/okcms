import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ChevronDown, LayoutDashboard, FileText, Image as ImageIcon, Users, MessageSquare, Tags, List, Settings, Database, Palette, Package, Webhook, Key, History, CalendarClock, Users2 } from 'lucide-react';
import { renderSidebarSlots } from '@/lib/component-registry.tsx';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Conteúdo', href: '/content', icon: FileText, children: [
    { name: 'Todos', href: '/content' },
    { name: 'Tipos de Conteúdo', href: '/content-types' },
    { name: 'Traduções', href: '/translations' },
    { name: 'Revisões', href: '/revisions' },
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
  { name: 'Agendamentos', href: '/scheduling', icon: CalendarClock, children: [
    { name: 'Lista', href: '/scheduling/list' },
    { name: 'Novo Agendamento', href: '/content/create' },
  ]},
  { name: 'Configurações', href: '/settings', icon: Settings, children: [
    { name: 'Geral', href: '/settings?tab=general' },
    { name: 'Mídia', href: '/settings?tab=media' },
    { name: 'SEO', href: '/settings?tab=seo' },
    { name: 'Histórico de Alterações', href: '/settings/history' },
    { name: 'Templates de E-mail', href: '/settings/email-templates' },
  ]},
  { name: 'Temas', href: '/themes', icon: Palette, children: [
    { name: 'Lista', href: '/themes' },
    { name: 'Histórico de Configuração', href: '/themes/history' },
  ]},
  { name: 'Plugins', href: '/plugins', icon: Package },
  { name: 'Webhooks', href: '/webhooks', icon: Webhook },
  { name: 'API Keys', href: '/api-keys', icon: Key },
  { name: 'Logs de Auditoria', href: '/audit-logs', icon: History },
  { name: 'Colaboração', href: '/collaboration', icon: Users2 },
];

type NavigationItem = (typeof navigation)[number];
type Location = ReturnType<typeof useLocation>;

export function Sidebar({ collapsed = false }: { collapsed?: boolean }) {
  const location = useLocation();
  const pluginSidebarItems = renderSidebarSlots();

  return (
    <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label="Main navigation">
      {navigation.map((item) => (
        <NavItem key={item.name} item={item} location={location} collapsed={collapsed} />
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
