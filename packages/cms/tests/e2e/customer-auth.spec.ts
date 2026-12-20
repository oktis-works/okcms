import { test, expect } from '@playwright/test';
import { loginAndInjectCookies } from './helpers/auth-helper';

test.describe.serial('Customer Auth (via plugin)', () => {
  const email = `customer-${Date.now()}@example.com`;

  test('should register a new customer', async ({ request }) => {
    const response = await request.post('/customer/register', {
      data: { email, password: 'securepassword123', name: 'Test Customer' },
    });
    expect([200, 201]).toContain(response.status());
  });

  test('should login a customer', async ({ page, request }) => {
    const response = await loginAndInjectCookies(request, page, {
      email,
      password: 'securepassword123',
    });
    expect(response.status()).toBe(200);

    await page.goto('/');
    const customer = await page.evaluate(() => {
      return (window as any).__OKCMS_PAGE_DATA__?.customer;
    });
    expect(customer).not.toBeNull();
    expect(customer.email).toBe(email);
    expect(customer.roles).toContain('customer');
  });

  test('should refresh customer token', async ({ page, request }) => {
    // Ensure session cookies are present
    await loginAndInjectCookies(request, page, {
      email,
      password: 'securepassword123',
    });

    const response = await page.request.post('/customer/refresh');
    expect(response.status()).toBe(200);
  });

  test('should logout a customer', async ({ page, request }) => {
    await loginAndInjectCookies(request, page, {
      email,
      password: 'securepassword123',
    });

    const response = await page.request.post('/customer/logout');
    expect(response.status()).toBe(200);
  });

  test('should request password reset', async ({ request }) => {
    const response = await request.post('/customer/forgot-password', {
      data: { email },
    });
    expect(response.status()).toBe(200);
  });
});
