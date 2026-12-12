import { Menu, Bell, Search, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/useTranslation';
import { LOCALES } from '@/components/providers/LocaleProvider';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useAuth } from '@/hooks/useAuth';

interface HeaderProps {
  onMenuClick: () => void;
  collapsed: boolean;
}

export function Header({ onMenuClick, collapsed }: HeaderProps) {
  const { t, locale, setLocale } = useTranslation();
  const { resolvedTheme, setTheme } = useTheme();
  const { user } = useAuth();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState([
    { id: 1, title: t('notifications.newComment'), time: t('date.minutesAgo', { count: 5 }), unread: true },
    { id: 2, title: t('notifications.postPublished'), time: t('date.hoursAgo', { count: 1 }), unread: false },
    { id: 3, title: t('notifications.backupCompleted'), time: t('date.hoursAgo', { count: 3 }), unread: false },
  ]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <header className="sticky top-0 z-30 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-lg hover:bg-accent transition-colors"
            aria-label={t('sidebar.toggleMenu')}
          >
            <Menu className="h-6 w-6" />
          </button>
          {!collapsed && (
            <div className="hidden sm:flex sm:items-center">
              <h1 className="text-xl font-bold text-primary">OkCMS</h1>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              placeholder={t('header.search')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64 pl-10 pr-4 py-2 text-sm border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
              aria-label={t('header.search')}
            />
          </div>

          <button
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            className="p-2 rounded-lg hover:bg-accent transition-colors"
            aria-label={resolvedTheme === 'dark' ? t('header.lightMode') : t('header.darkMode')}
          >
            {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          <select
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
            className="hidden sm:block px-3 py-1.5 text-sm border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label={t('header.language')}
          >
            {LOCALES.map((l) => (
              <option key={l.code} value={l.code}>
                {t(`locale.${l.code}`)}
              </option>
            ))}
          </select>

          <div className="relative">
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="p-2 rounded-lg hover:bg-accent transition-colors relative"
              aria-label={t('header.notifications')}
              aria-expanded={notificationsOpen}
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-xs font-medium flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 rounded-lg border bg-popover p-4 shadow-lg animate-slide-in-from-top">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-medium">{t('header.notifications')}</h3>
                  <button
                    className="text-xs text-primary hover:underline"
                    onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))}
                  >
                    {t('header.markAllRead')}
                  </button>
                </div>
                <div className="space-y-2">
                  {notifications.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('header.noNotifications')}</p>
                  ) : (
                    notifications.map((notification) => (
                      <NotificationItem key={notification.id} title={notification.title} time={notification.time} unread={notification.unread} />
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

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
  const [open, setOpen] = useState(false);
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
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 p-1 rounded-full hover:bg-accent transition-colors"
        aria-expanded={open}
        aria-haspopup="true"
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
        ) : (
          <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-medium">
            {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
          </div>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-48 rounded-md border bg-popover p-1 shadow-lg animate-slide-in-from-top z-50">
          <div className="px-3 py-2 border-b">
            <p className="text-sm font-medium">{user.name || t('common.unknown')}</p>
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
          </div>
          <a href="/admin/profile" className="block px-3 py-2 text-sm hover:bg-accent rounded">{t('header.profile')}</a>
          <a href="/admin/settings" className="block px-3 py-2 text-sm hover:bg-accent rounded">{t('header.settings')}</a>
          <hr className="my-1" />
          <button
            onClick={handleLogout}
            className="w-full text-left px-3 py-2 text-sm text-destructive hover:bg-accent rounded"
          >
            {t('header.logout')}
          </button>
        </div>
      )}
    </div>
  );
}
