import { parseCookie, stringifySetCookie } from 'cookie';

import { cookieSecure } from '../config';

export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'lax' | 'strict' | 'none';
  maxAge?: number;
  expires?: Date;
  path?: string;
  domain?: string;
}

interface CookieRequest {
  headers?: Headers | { get?: (name: string) => string | undefined };
  header?: (name: string) => string | undefined;
}

function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: 'lax',
    path: '/',
  };
}

export function setCookie(
  headers: Headers,
  name: string,
  value: string,
  options: CookieOptions = {}
) {
  const cookieStr = stringifySetCookie({ name, value, ...baseOptions(), ...options });
  headers.append('Set-Cookie', cookieStr);
}

export function deleteCookie(headers: Headers, name: string, options: CookieOptions = {}) {
  setCookie(headers, name, '', { ...baseOptions(), ...options, maxAge: 0, expires: new Date(0) });
}

export function getCookies(req: CookieRequest): Record<string, string> {
  const cookieHeader = req.headers?.get?.('cookie') || req.header?.('cookie');
  if (!cookieHeader) return {};
  const cookies = parseCookie(cookieHeader);
  // cookie v2 types values as string | undefined; callers expect strings only.
  return Object.fromEntries(
    Object.entries(cookies).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
}

export function getCookie(req: CookieRequest, name: string): string | undefined {
  return getCookies(req)[name];
}

export const AUTH_COOKIES = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  CSRF_TOKEN: 'csrf_token',
  SESSION_EXPIRES: 'session_expires_at',
} as const;

export function setAuthCookies(
  headers: Headers,
  accessToken: string,
  refreshToken: string,
  csrfToken: string,
  accessExpiryMs: number
) {
  const accessMaxAge = Math.floor(accessExpiryMs / 1000);
  const refreshMaxAge = 7 * 24 * 60 * 60; // 7 days

  setCookie(headers, AUTH_COOKIES.ACCESS_TOKEN, accessToken, { maxAge: accessMaxAge });
  setCookie(headers, AUTH_COOKIES.REFRESH_TOKEN, refreshToken, { maxAge: refreshMaxAge });
  // The admin SPA reads this cookie to send the double-submit header, so it
  // cannot be httpOnly (it carries no session value on its own).
  setCookie(headers, AUTH_COOKIES.CSRF_TOKEN, csrfToken, { maxAge: refreshMaxAge, httpOnly: false });
  setCookie(headers, AUTH_COOKIES.SESSION_EXPIRES, String(Date.now() + accessExpiryMs), { maxAge: refreshMaxAge });
}

export function clearAuthCookies(headers: Headers) {
  deleteCookie(headers, AUTH_COOKIES.ACCESS_TOKEN);
  deleteCookie(headers, AUTH_COOKIES.REFRESH_TOKEN);
  deleteCookie(headers, AUTH_COOKIES.CSRF_TOKEN);
  deleteCookie(headers, AUTH_COOKIES.SESSION_EXPIRES);
}
