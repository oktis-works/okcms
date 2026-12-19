import { Menu, X, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useTranslations } from '../lib/LocaleProvider';

interface HeaderProps {
  menus: Array<{
    id: string;
    name: string;
    slug: string;
    location: string | null;
    items: Array<{
      id: string;
      label: string;
      url: string | null;
      itemType: string;
      children: any[];
      content: { id: string; title: string; slug: string } | null;
    }>;
  }>;
  user: {
    id: string;
    email: string;
    name: string | null;
    avatarUrl: string | null;
    roles: string[];
  } | null;
}

export function Header({ menus, user }: HeaderProps) {
  const t = useTranslations();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const primaryMenu = menus.find(m => m.location === 'primary') || menus[0];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/85 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8" aria-label="Main navigation">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5" aria-label="Home">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              O
            </span>
            <span className="text-lg font-bold tracking-tight">OkCMS</span>
          </Link>

          <div className="hidden md:flex md:gap-7">
            {primaryMenu?.items.map(item => (
              <NavItem key={item.id} item={item} />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/search" className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline">
            {t('theme.search')}
          </Link>
          {user && (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 rounded-full p-1 transition-colors hover:bg-muted"
                aria-expanded={userMenuOpen}
                aria-haspopup="true"
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
                    {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                  </div>
                )}
                <ChevronDown className="h-4 w-4" />
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-border bg-popover p-1 shadow-lg animate-slide-in-from-top">
                  <div className="border-b px-3 py-2">
                    <p className="text-sm font-medium">{user.name || 'User'}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <a href="/admin" className="block rounded-lg px-3 py-2 text-sm hover:bg-muted">
                    Admin panel
                  </a>
                  <a href="/admin/profile" className="block rounded-lg px-3 py-2 text-sm hover:bg-muted">
                    {t('header.profile')}
                  </a>
                  <hr className="my-1" />
                  <a
                    href="/api/v1/auth/logout"
                    className="block rounded-lg px-3 py-2 text-sm text-destructive hover:bg-muted"
                  >
                    {t('header.logout')}
                  </a>
                </div>
              )}
            </div>
          )}

          {!user && (
            <Link to="/admin" className="btn-primary hidden px-4 py-2 sm:inline-flex">
              Open admin
            </Link>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex items-center justify-center rounded-xl p-2 text-foreground hover:bg-muted md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div id="mobile-menu" className="border-t border-border bg-background md:hidden animate-slide-in-from-top">
          <div className="space-y-2 px-4 py-4">
            {primaryMenu?.items.map(item => (
              <MobileNavItem key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

function NavItem({ item }: { item: HeaderProps['menus'][0]['items'][0] }) {
  const href = item.url || (item.content ? `/${item.content.slug}` : '#');

  if (item.children.length > 0) {
    return (
      <div className="group relative">
        <Link
          to={href}
          className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {item.label}
          <ChevronDown className="h-4 w-4" />
        </Link>
        <div className="invisible absolute left-0 top-full mt-2 w-48 rounded-xl border border-border bg-popover p-2 opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100">
          {item.children.map(child => (
            <Link
              key={child.id}
              to={child.url || (child.content ? `/${child.content.slug}` : '#')}
              className="block rounded-lg px-3 py-2 text-sm hover:bg-muted"
            >
              {child.label}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <Link
      to={href}
      className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      {item.label}
    </Link>
  );
}

function MobileNavItem({ item }: { item: HeaderProps['menus'][0]['items'][0] }) {
  const href = item.url || (item.content ? `/${item.content.slug}` : '#');
  const [expanded, setExpanded] = useState(false);

  if (item.children.length > 0) {
    return (
      <div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          {item.label}
          <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
        </button>
        {expanded && (
          <div className="mt-1 space-y-1 border-l-2 border-border pl-4">
            {item.children.map(child => (
              <Link
                key={child.id}
                to={child.url || (child.content ? `/${child.content.slug}` : '#')}
                className="block rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
              >
                {child.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      to={href}
      className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
    >
      {item.label}
    </Link>
  );
}
