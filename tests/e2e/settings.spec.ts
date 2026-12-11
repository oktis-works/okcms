import { test, expect } from '@playwright/test';

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/login');
    await page.fill('input[type="email"]', 'admin@okcms.local');
    await page.fill('input[type="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/admin/);
  });

  test.describe('General Settings', () => {
    test('should display general settings tab', async ({ page }) => {
      await page.goto('/admin/settings');
      await expect(page.locator('h1')).toContainText('Configurações');
      
      // Check tabs
      await expect(page.locator('button:has-text("Geral")')).toBeVisible();
      await expect(page.locator('button:has-text("Leitura")')).toBeVisible();
      await expect(page.locator('button:has-text("Escrita")')).toBeVisible();
      await expect(page.locator('button:has-text("Mídia")')).toBeVisible();
      await expect(page.locator('button:has-text("Idiomas")')).toBeVisible();
      await expect(page.locator('button:has-text("SEO")')).toBeVisible();
      await expect(page.locator('button:has-text("Segurança")')).toBeVisible();
    });

    test('should update site title', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Geral")');
      
      await page.fill('input[name="site_title"]', 'E2E Test Site');
      await page.fill('input[name="site_tagline"]', 'Test tagline for E2E');
      await page.fill('input[name="site_url"]', 'http://localhost:3000');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toContainText(/salvo|saved/i);
    });

    test('should update timezone and date format', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Geral")');
      
      await page.selectOption('select[name="timezone"]', 'America/Sao_Paulo');
      await page.selectOption('select[name="date_format"]', 'DD/MM/YYYY');
      await page.selectOption('select[name="time_format"]', 'HH:mm');
      await page.fill('input[name="posts_per_page"]', '15');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toContainText(/salvo|saved/i);
    });
  });

  test.describe('Reading Settings', () => {
    test('should configure home page', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Leitura")');
      
      // Select home page (if options available)
      await page.selectOption('select[name="home_page_id"]', { index: 1 });
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toBeVisible();
    });

    test('should configure feed settings', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Leitura")');
      
      await page.fill('input[name="posts_per_page_feed"]', '20');
      await page.check('input[name="full_feed"]');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toBeVisible();
    });
  });

  test.describe('Writing Settings', () => {
    test('should configure default editor', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Escrita")');
      
      await page.selectOption('select[name="default_editor"]', 'tipTap');
      
      await page.check('input[name="auto_save"]');
      await page.check('input[name="revisions"]');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toBeVisible();
    });
  });

  test.describe('Media Settings', () => {
    test('should configure storage driver', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Mídia")');
      
      await page.selectOption('select[name="media_driver"]', 'local');
      await page.fill('input[name="max_file_size"]', '100');
      
      await page.check('input[name="image_optimization"]');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toBeVisible();
    });
  });

  test.describe('i18n Settings', () => {
    test('should configure default locale', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Idiomas")');
      
      await page.selectOption('select[name="default_locale"]', 'en');
      await page.check('input[value="pt-BR"]');
      await page.check('input[value="en"]');
      await page.check('input[value="es-ES"]');
      
      await page.check('input[name="locale_in_url"]');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toBeVisible();
    });
  });

  test.describe('SEO Settings', () => {
    test('should configure SEO settings', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("SEO")');
      
      await page.check('input[name="seo_enabled"]');
      await page.check('input[name="locale_in_url_seo"]');
      
      await page.selectOption('select[name="default_changefreq"]', 'daily');
      await page.fill('input[name="default_priority"]', '0.8');
      
      await page.check('input[name="ping_search_engines"]');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toBeVisible();
    });
  });

  test.describe('Security Settings', () => {
    test('should configure security settings', async ({ page }) => {
      await page.goto('/admin/settings');
      await page.click('button:has-text("Segurança")');
      
      await page.uncheck('input[name="two_factor"]');
      await page.check('input[name="login_notifications"]');
      await page.fill('input[name="session_timeout"]', '120');
      
      await page.click('button:has-text("Salvar Alterações")');
      await expect(page.locator('.toast-success')).toBeVisible();
    });
  });
});