// Helper de autenticação para testes e2e.
// Faz login/register via API e injeta cookies de sessão no navegador,
// de modo que o SSR e o refresh token funcionam.
import type { APIRequestContext, Page } from '@playwright/test';

const COOKIE_URL = 'http://localhost:3000';

/**
 * Faz login via API e injeta cookies de sessão no navegador.
 * O Playwright consome automaticamente os headers set-cookie em respostas de
 * request.post, então extraímos os tokens do corpo JSON e definimos os cookies
 * manualmente no contexto do navegador.
 */
export async function loginAndInjectCookies(
  request: APIRequestContext,
  page: Page,
  data: { email: string; password: string }
) {
  const response = await request.post('/customer/login', {
    data: data,
  });
  const body = await response.json();
  const cookies: Array<{ name: string; value: string; url: string; path: string }> = [];
  if (body.accessToken) {
    cookies.push({ name: 'access_token', value: body.accessToken, url: COOKIE_URL, path: '/' });
  }
  if (body.refreshToken) {
    cookies.push({ name: 'refresh_token', value: body.refreshToken, url: COOKIE_URL, path: '/' });
  }
  if (cookies.length > 0) {
    await page.context().addCookies(cookies);
  }
  return response;
}

/**
 * Registra um cliente via API e injeta cookies de sessão no navegador.
 */
export async function registerAndInjectCookies(
  request: APIRequestContext,
  page: Page,
  data: { email: string; password: string; name?: string }
) {
  const response = await request.post('/customer/register', {
    data: data,
  });
  const body = await response.json();
  const cookies: Array<{ name: string; value: string; url: string; path: string }> = [];
  if (body.accessToken) {
    cookies.push({ name: 'access_token', value: body.accessToken, url: COOKIE_URL, path: '/' });
  }
  if (body.refreshToken) {
    cookies.push({ name: 'refresh_token', value: body.refreshToken, url: COOKIE_URL, path: '/' });
  }
  if (cookies.length > 0) {
    await page.context().addCookies(cookies);
  }
  return response;
}
