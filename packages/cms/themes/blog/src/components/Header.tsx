import { Link } from 'react-router-dom';
import { useTranslations } from '../lib/LocaleProvider';

interface HeaderProps {
  menus: any[];
  user: any | null;
}

export function Header({ menus, user }: HeaderProps) {
  const t = useTranslations();
  return (
    <header className="editorial-header">
      <div className="editorial-shell">
        <div className="hidden items-center justify-between border-b border-border py-2 text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground sm:flex">
          <span>Independent journal</span>
          <span>Stories, ideas and long-form writing</span>
        </div>
        <div className="flex items-center justify-between gap-6 py-4">
          <Link
            to="/"
            aria-label={t('common.home')}
            className="font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
          >
            Editorial<span className="text-primary">.</span>
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {menus?.map((menu: any) => (
              <Link
                key={menu.slug}
                to={`/${menu.slug}`}
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-primary"
              >
                {menu.label || menu.name}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-4">
            {user ? (
              <span className="hidden text-xs text-muted-foreground sm:inline">{user.email}</span>
            ) : (
              <Link
                to="/login"
                className="rounded-sm border border-foreground px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground transition-colors hover:bg-foreground hover:text-background"
              >
                {t('common.login')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
