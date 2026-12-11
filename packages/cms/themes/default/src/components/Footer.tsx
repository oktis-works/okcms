import { Github, Twitter, MessageCircle } from 'lucide-react';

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
    <footer className="border-t bg-muted/50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">{site.title}</h3>
            <p className="text-sm text-muted-foreground">{site.tagline}</p>
            <div className="flex gap-4">
              <a href="https://github.com/oktis-works/cms" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors" aria-label="GitHub">
                <Github className="h-5 w-5" />
              </a>
              <a href="https://twitter.com/okcms" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Twitter">
                <Twitter className="h-5 w-5" />
              </a>
              <a href="https://discord.gg/okcms" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors" aria-label="MessageCircle">
                <MessageCircle className="h-5 w-5" />
              </a>
            </div>
          </div>

          <nav aria-label="Product">
            <h4 className="text-sm font-semibold mb-4">Produto</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="/features" className="hover:text-foreground transition-colors">Funcionalidades</a></li>
              <li><a href="/pricing" className="hover:text-foreground transition-colors">Preços</a></li>
              <li><a href="/docs" className="hover:text-foreground transition-colors">Documentação</a></li>
              <li><a href="/changelog" className="hover:text-foreground transition-colors">Changelog</a></li>
            </ul>
          </nav>

          <nav aria-label="Company">
            <h4 className="text-sm font-semibold mb-4">Empresa</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="/about" className="hover:text-foreground transition-colors">Sobre</a></li>
              <li><a href="/blog" className="hover:text-foreground transition-colors">Blog</a></li>
              <li><a href="/careers" className="hover:text-foreground transition-colors">Carreiras</a></li>
              <li><a href="/contact" className="hover:text-foreground transition-colors">Contato</a></li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h4 className="text-sm font-semibold mb-4">Legal</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="/privacy" className="hover:text-foreground transition-colors">Privacidade</a></li>
              <li><a href="/terms" className="hover:text-foreground transition-colors">Termos</a></li>
              <li><a href="/cookies" className="hover:text-foreground transition-colors">Cookies</a></li>
              <li><a href="/license" className="hover:text-foreground transition-colors">Licença</a></li>
            </ul>
          </nav>
        </div>

        <div className="mt-8 border-t pt-8 text-center text-sm text-muted-foreground">
          <p>&copy; {currentYear} {site.title}. Todos os direitos reservados.</p>
          <p className="mt-1">Desenvolvido com ❤️ pela equipe OkCMS</p>
        </div>
      </div>
    </footer>
  );
}