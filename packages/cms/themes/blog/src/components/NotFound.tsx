import { Link } from 'react-router-dom';

interface NotFoundProps {
  locale?: string;
  isRTL?: boolean;
}

export function NotFound({ isRTL }: NotFoundProps) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-20 text-center">
      <p className="editorial-kicker">Error 404</p>
      <h1 className="mt-4 font-serif text-8xl font-bold leading-none text-primary/20 sm:text-9xl">
        404
      </h1>
      <h2 className="mt-4 font-serif text-3xl font-bold">Page not found</h2>
      <p className="mt-4 max-w-md text-muted-foreground">
        Sorry, we could not find the page you are looking for.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-2 rounded-sm bg-foreground px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-background transition-colors hover:bg-primary"
      >
        ← Back to home
      </Link>
    </main>
  );
}
