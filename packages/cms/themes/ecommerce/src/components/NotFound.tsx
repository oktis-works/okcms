import { Link } from 'react-router-dom';

interface NotFoundProps {
  locale?: string;
  isRTL?: boolean;
}

export function NotFound({ isRTL }: NotFoundProps) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-20 text-center">
      <p className="store-kicker text-primary">Error 404</p>
      <h1 className="mt-4 text-8xl font-extrabold leading-none text-primary/20 sm:text-9xl">404</h1>
      <h2 className="mt-4 text-3xl font-extrabold tracking-tight">Page not found</h2>
      <p className="mt-4 max-w-md text-muted-foreground">
        Sorry, we could not find the page you are looking for.
      </p>
      <Link to="/" className="btn-accent mt-8">
        ← Back to home
      </Link>
    </main>
  );
}
