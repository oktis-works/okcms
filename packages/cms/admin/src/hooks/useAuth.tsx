import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/useTranslation';

export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  register: (data: { email: string; password: string; name: string }) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function isAuthEntryPage(): boolean {
  if (typeof window === 'undefined') return false;
  return /\/(login|register|forgot-password|reset-password)\/?$/.test(window.location.pathname);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { t: _t } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(!isAuthEntryPage());

  const refreshUser = async () => {
    try {
      const response = await api.get('/api/v1/auth/me');
      setUser(response.data.user);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // On login/register pages there is no session to restore; skipping the
    // /auth/me call avoids a 401 before the user signs in.
    if (isAuthEntryPage()) {
      setIsLoading(false);
      return;
    }
    refreshUser();
  }, []);

  const login = async (email: string, password: string, rememberMe = false) => {
    const response = await api.post('/api/v1/auth/login', { email, password, rememberMe });
    setUser(response.data.user);
  };

  const logout = async () => {
    await api.post('/api/v1/auth/logout');
    setUser(null);
  };

  const register = async (data: { email: string; password: string; name: string }) => {
    await api.post('/api/v1/auth/register', data);
  };

  const forgotPassword = async (email: string) => {
    await api.post('/api/v1/auth/forgot-password', { email });
  };

  const resetPassword = async (token: string, password: string) => {
    await api.post('/api/v1/auth/reset-password', { token, password });
  };

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
    refreshUser,
    register,
    forgotPassword,
    resetPassword,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function useCurrentUser() {
  const { user } = useAuth();
  return user;
}