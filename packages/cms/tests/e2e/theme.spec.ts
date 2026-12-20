import { test, expect } from '@playwright/test';
import { registerAndInjectCookies } from './helpers/auth-helper';

test.describe.serial('Theme SSR Rendering', () => {
  test('should render home page with active theme', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    const html = await page.content();
    expect(html).toContain('<html');
    expect(html).toContain('<head>');
    expect(html).toContain('<body>');
  });

  test('should render page with theme layout', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    const title = await page.title();
    expect(title.length).toBeGreaterThan(0);
  });

  test('should include customer in pageData when authenticated', async ({ page, request }) => {
    // Register via API and inject session cookies into the browser context
    const email = `e2e-${Date.now()}@example.com`;
    await registerAndInjectCookies(request, page, {
      email,
      password: 'securepassword123',
      name: 'E2E Customer',
    });

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    const customer = await page.evaluate(() => {
      return (window as any).__OKCMS_PAGE_DATA__?.customer;
    });

    expect(customer).not.toBeNull();
    expect(customer.email).toBe(email);
  });
});
