import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';

interface HeaderProps {
  menus: any[];
  user: any | null;
}

export function Header({ menus, user }: HeaderProps) {
  return (
    <header className="border-b bg-white dark:bg-gray-900 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <Link
          to="/"
          className="text-xl font-bold text-primary dark:text-primary-foreground tracking-tight"
        >
          Store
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
          {/* Cart button - UI only (visual per plan restriction) */}
          <button className="relative p-2 text-muted-foreground hover:text-primary transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>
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
