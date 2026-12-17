# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: customer-auth.spec.ts >> Customer Auth (via plugin) >> should register a new customer
- Location: tests/e2e/customer-auth.spec.ts:4:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('input[name="email"]')

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - navigation "Main navigation" [ref=e5]:
      - link "Home" [ref=e7] [cursor=pointer]:
        - /url: /
        - generic [ref=e8]: OkCMS
  - main [ref=e9]:
    - generic [ref=e11]:
      - heading "404" [level=1] [ref=e13]
      - heading "Page not found" [level=2] [ref=e14]
      - paragraph [ref=e15]: Sorry, we could not find the page you are looking for. It may have been moved or no longer exists.
      - generic [ref=e16]:
        - link "Back to home" [ref=e17] [cursor=pointer]:
          - /url: /
        - link "Search" [ref=e21] [cursor=pointer]:
          - /url: /search
      - generic [ref=e25]:
        - generic [ref=e26]: Update page
        - generic [ref=e31]: Back to home
  - contentinfo [ref=e36]:
    - generic [ref=e37]:
      - generic [ref=e38]:
        - generic [ref=e39]:
          - heading "OkCMS" [level=3] [ref=e40]
          - paragraph [ref=e41]: Headless CMS with Admin SPA, SSR Themes, Plugins, i18n
          - generic [ref=e42]:
            - link "GitHub" [ref=e43] [cursor=pointer]:
              - /url: https://github.com/oktis-works/cms
            - link "X" [ref=e48] [cursor=pointer]:
              - /url: https://x.com/okcms
            - link "MessageCircle" [ref=e53] [cursor=pointer]:
              - /url: https://discord.gg/okcms
        - navigation "Product" [ref=e56]:
          - heading "Product" [level=4] [ref=e57]
          - list [ref=e58]:
            - listitem [ref=e59]:
              - link "Features" [ref=e60] [cursor=pointer]:
                - /url: /features
            - listitem [ref=e61]:
              - link "Pricing" [ref=e62] [cursor=pointer]:
                - /url: /pricing
            - listitem [ref=e63]:
              - link "Documentation" [ref=e64] [cursor=pointer]:
                - /url: /docs
            - listitem [ref=e65]:
              - link "Changelog" [ref=e66] [cursor=pointer]:
                - /url: /changelog
        - navigation "Company" [ref=e67]:
          - heading "Company" [level=4] [ref=e68]
          - list [ref=e69]:
            - listitem [ref=e70]:
              - link "About" [ref=e71] [cursor=pointer]:
                - /url: /about
            - listitem [ref=e72]:
              - link "Blog" [ref=e73] [cursor=pointer]:
                - /url: /blog
            - listitem [ref=e74]:
              - link "Careers" [ref=e75] [cursor=pointer]:
                - /url: /careers
            - listitem [ref=e76]:
              - link "Contact" [ref=e77] [cursor=pointer]:
                - /url: /contact
        - navigation "Legal" [ref=e78]:
          - heading "Legal" [level=4] [ref=e79]
          - list [ref=e80]:
            - listitem [ref=e81]:
              - link "Privacy" [ref=e82] [cursor=pointer]:
                - /url: /privacy
            - listitem [ref=e83]:
              - link "Terms" [ref=e84] [cursor=pointer]:
                - /url: /terms
            - listitem [ref=e85]:
              - link "Cookies" [ref=e86] [cursor=pointer]:
                - /url: /cookies
            - listitem [ref=e87]:
              - link "License" [ref=e88] [cursor=pointer]:
                - /url: /license
      - generic [ref=e89]:
        - paragraph [ref=e90]: © 2026 OkCMS. All rights reserved.
        - paragraph [ref=e91]: Made with ❤️ by the OkCMS team
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | test.describe('Customer Auth (via plugin)', () => {
  4  |   test('should register a new customer', async ({ page }) => {
  5  |     await page.goto('/customer/register');
  6  | 
> 7  |     await page.fill('input[name="email"]', 'customer@example.com');
     |                ^ Error: page.fill: Test timeout of 30000ms exceeded.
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
  50 |     expect(response.status()).toBe(200);
  51 |   });
  52 | });
  53 | 
```