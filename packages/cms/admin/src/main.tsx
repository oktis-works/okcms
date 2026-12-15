import React from 'react';
import ReactDOM from 'react-dom/client';
import * as ReactDOMGlobal from 'react-dom';
import { BrowserRouter } from 'react-router-dom';
import * as ReactRouterDOM from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as ReactQuery from '@tanstack/react-query';
import * as LucideReact from 'lucide-react';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { LocaleProvider } from '@/components/providers/LocaleProvider';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { SlotProvider, registerAdminComponents } from '@/lib/component-registry.tsx';
import { registerBlock } from '@/lib/blocks/registry';
// Registers the core block types the editor can create.
import '@/lib/blocks/core-blocks';
import { ConfirmProvider } from '@/hooks/useConfirm';
import { ModalProvider } from '@/hooks/useModal';
import { SettingsProvider } from '@/hooks/useSettings';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';
import { useConfirm } from '@/hooks/useConfirm';
import { useModal } from '@/hooks/useModal';
import { useSettings } from '@/hooks/useSettings';
import { TranslationProvider } from '@/hooks/translation-context';
import { useAuth, useCurrentUser } from '@/hooks/useAuth';
import { useDraftMode } from '@/hooks/useDraftMode';
import { App } from './App';
import './styles/index.css';

// Plugin admin bundles are built as IIFE with these modules externalized
// (see scripts/build-plugin.ts), so they must exist as globals first.
const globals = globalThis as unknown as Record<string, unknown>;
globals.React = React;
globals.ReactDOM = ReactDOMGlobal;
globals.ReactRouterDOM = ReactRouterDOM;
globals.ReactQuery = ReactQuery;
globals.LucideReact = LucideReact;
globals.OkCMSAdminSDK = {
  registerAdminComponents,
  registerBlock,
  useToast,
  useTranslation,
  useConfirm,
  useModal,
  useSettings,
  useAuth,
  useCurrentUser,
  useDraftMode,
};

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
          {/* LocaleProvider reads the translation context, so it must be nested here. */}
          <TranslationProvider>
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
          </TranslationProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
