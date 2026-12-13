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

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const url = error.config?.url || '';
    const shouldRefresh =
      error.response?.status === 401 &&
      error.config &&
      !NO_REFRESH_ENDPOINTS.some((endpoint) => url.includes(endpoint));

    if (shouldRefresh) {
      // Try to refresh token
      try {
        await axios.post('/api/v1/auth/refresh', {}, { withCredentials: true });
        // Retry original request
        return api(error.config!);
      } catch {
        // Refresh failed, redirect to login (unless we are already there).
        if (!isAuthPage(window.location.pathname)) {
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
