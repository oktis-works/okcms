import { Menu, X, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const primaryMenu = menus.find(m => m.location === 'primary') || menus[0];

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8" aria-label="Main navigation">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center space-x-2" aria-label="Home">
            <span className="text-xl font-bold">OkCMS</span>
          </Link>

          <div className="hidden md:flex md:gap-6">
            {primaryMenu?.items.map(item => (
              <NavItem key={item.id} item={item} />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user && (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 rounded-full p-1 hover:bg-accent transition-colors"
                aria-expanded={userMenuOpen}
                aria-haspopup="true"
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-medium">
                    {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                  </div>
                )}
                <ChevronDown className="h-4 w-4" />
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-md border bg-popover p-1 shadow-lg animate-slide-in-from-top">
                  <div className="px-3 py-2 border-b">
                    <p className="text-sm font-medium">{user.name || 'User'}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <a href="/admin" className="block px-3 py-2 text-sm hover:bg-accent rounded">
                    Painel Admin
                  </a>
                  <a href="/admin/profile" className="block px-3 py-2 text-sm hover:bg-accent rounded">
                    Profile
                  </a>
                  <hr className="my-1" />
                  <a 
                    href="/api/v1/auth/logout" 
                    className="block px-3 py-2 text-sm text-destructive hover:bg-accent rounded"
                  >
                    Sign out
                  </a>
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden inline-flex items-center justify-center rounded-md p-2 text-foreground hover:bg-accent"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div id="mobile-menu" className="md:hidden border-t bg-background animate-slide-in-from-top">
          <div className="px-4 py-4 space-y-4">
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
      <div className="relative group">
        <a 
          href={href} 
          className="flex items-center gap-1 text-sm font-medium text-foreground/80 hover:text-foreground transition-colors"
        >
          {item.label}
          <ChevronDown className="h-4 w-4" />
        </a>
        <div className="absolute left-0 top-full mt-2 w-48 rounded-md border bg-popover p-2 shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
          {item.children.map(child => (
            <a
              key={child.id}
              href={child.url || (child.content ? `/${child.content.slug}` : '#')}
              className="block px-3 py-2 text-sm hover:bg-accent rounded"
            >
              {child.label}
            </a>
          ))}
        </div>
      </div>
    );
  }

  return (
    <Link
      to={href}
      className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors"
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
          className="flex items-center justify-between w-full px-3 py-2 text-sm font-medium text-foreground/80 hover:text-foreground"
        >
          {item.label}
          <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
        </button>
        {expanded && (
          <div className="pl-4 mt-2 space-y-1 border-l-2 border-muted">
            {item.children.map(child => (
              <a
                key={child.id}
                href={child.url || (child.content ? `/${child.content.slug}` : '#')}
                className="block px-3 py-2 text-sm hover:text-foreground"
              >
                {child.label}
              </a>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      to={href}
      className="block px-3 py-2 text-sm font-medium text-foreground/80 hover:text-foreground"
    >
      {item.label}
    </Link>
  );
}