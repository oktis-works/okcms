# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: customer-auth.spec.ts >> Customer Auth (via plugin) >> should request password reset
- Location: tests/e2e/customer-auth.spec.ts:46:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 200
Received: 404
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | test.describe('Customer Auth (via plugin)', () => {
  4  |   test('should register a new customer', async ({ page }) => {
  5  |     await page.goto('/customer/register');
  6  | 
  7  |     await page.fill('input[name="email"]', 'customer@example.com');
  8  |     await page.fill('input[name="password"]', 'securepassword123');
  9  |     await page.fill('input[name="name"]', 'Test Customer');
  10 | 
  11 |     await page.click('button[type="submit"]');
  12 | 
  13 |     // Should redirect or show success
  14 |     await expect(page).toHaveURL(/.*/);
  15 |     await expect(page.locator('text=Customer registered, text=welcome, text=success').first()).toBeVisible();
  16 |   });
  17 | 
  18 |   test('should login a customer', async ({ page }) => {
  19 |     await page.goto('/customer/login');
  20 | 
  21 |     await page.fill('input[name="email"]', 'customer@example.com');
  22 |     await page.fill('input[name="password"]', 'securepassword123');
  23 | 
  24 |     await page.click('button[type="submit"]');
  25 | 
  26 |     // After login, customer should be available in pageData.customer
  27 |     const customer = await page.evaluate(() => {
  28 |       return (window as any).__OKCMS_PAGE_DATA__?.customer;
  29 |     });
  30 | 
  31 |     expect(customer).not.toBeNull();
  32 |     expect(customer.email).toBe('customer@example.com');
  33 |     expect(customer.roles).toContain('customer');
  34 |   });
  35 | 
  36 |   test('should refresh customer token', async ({ page }) => {
  37 |     const response = await page.request.post('/customer/refresh');
  38 |     expect(response.status()).toBe(200);
  39 |   });
  40 | 
  41 |   test('should logout a customer', async ({ page }) => {
  42 |     const response = await page.request.post('/customer/logout');
  43 |     expect(response.status()).toBe(200);
  44 |   });
  45 | 
  46 |   test('should request password reset', async ({ page }) => {
  47 |     const response = await page.request.post('/customer/forgot-password', {
  48 |       data: { email: 'customer@example.com' },
  49 |     });
> 50 |     expect(response.status()).toBe(200);
     |                               ^ Error: expect(received).toBe(expected) // Object.is equality
  51 |   });
  52 | });
  53 | 
```