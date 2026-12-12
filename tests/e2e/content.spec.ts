import { test, expect } from '@playwright/test';

test.describe('Content Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/admin/login');
    await page.fill('input[type="email"]', 'admin@okcms.local');
    await page.fill('input[type="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/admin/);
  });

  test.describe('Content List', () => {
    test('should display content list page', async ({ page }) => {
      await page.goto('/admin/content');
      await expect(page.locator('h1')).toContainText('Conteúdo');
      await expect(page.locator('a:has-text("Adicionar Novo")')).toBeVisible();
    });

    test('should filter content by status', async ({ page }) => {
      await page.goto('/admin/content');
      await page.selectOption('select[name="status"]', 'PUBLISHED');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/status=PUBLISHED/);
    });

    test('should search content', async ({ page }) => {
      await page.goto('/admin/content');
      await page.fill('input[placeholder*="Buscar"]', 'test');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/search=test/);
    });
  });

  test.describe('Create Content', () => {
    test('should create new post', async ({ page }) => {
      await page.goto('/admin/content');
      await page.click('a:has-text("Adicionar Novo")');

      // Select content type if prompted
      if (await page.locator('select[name="contentTypeId"]').isVisible()) {
        await page.selectOption('select[name="contentTypeId"]', 'post');
      }

      await page.fill('input[name="title"]', 'Test Post E2E');
      await page.fill('textarea[name="excerpt"]', 'This is a test post created by E2E test');
      
      // Fill SEO fields
      await page.fill('input[name="seo.title"]', 'Test Post E2E - SEO Title');
      await page.fill('textarea[name="seo.description"]', 'SEO description for test post');

      // Publish
      await page.click('button:has-text("Publicar")');

      // Should redirect to content list with success message
      await expect(page.locator('.toast-success, .alert-success, [role="alert"]')).toContainText(/criado|created/i);
    });

    test('should create new page', async ({ page }) => {
      await page.goto('/admin/content/create?typeId=page');
      
      await page.fill('input[name="title"]', 'About Us E2E');
      await page.fill('textarea[name="excerpt"]', 'About page created by E2E test');
      
      await page.click('button:has-text("Salvar")');
      
      await expect(page.locator('.toast-success, .alert-success, [role="alert"]')).toContainText(/criado|created|salvo|saved/i);
    });
  });

  test.describe('Edit Content', () => {
    test('should edit existing content', async ({ page }) => {
      // First create a content to edit
      await page.goto('/admin/content');
      await page.click('a:has-text("Adicionar Novo")');
      await page.fill('input[name="title"]', 'Content to Edit');
      await page.click('button:has-text("Salvar")');
      await expect(page.locator('.toast-success')).toBeVisible();

      // Go back to list and edit
      await page.goto('/admin/content');
      const firstRow = page.locator('tbody tr').first();
      await firstRow.locator('button[aria-label*="Editar"], button:has-text("Editar")').click();

      await page.fill('input[name="title"]', 'Content Updated E2E');
      await page.click('button:has-text("Salvar")');

      await expect(page.locator('.toast-success, .alert-success')).toContainText(/atualizado|updated/i);
    });
  });

  test.describe('Publish/Unpublish', () => {
    test('should publish draft content', async ({ page }) => {
      await page.goto('/admin/content');
      await page.click('a:has-text("Adicionar Novo")');
      await page.fill('input[name="title"]', 'Draft to Publish');
      await page.click('button:has-text("Salvar")');
      await expect(page.locator('.toast-success')).toBeVisible();

      await page.goto('/admin/content');
      const firstRow = page.locator('tbody tr').first();
      await firstRow.locator('button[aria-label*="Publicar"], button:has-text("Publicar")').click();

      await expect(page.locator('.toast-success')).toContainText(/publicado|published/i);
    });

    test('should unpublish published content', async ({ page }) => {
      // First create and publish
      await page.goto('/admin/content');
      await page.click('a:has-text("Adicionar Novo")');
      await page.fill('input[name="title"]', 'Content to Unpublish');
      await page.click('button:has-text("Publicar")');
      await expect(page.locator('.toast-success')).toBeVisible();

      // Unpublish
      await page.goto('/admin/content');
      const firstRow = page.locator('tbody tr').first();
      await firstRow.locator('button[aria-label*="Despublicar"], button:has-text("Despublicar")').click();

      await expect(page.locator('.toast-success')).toContainText(/despublicado|unpublished/i);
    });
  });

  test.describe('Delete Content', () => {
    test('should move content to trash', async ({ page }) => {
      await page.goto('/admin/content');
      await page.click('a:has-text("Adicionar Novo")');
      await page.fill('input[name="title"]', 'Content to Delete');
      await page.click('button:has-text("Salvar")');
      await expect(page.locator('.toast-success')).toBeVisible();

      await page.goto('/admin/content');
      const firstRow = page.locator('tbody tr').first();
      await firstRow.locator('button[aria-label*="Excluir"], button:has-text("Excluir")').click();

      // Confirm deletion
      await page.click('button:has-text("Confirmar"), button:has-text("Excluir")');

      await expect(page.locator('.toast-success')).toContainText(/excluído|deleted|lixeira|trashed/i);
    });
  });
});