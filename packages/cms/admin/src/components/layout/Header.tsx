import { Menu, Bell, Search, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn, formatRelativeTime } from '@/lib/utils';
import { useTranslation } from '@/hooks/useTranslation';
import { LOCALES } from '@/components/providers/LocaleProvider';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useAuth } from '@/hooks/useAuth';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ActivityItem {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
  user: { name: string | null; email: string } | null;
}

const ACTIVITY_VERBS: Record<string, string> = {
  created: 'criou',
  updated: 'atualizou',
  deleted: 'excluiu',
  published: 'publicou',
  unpublished: 'despublicou',
  approved: 'aprovou',
  login: 'entrou',
  logout: 'saiu',
};

function describeActivity(item: ActivityItem): string {
  const verb = item.action.split('.').pop() ?? item.action;
  const actor = item.user?.name || item.user?.email || 'Sistema';
  return `${actor} ${ACTIVITY_VERBS[verb] ?? verb} ${item.entityType}`;
}

interface HeaderProps {
  onMenuClick: () => void;
  collapsed: boolean;
}

export function Header({ onMenuClick, collapsed }: HeaderProps) {
  const { t, locale, setLocale } = useTranslation();
  const { resolvedTheme, setTheme } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsReadAt, setNotificationsReadAt] = useState(
    () => localStorage.getItem('okcms.notificationsReadAt') ?? ''
  );

  const { data: notifications = [] } = useQuery({
    queryKey: ['header-activity'],
    queryFn: async () => {
      const response = await api.get('/api/v1/dashboard/activity');
      return (response.data.data as ActivityItem[]).slice(0, 5);
    },
    refetchInterval: 60000,
  });

  const readTimestamp = notificationsReadAt ? new Date(notificationsReadAt).getTime() : 0;
  const unreadCount = notifications.filter(
    (item) => new Date(item.createdAt).getTime() > readTimestamp
  ).length;

  const markAllRead = () => {
    const now = new Date().toISOString();
    localStorage.setItem('okcms.notificationsReadAt', now);
    setNotificationsReadAt(now);
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={onMenuClick}
            className="lg:hidden"
            aria-label={t('sidebar.toggleMenu')}
          >
            <Menu className="h-6 w-6" />
          </Button>
          {!collapsed && (
            <div className="hidden sm:flex sm:items-center">
              <h1 className="text-xl font-bold text-primary">OkCMS</h1>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <form
            role="search"
            className="relative hidden md:block"
            onSubmit={(event) => {
              event.preventDefault();
              const term = searchQuery.trim();
              navigate(term ? `/content?search=${encodeURIComponent(term)}` : '/content');
            }}
          >
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              placeholder={t('header.search')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64 pl-10"
              aria-label={t('header.search')}
            />
          </form>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label={resolvedTheme === 'dark' ? t('header.lightMode') : t('header.darkMode')}
          >
            {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>

          <Select value={locale} onValueChange={(value) => void setLocale(value)}>
            <SelectTrigger className="hidden sm:flex w-[150px] h-9" aria-label={t('header.language')}>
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

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                aria-label={t('header.notifications')}
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-xs font-medium flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-medium">{t('header.notifications')}</h3>
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={markAllRead}
                >
                  {t('header.markAllRead')}
                </Button>
              </div>
              <div className="space-y-2">
                {notifications.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('header.noNotifications')}</p>
                ) : (
                  notifications.map((notification) => (
                    <NotificationItem
                      key={notification.id}
                      title={describeActivity(notification)}
                      time={formatRelativeTime(notification.createdAt)}
                      unread={new Date(notification.createdAt).getTime() > readTimestamp}
                    />
                  ))
                )}
              </div>
            </PopoverContent>
          </Popover>

          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}

function NotificationItem({ title, time, unread }: { title: string; time: string; unread?: boolean }) {
  return (
    <div className={cn('p-2 rounded-lg transition-colors', unread && 'bg-accent')}>
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{time}</p>
    </div>
  );
}

interface HeaderUserMenuUser {
  name: string | null;
  email: string;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
  locale: string;
  timezone: string;
}

function UserMenu({ user }: { user: HeaderUserMenuUser | null }) {
  const { logout } = useAuth();
  const { t } = useTranslation();

  if (!user) return null;

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      window.location.href = '/admin/login';
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-8 w-8 rounded-full p-0">
          <Avatar className="h-8 w-8">
            <AvatarImage src={user.avatarUrl ?? undefined} alt={user.name ?? ''} />
            <AvatarFallback>
              {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <p className="text-sm font-medium">{user.name || t('common.unknown')}</p>
          <p className="text-xs text-muted-foreground truncate font-normal">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { window.location.href = '/admin/profile'; }}>
          {t('header.profile')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => { window.location.href = '/admin/settings'; }}>
          {t('header.settings')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void handleLogout()} className="text-destructive">
          {t('header.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
