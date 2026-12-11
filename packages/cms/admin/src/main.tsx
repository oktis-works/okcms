import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { LocaleProvider } from '@/components/providers/LocaleProvider';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { SlotProvider } from '@/lib/component-registry.tsx';
import { ConfirmProvider } from '@/hooks/useConfirm';
import { ModalProvider } from '@/hooks/useModal';
import { SettingsProvider } from '@/hooks/useSettings';
import { App } from './App';
import './styles/index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename="/admin">
        <ThemeProvider>
          <LocaleProvider>
            <AuthProvider>
              <SettingsProvider>
                <SlotProvider>
                  <ConfirmProvider>
                    <ModalProvider>
                      <App />
                      <Toaster position="top-right" richColors />
                    </ModalProvider>
                  </ConfirmProvider>
                </SlotProvider>
              </SettingsProvider>
            </AuthProvider>
          </LocaleProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
