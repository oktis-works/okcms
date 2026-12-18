interface NotFoundProps {
  locale?: string;
  isRTL?: boolean;
}

export function NotFound({ isRTL }: NotFoundProps) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 text-center">
      <div className="max-w-md">
        <div className="mb-8">
          <h1 className="text-9xl font-serif font-bold text-primary/10">404</h1>
        </div>
        <h2 className="text-2xl font-serif font-semibold mb-4">Page not found</h2>
        <p className="text-muted-foreground mb-8">
          Sorry, we could not find the page you are looking for.
        </p>
        <a
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3 text-lg font-serif font-medium text-primary-foreground hover:bg-primary/90"
        >
          <span>← Back to home</span>
        </a>
      </div>
    </main>
  );
}
