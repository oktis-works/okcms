import { createContext, useContext, useState, ReactNode } from 'react';
import { useTranslation } from '@/hooks/useTranslation';

interface ModalContextType {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setOpen: (open: boolean) => void;
  modal: {
    isOpen: boolean;
    open: () => void;
    close: () => void;
    toggle: () => void;
  };
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export function ModalProvider({ children }: { children: ReactNode }) {
  const { t: _t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const value = {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen((v) => !v),
    setOpen: setIsOpen,
  };

  return (
    <ModalContext.Provider value={{ ...value, modal: value }}>
      {children}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const context = useContext(ModalContext);
  if (!context) throw new Error('useModal must be used within a ModalProvider');
  return context;
}

export function useModalState() {
  const [isOpen, setIsOpen] = useState(false);
  return { isOpen, open: () => setIsOpen(true), close: () => setIsOpen(false) };
}
