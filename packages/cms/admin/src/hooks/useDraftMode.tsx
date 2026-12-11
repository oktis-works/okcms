import { createContext, useContext, useState, ReactNode } from 'react';

interface DraftModeContextType {
  isDraftMode: boolean;
  enableDraftMode: () => void;
  disableDraftMode: () => void;
  toggleDraftMode: () => void;
}

const DraftModeContext = createContext<DraftModeContextType | undefined>(undefined);

export function DraftModeProvider({ children }: { children: ReactNode }) {
  const [isDraftMode, setIsDraftMode] = useState(false);

  const enableDraftMode = () => setIsDraftMode(true);
  const disableDraftMode = () => setIsDraftMode(false);
  const toggleDraftMode = () => setIsDraftMode(prev => !prev);

  return (
    <DraftModeContext.Provider value={{ isDraftMode, enableDraftMode, disableDraftMode, toggleDraftMode }}>
      {children}
    </DraftModeContext.Provider>
  );
}

export function useDraftMode() {
  const context = useContext(DraftModeContext);
  if (!context) throw new Error('useDraftMode must be used within a DraftModeProvider');
  return context;
}