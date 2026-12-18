import { Link } from 'react-router-dom';

interface FooterProps {
  site: any;
}

export function Footer({ site }: FooterProps) {
  return (
    <footer className="mt-auto bg-foreground py-12 text-background">
      <div className="editorial-shell flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-serif text-2xl font-bold">
            {site.title}<span className="text-primary">.</span>
          </span>
          <p className="mt-2 max-w-sm text-sm text-background/60">
            Independent stories, essays and long-form writing.
          </p>
        </div>
        <nav className="flex flex-wrap gap-6">
          <Link to="/" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-background/70 transition-colors hover:text-background">
            Home
          </Link>
          <Link to="/about" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-background/70 transition-colors hover:text-background">
            About
          </Link>
          <Link to="/blog" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-background/70 transition-colors hover:text-background">
            Articles
          </Link>
        </nav>
        <p className="text-[11px] uppercase tracking-[0.16em] text-background/50">
          &copy; {new Date().getFullYear()} {site.title}
        </p>
      </div>
    </footer>
  );
}
