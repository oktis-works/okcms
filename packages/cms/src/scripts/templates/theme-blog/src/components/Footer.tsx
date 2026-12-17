import { cn } from '../lib/utils';

interface FooterProps {
  site: any;
}

export function Footer({ site }: FooterProps) {
  return (
    <footer className="border-t mt-auto bg-muted dark:bg-gray-900 py-12">
      <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="text-center md:text-left">
          <span className="text-xs font-serif font-medium text-muted-foreground">
            {site.title} &copy; {new Date().getFullYear()}.
          </span>
        </div>
        <nav className="flex gap-6">
          <a href="/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
            Home
          </a>
          <a href="/about" className="text-sm text-muted-foreground hover:text-primary transition-colors">
            About
          </a>
        </nav>
      </div>
    </footer>
  );
}
