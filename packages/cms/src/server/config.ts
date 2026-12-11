import { fileURLToPath } from 'url';

/**
 * Environment helpers shared by the server and the dev tooling.
 *
 * The goal is that development and production take the same code paths:
 * only defaults (secrets, cookies, logging) differ, and those differences
 * are always driven by explicit environment variables.
 */

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function isDevelopment(): boolean {
  return !isProduction();
}

/** Public site URL without a trailing slash. */
export function appUrl(): string {
  return (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

/**
 * `Secure` cookies require HTTPS. Default to the configured APP_URL protocol
 * so a production deployment over plain HTTP does not lose its session cookies,
 * while an HTTPS dev tunnel keeps them secure. `COOKIE_SECURE` overrides it.
 */
export function cookieSecure(): boolean {
  const explicit = process.env.COOKIE_SECURE;
  if (explicit !== undefined && explicit !== '') {
    return explicit === 'true' || explicit === '1';
  }
  return appUrl().startsWith('https://');
}

/**
 * Whether `X-Forwarded-For` / `X-Real-IP` can be trusted to identify the client.
 * Set `TRUST_PROXY=false` when the app is directly exposed to the internet.
 */
export function trustProxy(): boolean {
  return process.env.TRUST_PROXY !== 'false';
}

/**
 * How transactional e-mail is delivered.
 * `http` uses the configured provider (Resend); `log` only writes the message.
 */
export function mailTransport(): 'http' | 'log' {
  if (process.env.MAIL_TRANSPORT === 'log') return 'log';
  if (process.env.RESEND_API_KEY) return 'http';
  return isProduction() ? 'http' : 'log';
}

/**
 * Fail fast in production when a security secret was not configured.
 * Development keeps a stable fallback so `bun run dev` works out of the box.
 * WARNING: Development fallbacks are NOT secure and MUST NOT be used in production.
 */
export function requireSecret(name: string, developmentFallback: string): string {
  const value = process.env[name];
  if (value && value.length > 0) return value;

  if (isProduction()) {
    throw new Error(
      `${name} is required in production. Generate one (e.g. openssl rand -base64 32) and set it before starting OkCMS.`
    );
  }

  // Development fallbacks - clearly marked as insecure
  const devFallbacks: Record<string, string> = {
    JWT_SECRET: 'dev-jwt-secret-INSECURE-DO-NOT-USE-IN-PRODUCTION',
    ADMIN_JWT_SECRET: 'dev-admin-jwt-secret-INSECURE-DO-NOT-USE-IN-PRODUCTION',
    CSRF_SECRET: 'dev-csrf-secret-INSECURE-DO-NOT-USE-IN-PRODUCTION',
  };

  const fallback = devFallbacks[name] || developmentFallback;
  
  if (!devFallbacks[name]) {
    console.warn(`⚠️ Using development fallback for ${name} - NOT SECURE FOR PRODUCTION`);
  }
  
  return fallback;
}

/** Package root, valid both from `src/server/config.ts` and `dist/server/config.js`. */
export const PACKAGE_ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** CORS origins: APP_URL plus CORS_ORIGINS, with the dev/admin/theme ports in development. */
export function corsOrigins(): string[] {
  const values = (process.env.CORS_ORIGINS || process.env.APP_URL || 'http://localhost:3000')
    .split(',')
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (isDevelopment()) {
    for (const devOrigin of [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001',
      'http://127.0.0.1:3002',
    ]) {
      if (!values.includes(devOrigin)) values.push(devOrigin);
    }
  }

  return values;
}
