import { Link } from 'react-router-dom';

interface FooterProps {
  site: any;
}

export function Footer({ site }: FooterProps) {
  return (
    <footer className="mt-auto bg-foreground py-12 text-background">
      <div className="store-shell grid gap-10 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <span className="text-2xl font-extrabold tracking-tight">
            {site.title}<span className="text-accent">.</span>
          </span>
          <p className="mt-3 max-w-sm text-sm leading-6 text-background/60">
            Curated products, fast delivery and a checkout you can trust.
          </p>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-background/50">Shop</p>
          <div className="mt-4 flex flex-col gap-2 text-sm text-background/80">
            <Link to="/" className="hover:text-accent">Home</Link>
            <Link to="/shop" className="hover:text-accent">All products</Link>
            <Link to="/contact" className="hover:text-accent">Contact</Link>
          </div>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-background/50">Help</p>
          <div className="mt-4 flex flex-col gap-2 text-sm text-background/80">
            <span>Free shipping over $80</span>
            <span>30-day returns</span>
            <span>Secure checkout</span>
          </div>
        </div>
      </div>
      <div className="store-shell mt-10 border-t border-background/10 pt-6 text-[11px] uppercase tracking-[0.16em] text-background/50">
        &copy; {new Date().getFullYear()} {site.title}. All rights reserved.
      </div>
    </footer>
  );
}
