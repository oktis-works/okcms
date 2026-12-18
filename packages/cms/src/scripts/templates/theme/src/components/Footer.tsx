import { GitBranch, AppWindowX, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

interface FooterProps {
  site: {
    title: string;
    tagline: string;
    url: string;
  };
}

export function Footer({ site }: FooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                O
              </span>
              <span className="text-lg font-bold text-white">{site.title}</span>
            </Link>
            <p className="text-sm leading-6 text-slate-400">{site.tagline}</p>
            <div className="flex gap-3">
              <a href="https://github.com/oktis-works/cms" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-800 p-2 text-slate-400 transition-colors hover:border-slate-600 hover:text-white" aria-label="GitHub">
                <GitBranch className="h-4 w-4" />
              </a>
              <a href="https://x.com/okcms" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-800 p-2 text-slate-400 transition-colors hover:border-slate-600 hover:text-white" aria-label="X">
                <AppWindowX className="h-4 w-4" />
              </a>
              <a href="https://discord.gg/okcms" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-800 p-2 text-slate-400 transition-colors hover:border-slate-600 hover:text-white" aria-label="MessageCircle">
                <MessageCircle className="h-4 w-4" />
              </a>
            </div>
          </div>

          <nav aria-label="Product">
            <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Product</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link to="/features" className="transition-colors hover:text-white">Features</Link></li>
              <li><Link to="/pricing" className="transition-colors hover:text-white">Pricing</Link></li>
              <li><Link to="/docs" className="transition-colors hover:text-white">Documentation</Link></li>
              <li><Link to="/changelog" className="transition-colors hover:text-white">Changelog</Link></li>
            </ul>
          </nav>

          <nav aria-label="Company">
            <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Company</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link to="/about" className="transition-colors hover:text-white">About</Link></li>
              <li><Link to="/blog" className="transition-colors hover:text-white">Blog</Link></li>
              <li><Link to="/careers" className="transition-colors hover:text-white">Careers</Link></li>
              <li><Link to="/contact" className="transition-colors hover:text-white">Contact</Link></li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Legal</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link to="/privacy" className="transition-colors hover:text-white">Privacy</Link></li>
              <li><Link to="/terms" className="transition-colors hover:text-white">Terms</Link></li>
              <li><Link to="/cookies" className="transition-colors hover:text-white">Cookies</Link></li>
              <li><Link to="/license" className="transition-colors hover:text-white">License</Link></li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-slate-800 pt-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {currentYear} {site.title}. All rights reserved.</p>
          <p>Built with OkCMS</p>
        </div>
      </div>
    </footer>
  );
}
