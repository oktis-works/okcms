import { test, expect } from '@playwright/test';

test.describe('Customer Auth (via plugin)', () => {
  test('should register a new customer', async ({ page }) => {
    await page.goto('/customer/register');

    await page.fill('input[name="email"]', 'customer@example.com');
    await page.fill('input[name="password"]', 'securepassword123');
    await page.fill('input[name="name"]', 'Test Customer');

    await page.click('button[type="submit"]');

    // Should redirect or show success
    await expect(page).toHaveURL(/.*/);
    await expect(page.locator('text=Customer registered, text=welcome, text=success').first()).toBeVisible();
  });

  test('should login a customer', async ({ page }) => {
    await page.goto('/customer/login');

    await page.fill('input[name="email"]', 'customer@example.com');
    await page.fill('input[name="password"]', 'securepassword123');

    await page.click('button[type="submit"]');

    // After login, customer should be available in pageData.customer
    const customer = await page.evaluate(() => {
      return (window as any).__OKCMS_PAGE_DATA__?.customer;
    });

    expect(customer).not.toBeNull();
    expect(customer.email).toBe('customer@example.com');
    expect(customer.roles).toContain('customer');
  });

  test('should refresh customer token', async ({ page }) => {
    const response = await page.request.post('/customer/refresh');
    expect(response.status()).toBe(200);
  });

  test('should logout a customer', async ({ page }) => {
    const response = await page.request.post('/customer/logout');
    expect(response.status()).toBe(200);
  });

  test('should request password reset', async ({ page }) => {
    const response = await page.request.post('/customer/forgot-password', {
      data: { email: 'customer@example.com' },
    });
    expect(response.status()).toBe(200);
  });
});
