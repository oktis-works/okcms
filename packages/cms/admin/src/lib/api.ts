import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

export const ADMIN_BASE_PATH = '/admin';

// Callers pass the full API path (`/api/v1/...`), so the instance must not
// prepend a prefix; a baseURL would duplicate it (`/api/v1/api/v1/...`).
const api = axios.create({
  baseURL: '',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add CSRF token
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const csrfToken = getCsrfToken();
  if (csrfToken && config.method !== 'get') {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});

// Endpoints that must never trigger a refresh-and-retry cycle: a 401 there is
// the actual result (wrong password, expired reset token, ...).
const NO_REFRESH_ENDPOINTS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/register',
];

function isAuthPage(pathname: string): boolean {
  return /\/(login|register|forgot-password|reset-password)\/?$/.test(pathname);
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

// Concurrent 401s share a single refresh request. Without this, the first
// refresh rotates the token and the others fail with the old cookie, clearing
// the session.
let refreshPromise: Promise<void> | null = null;
let redirectingToLogin = false;

function refreshSession(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post('/api/v1/auth/refresh', {}, { withCredentials: true })
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const url = error.config?.url || '';
    const originalConfig = error.config as RetriableConfig | undefined;
    const onAuthPage = typeof window !== 'undefined' && isAuthPage(window.location.pathname);
    const shouldRefresh =
      error.response?.status === 401 &&
      originalConfig &&
      !originalConfig._retried &&
      !onAuthPage &&
      !NO_REFRESH_ENDPOINTS.some((endpoint) => url.includes(endpoint));

    if (shouldRefresh && originalConfig) {
      originalConfig._retried = true;
      try {
        await refreshSession();
        // Retry original request once with the new cookies.
        return api(originalConfig);
      } catch {
        // Refresh failed, redirect to login (unless we are already there).
        if (!onAuthPage && !redirectingToLogin) {
          redirectingToLogin = true;
          window.location.href = `${ADMIN_BASE_PATH}/login`;
        }
      }
    }
    return Promise.reject(error);
  }
);

function getCsrfToken(): string | null {
  const cookies = document.cookie.split(';').map(c => c.trim());
  const csrfCookie = cookies.find(c => c.startsWith('csrf_token='));
  return csrfCookie ? decodeURIComponent(csrfCookie.slice('csrf_token='.length)) : null;
}

export { api };
