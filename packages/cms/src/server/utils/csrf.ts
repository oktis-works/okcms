import csrf from 'csrf';
import { logger } from './logger';
import { requireSecret } from '../config';

const tokens = new csrf();
const SECRET = requireSecret('CSRF_SECRET', 'csrf-secret-change-in-development');

export function generateCsrfToken(): string {
  return tokens.create(SECRET);
}

export function validateCsrfToken(token: string): boolean {
  try {
    return tokens.verify(SECRET, token);
  } catch (error) {
    logger.warn('csrf.validate', 'CSRF token validation error', { error: (error as Error).message });
    return false;
  }
}

interface CsrfRequest {
  headers?: Headers | { get?: (name: string) => string | undefined };
  header?: (name: string) => string | undefined;
}

export function getCsrfTokenFromRequest(req: CsrfRequest): string | null {
  // Check header first
  const headerToken = req.headers?.get?.('x-csrf-token') || req.header?.('x-csrf-token');
  if (headerToken) return decodeURIComponent(headerToken);

  // Check cookie
  const cookieHeader = req.headers?.get?.('cookie') || req.header?.('cookie');
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c: string) => c.trim());
    const csrfCookie = cookies.find((c: string) => c.startsWith('csrf_token='));
    if (csrfCookie) {
      return decodeURIComponent(csrfCookie.slice('csrf_token='.length));
    }
  }

  return null;
}
