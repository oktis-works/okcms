interface FooterProps {
  site: any;
}

export function Footer({ site }: FooterProps) {
  return (
    <footer className="border-t mt-auto bg-white dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4">
        <p className="text-sm text-muted-foreground">
          {site.title} &copy; {new Date().getFullYear()}. All rights reserved.
        </p>
        <div className="flex gap-4">
          <a href="/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
            Home
          </a>
          <a href="/shop" className="text-sm text-muted-foreground hover:text-primary transition-colors">
            Shop
          </a>
          <a href="/contact" className="text-sm text-muted-foreground hover:text-primary transition-colors">
            Contact
          </a>
        </div>
      </div>
    </footer>
  );
}
