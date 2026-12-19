import { Link } from 'react-router-dom';
import { useTranslations } from '../lib/LocaleProvider';

interface HeaderProps {
  menus: any[];
  user: any | null;
}

export function Header({ menus, user }: HeaderProps) {
  const t = useTranslations();
  return (
    <>
      <div className="store-bar">
        Free shipping on orders over $80 · 30-day easy returns
      </div>
      <header className="store-header">
        <div className="store-shell flex items-center justify-between gap-4 py-4">
          <Link to="/" aria-label={t('common.home')} className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-foreground">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" />
              </svg>
            </span>
            Store
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {menus?.map((menu: any) => (
              <Link
                key={menu.slug}
                to={`/${menu.slug}`}
                className="text-sm font-semibold text-muted-foreground transition-colors hover:text-primary"
              >
                {menu.label || menu.name}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <button
              className="relative rounded-xl border border-border p-2 text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              aria-label={t('common.cart')}
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground">
                0
              </span>
            </button>
            {user ? (
              <span className="hidden text-sm text-muted-foreground sm:inline">{user.email}</span>
            ) : (
              <Link to="/login" className="btn-primary px-4 py-2">
                {t('common.login')}
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
