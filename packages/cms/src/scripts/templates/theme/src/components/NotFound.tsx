import { Home, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';

interface NotFoundProps {
  locale: string;
  isRTL: boolean;
}

export function NotFound({ isRTL }: NotFoundProps) {
  return (
    <div className="flex min-h-[64vh] items-center justify-center px-4 py-20 text-center">
      <div className="max-w-lg">
        <p className="section-kicker">Error 404</p>
        <h1 className="mt-3 text-8xl font-extrabold leading-none text-primary/20 sm:text-9xl">404</h1>
        <h2 className="mt-4 text-2xl font-bold">Page not found</h2>
        <p className="mt-3 text-muted-foreground">
          The page may have been moved or no longer exists.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/"
            className={cn('btn-primary w-full sm:w-auto', isRTL && 'flex-row-reverse')}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
          <Link
            to="/search"
            className={cn('btn-outline w-full sm:w-auto', isRTL && 'flex-row-reverse')}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </Link>
        </div>
      </div>
    </div>
  );
}
