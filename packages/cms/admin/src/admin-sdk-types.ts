// Type contract for the global OkCMSAdminSDK exposed to plugin admin bundles.
//
// The admin SPA (packages/cms/admin/src/main.tsx) installs this object on
// globalThis before plugin bundles are loaded. Plugins externalize these
// symbols to the global and consume them at runtime. This file documents and
// types that contract so plugin code is type-checked against a stable
// interface instead of an implicit global.

export interface OkCMSAdminSDK {
  registerAdminComponents: (
    components: Record<string, unknown>
  ) => void;
  registerBlock: (block: unknown) => void;
  useToast: () => {
    toast: (options: {
      title?: string;
      description?: string;
      variant?: 'default' | 'destructive' | 'success' | 'error';
    }) => void;
  };
  useTranslation: () => {
    t: (key: string, params?: Record<string, string | number>) => string;
    tp: (
      key: string,
      count: number,
      params?: Record<string, string | number>
    ) => string;
    locale: string;
    translations: Record<string, string>;
    setLocale: (locale: string) => void;
    loadTranslations: (locale: string) => Promise<void>;
    isLoading: boolean;
  };
  useConfirm: () => {
    confirm: (options: {
      title: string;
      description?: string;
      onConfirm: () => void;
    }) => void;
  };
  useModal: () => {
    open: (content: unknown) => void;
    close: () => void;
  };
  useSettings: () => {
    settings: Record<string, unknown>;
    setSetting: (key: string, value: unknown) => void;
  };
  useAuth: () => {
    user: {
      id: string;
      name: string;
      email: string;
      locale: string;
      timezone: string;
      roles: Array<{ id: string; name: string }>;
    } | null;
    login: (email: string, password: string, remember?: boolean) => Promise<void>;
    logout: () => Promise<void>;
    isAuthenticated: boolean;
    isLoading: boolean;
  };
  useCurrentUser: () => {
    id: string;
    name: string;
    email: string;
    locale: string;
    timezone: string;
    roles: Array<{ id: string; name: string }>;
  } | null;
  useDraftMode: () => {
    enabled: boolean;
    toggle: () => void;
  };
  adminPages: Record<string, React.ComponentType<any>>;
}

// Augment the global namespace so plugins can reference OkCMSAdminSDK without
// importing it.
declare global {
  var OkCMSAdminSDK: OkCMSAdminSDK | undefined;
}
