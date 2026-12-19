import { createContext, useCallback, useContext, useState, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useTranslation } from '@/hooks/useTranslation';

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
  const { t } = useTranslation();
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [resolver, setResolver] = useState<((value: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions | string) => {
    const normalized: ConfirmOptions = typeof next === 'string'
      ? { title: 'Confirm', message: next }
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
      <Dialog open={!!options} onOpenChange={(open) => { if (!open) finish(false); }}>
        {options && (
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{options.title}</DialogTitle>
              <DialogDescription>{options.message ?? options.description}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => finish(false)}>
                {options.cancelLabel ?? t('cms.common.cancel')}
              </Button>
              <Button
                variant={options.variant === 'destructive' || options.destructive ? 'destructive' : 'default'}
                onClick={() => finish(true)}
              >
                {options.confirmLabel ?? t('cms.common.confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const { t: _t } = useTranslation();
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within a ConfirmProvider');
  return context;
}
