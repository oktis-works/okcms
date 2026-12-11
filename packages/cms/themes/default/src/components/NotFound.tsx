import { Home, Search, RotateCcw } from 'lucide-react';
import { cn } from '../lib/utils';
import { BlocksArea } from './BlocksArea';

interface NotFoundProps {
  locale: string;
  isRTL: boolean;
  blocks: Array<{ id: string; name: string; type: string; content: Record<string, unknown> }>;
}

export function NotFound({ locale, isRTL }: NotFoundProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 text-center">
      <div className="max-w-md">
        <div className="mb-8">
          <h1 className="text-9xl font-bold text-primary/20">404</h1>
        </div>
        <h2 className="text-2xl font-semibold mb-4">Página não encontrada</h2>
        <p className="text-muted-foreground mb-8">
          Desculpe, não conseguimos encontrar a página que você procura. 
          Ela pode ter sido movida ou não existir.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href="/"
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-lg font-medium text-primary-foreground hover:bg-primary/90 w-full sm:w-auto',
              isRTL && 'flex-row-reverse'
            )}
          >
            <Home className="h-5 w-5" aria-hidden="true" />
            Voltar ao início
          </a>
          <a
            href="/busca"
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-6 py-3 text-lg font-medium hover:bg-accent w-full sm:w-auto',
              isRTL && 'flex-row-reverse'
            )}
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            Buscar
          </a>
        </div>
        <div className="mt-12 flex items-center justify-center gap-8 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Atualizar página</span>
          </div>
          <div className="flex items-center gap-1">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Ir para home</span>
          </div>
        </div>

        {/* Blocks */}
        <BlocksArea blocks={blocks} />
      </div>
    </div>
  );
}