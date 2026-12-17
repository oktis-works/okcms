import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';

interface HeaderProps {
  menus: any[];
  user: any | null;
}

export function Header({ menus, user }: HeaderProps) {
  return (
    <header className="border-b bg-white/90 dark:bg-gray-900/90 backdrop-blur sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <Link
          to="/"
          className="text-xl font-bold text-primary dark:text-primary-foreground tracking-tight"
        >
          OkCMS
        </Link>
        <nav className="hidden md:flex gap-6">
          {menus?.map((menu: any) => (
            <Link
              key={menu.slug}
              to={`/${menu.slug}`}
              className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
            >
              {menu.label || menu.name}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          {user ? (
            <span className="text-sm text-muted-foreground">{user.email}</span>
          ) : (
            <Link to="/login" className="text-sm font-medium text-primary hover:underline">
              Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
