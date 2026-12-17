# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: theme.spec.ts >> Theme SSR Rendering >> should include customer in pageData when authenticated
- Location: tests/e2e/theme.spec.ts:22:3

# Error details

```
TypeError: Cannot read properties of undefined (reading 'email')
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - navigation "Main navigation" [ref=e5]:
      - link "Home" [ref=e7] [cursor=pointer]:
        - /url: ""
        - generic [ref=e8]: OkCMS
  - main [ref=e9]:
    - generic [ref=e10]:
      - generic [ref=e12]:
        - heading "OkCMS — Headless CMS Moderno" [level=1] [ref=e13]
        - paragraph [ref=e14]: API-first, React Admin SPA, SSR Themes, Plugins, i18n com 14 locales e RTL. Feito para desenvolvedores.
        - generic [ref=e15]:
          - link "Get started" [ref=e16] [cursor=pointer]:
            - /url: docs
          - link "Ver no GitHub" [ref=e19] [cursor=pointer]:
            - /url: github
      - generic [ref=e21]:
        - generic [ref=e22]:
          - heading "Everything you need" [level=2] [ref=e23]
          - paragraph [ref=e24]: Powerful features to create amazing sites without unnecessary complexity.
        - generic [ref=e25]:
          - generic [ref=e26]:
            - heading "Admin SPA React" [level=3] [ref=e31]
            - paragraph [ref=e32]: Modern interface with Shadcn UI, Tailwind, TipTap editor and flexible Field Types.
          - generic [ref=e33]:
            - heading "SSR Dual-Mode" [level=3] [ref=e37]
            - paragraph [ref=e38]: Same code in dev (Vite HMR) and production (static build + dynamic import).
          - generic [ref=e39]:
            - heading "Native i18n" [level=3] [ref=e44]
            - paragraph [ref=e45]: 14 locales including 3 RTL (Arabic, Hebrew, Persian). CSS Logical Properties + Intl API.
          - generic [ref=e46]:
            - heading "Sistema Plugins" [level=3] [ref=e50]
            - paragraph [ref=e51]: Arquitetura declarativa com admin bundles isolados, slots e Field Types customizados.
  - contentinfo [ref=e52]:
    - generic [ref=e53]:
      - generic [ref=e54]:
        - generic [ref=e55]:
          - heading "OkCMS" [level=3] [ref=e56]
          - paragraph [ref=e57]: Headless CMS with Admin SPA, SSR Themes, Plugins, i18n
          - generic [ref=e58]:
            - link "GitHub" [ref=e59] [cursor=pointer]:
              - /url: https://github.com/oktis-works/cms
            - link "X" [ref=e64] [cursor=pointer]:
              - /url: https://x.com/okcms
            - link "MessageCircle" [ref=e69] [cursor=pointer]:
              - /url: https://discord.gg/okcms
        - navigation "Product" [ref=e72]:
          - heading "Product" [level=4] [ref=e73]
          - list [ref=e74]:
            - listitem [ref=e75]:
              - link "Features" [ref=e76] [cursor=pointer]:
                - /url: features
            - listitem [ref=e77]:
              - link "Pricing" [ref=e78] [cursor=pointer]:
                - /url: pricing
            - listitem [ref=e79]:
              - link "Documentation" [ref=e80] [cursor=pointer]:
                - /url: docs
            - listitem [ref=e81]:
              - link "Changelog" [ref=e82] [cursor=pointer]:
                - /url: changelog
        - navigation "Company" [ref=e83]:
          - heading "Company" [level=4] [ref=e84]
          - list [ref=e85]:
            - listitem [ref=e86]:
              - link "About" [ref=e87] [cursor=pointer]:
                - /url: about
            - listitem [ref=e88]:
              - link "Blog" [ref=e89] [cursor=pointer]:
                - /url: blog
            - listitem [ref=e90]:
              - link "Careers" [ref=e91] [cursor=pointer]:
                - /url: careers
            - listitem [ref=e92]:
              - link "Contact" [ref=e93] [cursor=pointer]:
                - /url: contact
        - navigation "Legal" [ref=e94]:
          - heading "Legal" [level=4] [ref=e95]
          - list [ref=e96]:
            - listitem [ref=e97]:
              - link "Privacy" [ref=e98] [cursor=pointer]:
                - /url: privacy
            - listitem [ref=e99]:
              - link "Terms" [ref=e100] [cursor=pointer]:
                - /url: terms
            - listitem [ref=e101]:
              - link "Cookies" [ref=e102] [cursor=pointer]:
                - /url: cookies
            - listitem [ref=e103]:
              - link "License" [ref=e104] [cursor=pointer]:
                - /url: license
      - generic [ref=e105]:
        - paragraph [ref=e106]: © 2026 OkCMS. All rights reserved.
        - paragraph [ref=e107]: Made with ❤️ by the OkCMS team
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | test.describe('Theme SSR Rendering', () => {
  4  |   test('should render home page with active theme', async ({ page }) => {
  5  |     const response = await page.goto('/');
  6  |     expect(response?.status()).toBe(200);
  7  | 
  8  |     const html = await page.content();
  9  |     expect(html).toContain('<html');
  10 |     expect(html).toContain('<head>');
  11 |     expect(html).toContain('<body>');
  12 |   });
  13 | 
  14 |   test('should render page with theme layout', async ({ page }) => {
  15 |     const response = await page.goto('/');
  16 |     expect(response?.status()).toBe(200);
  17 | 
  18 |     const title = await page.title();
  19 |     expect(title.length).toBeGreaterThan(0);
  20 |   });
  21 | 
  22 |   test('should include customer in pageData when authenticated', async ({ page }) => {
  23 |     // Login first
  24 |     await page.request.post('/customer/register', {
  25 |       data: { email: 'e2e@example.com', password: 'securepassword123', name: 'E2E Customer' },
  26 |     });
  27 | 
  28 |     const response = await page.goto('/');
  29 |     expect(response?.status()).toBe(200);
  30 | 
  31 |     const customer = await page.evaluate(() => {
  32 |       return (window as any).__OKCMS_PAGE_DATA__?.customer;
  33 |     });
  34 | 
  35 |     expect(customer).not.toBeNull();
> 36 |     expect(customer.email).toBe('e2e@example.com');
     |                     ^ TypeError: Cannot read properties of undefined (reading 'email')
  37 |   });
  38 | });
  39 | 
```