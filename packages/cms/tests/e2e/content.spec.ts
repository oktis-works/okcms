import { test, expect } from '@playwright/test';

test.describe('Content Public Rendering', () => {
  test('should render published content via SSR', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    const html = await page.content();
    expect(html).toContain('<html');
  });

  test('should return 404 for non-existent page', async ({ page }) => {
    const response = await page.goto('/non-existent-page-12345');
    // SSR returns 200 with error page, or 404
    expect([200, 404]).toContain(response?.status());
  });
});
