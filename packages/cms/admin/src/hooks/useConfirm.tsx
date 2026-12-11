import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { Button } from '@/components/ui/button';

interface ConfirmOptions {
  title?: string;
  message?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  variant?: 'default' | 'destructive';
  onConfirm?: () => void;
  onCancel?: () => void;
}

interface ConfirmContextType {
  isOpen: boolean;
  title: string;
  message: string;
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
  open: (options: ConfirmOptions) => void;
  close: () => void;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [resolver, setResolver] = useState<((value: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions | string) => {
    const normalized: ConfirmOptions = typeof next === 'string'
      ? { title: 'Confirmar', message: next }
      : next;

    setOptions(normalized);
    return new Promise<boolean>((resolve) => {
      setResolver(() => (value: boolean) => {
        resolve(value);
        if (value) normalized.onConfirm?.();
        else normalized.onCancel?.();
      });
    });
  }, []);

  const finish = (value: boolean) => {
    resolver?.(value);
    setResolver(null);
    setOptions(null);
  };

  const open: ConfirmContextType['open'] = (next) => {
    void confirm(next);
  };

  useEffect(() => {
    if (!options) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [options]);

  return (
    <ConfirmContext.Provider
      value={{
        isOpen: !!options,
        title: options?.title ?? '',
        message: options?.message ?? '',
        confirm,
        open,
        close: () => finish(false),
      }}
    >
      {children}
      {options && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className="w-full max-w-md rounded-lg border bg-background p-6 shadow-lg">
            <h2 id="confirm-title" className="text-lg font-semibold">{options.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{options.message ?? options.description}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => finish(false)}>
                {options.cancelLabel ?? 'Cancelar'}
              </Button>
              <Button
                variant={options.variant === 'destructive' || options.destructive ? 'destructive' : 'default'}
                onClick={() => finish(true)}
              >
                {options.confirmLabel ?? 'Confirmar'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within a ConfirmProvider');
  return context;
}
