# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: theme.spec.ts >> Theme SSR Rendering >> should include customer in pageData when authenticated
- Location: tests/e2e/theme.spec.ts:23:3

# Error details

```
Error: browserContext.addCookies: Cookie should have either url or path
```

# Test source

```ts
  1  | // Helper de autenticação para testes e2e.
  2  | // Faz login/register via API e injeta cookies de sessão no navegador,
  3  | // de modo que o SSR e o refresh token funcionam.
  4  | import type { APIRequestContext, Page } from '@playwright/test';
  5  | 
  6  | const COOKIE_URL = 'http://localhost:3000';
  7  | 
  8  | /**
  9  |  * Faz login via API e injeta cookies de sessão no navegador.
  10 |  * O Playwright consome automaticamente os headers set-cookie em respostas de
  11 |  * request.post, então extraímos os tokens do corpo JSON e definimos os cookies
  12 |  * manualmente no contexto do navegador.
  13 |  */
  14 | export async function loginAndInjectCookies(
  15 |   request: APIRequestContext,
  16 |   page: Page,
  17 |   data: { email: string; password: string }
  18 | ) {
  19 |   const response = await request.post('/customer/login', {
  20 |     data: data,
  21 |   });
  22 |   const body = await response.json();
  23 |   const cookies: Array<{ name: string; value: string; url: string; path: string }> = [];
  24 |   if (body.accessToken) {
  25 |     cookies.push({ name: 'access_token', value: body.accessToken, url: COOKIE_URL, path: '/' });
  26 |   }
  27 |   if (body.refreshToken) {
  28 |     cookies.push({ name: 'refresh_token', value: body.refreshToken, url: COOKIE_URL, path: '/' });
  29 |   }
  30 |   if (cookies.length > 0) {
  31 |     await page.context().addCookies(cookies);
  32 |   }
  33 |   return response;
  34 | }
  35 | 
  36 | /**
  37 |  * Registra um cliente via API e injeta cookies de sessão no navegador.
  38 |  */
  39 | export async function registerAndInjectCookies(
  40 |   request: APIRequestContext,
  41 |   page: Page,
  42 |   data: { email: string; password: string; name?: string }
  43 | ) {
  44 |   const response = await request.post('/customer/register', {
  45 |     data: data,
  46 |   });
  47 |   const body = await response.json();
  48 |   const cookies: Array<{ name: string; value: string; url: string; path: string }> = [];
  49 |   if (body.accessToken) {
  50 |     cookies.push({ name: 'access_token', value: body.accessToken, url: COOKIE_URL, path: '/' });
  51 |   }
  52 |   if (body.refreshToken) {
  53 |     cookies.push({ name: 'refresh_token', value: body.refreshToken, url: COOKIE_URL, path: '/' });
  54 |   }
  55 |   if (cookies.length > 0) {
> 56 |     await page.context().addCookies(cookies);
     |                          ^ Error: browserContext.addCookies: Cookie should have either url or path
  57 |   }
  58 |   return response;
  59 | }
  60 | 
```