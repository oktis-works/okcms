# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: customer-auth.spec.ts >> Customer Auth (via plugin) >> should login a customer
- Location: tests/e2e/customer-auth.spec.ts:14:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 200
Received: 500
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { loginAndInjectCookies } from './helpers/auth-helper';
  3  | 
  4  | test.describe.serial('Customer Auth (via plugin)', () => {
  5  |   const email = `customer-${Date.now()}@example.com`;
  6  | 
  7  |   test('should register a new customer', async ({ request }) => {
  8  |     const response = await request.post('/customer/register', {
  9  |       data: { email, password: 'securepassword123', name: 'Test Customer' },
  10 |     });
  11 |     expect([200, 201]).toContain(response.status());
  12 |   });
  13 | 
  14 |   test('should login a customer', async ({ page, request }) => {
  15 |     const response = await loginAndInjectCookies(request, page, {
  16 |       email,
  17 |       password: 'securepassword123',
  18 |     });
> 19 |     expect(response.status()).toBe(200);
     |                               ^ Error: expect(received).toBe(expected) // Object.is equality
  20 | 
  21 |     await page.goto('/');
  22 |     const customer = await page.evaluate(() => {
  23 |       return (window as any).__OKCMS_PAGE_DATA__?.customer;
  24 |     });
  25 |     expect(customer).not.toBeNull();
  26 |     expect(customer.email).toBe(email);
  27 |     expect(customer.roles).toContain('customer');
  28 |   });
  29 | 
  30 |   test('should refresh customer token', async ({ page, request }) => {
  31 |     // Ensure session cookies are present
  32 |     await loginAndInjectCookies(request, page, {
  33 |       email,
  34 |       password: 'securepassword123',
  35 |     });
  36 | 
  37 |     const response = await page.request.post('/customer/refresh');
  38 |     expect(response.status()).toBe(200);
  39 |   });
  40 | 
  41 |   test('should logout a customer', async ({ page, request }) => {
  42 |     await loginAndInjectCookies(request, page, {
  43 |       email,
  44 |       password: 'securepassword123',
  45 |     });
  46 | 
  47 |     const response = await page.request.post('/customer/logout');
  48 |     expect(response.status()).toBe(200);
  49 |   });
  50 | 
  51 |   test('should request password reset', async ({ request }) => {
  52 |     const response = await request.post('/customer/forgot-password', {
  53 |       data: { email },
  54 |     });
  55 |     expect(response.status()).toBe(200);
  56 |   });
  57 | });
  58 | 
```