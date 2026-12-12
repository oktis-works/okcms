import { test, expect } from '@playwright/test';

test.describe('Media Library', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/login');
    await page.fill('input[type="email"]', 'admin@okcms.local');
    await page.fill('input[type="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/admin/);
  });

  test.describe('Media List', () => {
    test('should display media library', async ({ page }) => {
      await page.goto('/admin/media');
      await expect(page.locator('h1')).toContainText('Biblioteca de Mídia');
      await expect(page.locator('label:has-text("Adicionar Arquivos")')).toBeVisible();
    });

    test('should filter media by type', async ({ page }) => {
      await page.goto('/admin/media');
      await page.selectOption('select[placeholder="Tipo de arquivo"]', 'image/');
      await expect(page).toHaveURL(/mimeType=image/);
    });

    test('should search media', async ({ page }) => {
      await page.goto('/admin/media');
      await page.fill('input[placeholder="Buscar arquivos..."]', 'test');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/search=test/);
    });

    test('should switch between grid and list view', async ({ page }) => {
      await page.goto('/admin/media');
      
      // Click grid view
      await page.click('button[aria-label="Grade"]:not(.bg-primary)');
      await expect(page.locator('.grid')).toBeVisible();

      // Click list view
      await page.click('button[aria-label="Lista"]:not(.bg-primary)');
      await expect(page.locator('table')).toBeVisible();
    });
  });

  test.describe('Upload Media', () => {
    test('should upload image', async ({ page }) => {
      await page.goto('/admin/media');
      
      // Create a test file
      const filePath = 'test-image.png';
      
      // Upload via file input
      const fileInput = page.locator('input[type="file"]');
      await fileInput.setInputFiles({
        name: 'test-image.png',
        mimeType: 'image/png',
        buffer: Buffer.from('fake-image-data'),
      });

      // Wait for upload to complete
      await expect(page.locator('.toast-success, .alert-success')).toContainText(/upload.*concluído|upload.*complete/i);
    });

    test('should upload multiple files', async ({ page }) => {
      await page.goto('/admin/media');
      
      const fileInput = page.locator('input[type="file"]');
      await fileInput.setInputFiles([
        { name: 'image1.png', mimeType: 'image/png', buffer: Buffer.from('fake1') },
        { name: 'image2.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('fake2') },
      ]);

      await expect(page.locator('.toast-success')).toContainText(/upload.*concluído|upload.*complete/i);
    });
  });

  test.describe('Media Actions', () => {
    test('should copy media URL', async ({ page }) => {
      await page.goto('/admin/media');
      
      // Wait for media to load
      await page.waitForSelector('tbody tr');
      
      const firstRow = page.locator('tbody tr').first();
      await firstRow.hover();
      await firstRow.locator('button[aria-label*="Copiar"], button:has-text("Copiar")').click();
      
      await expect(page.locator('.toast-success')).toContainText(/copiado|copied/i);
    });

    test('should download media', async ({ page }) => {
      await page.goto('/admin/media');
      await page.waitForSelector('tbody tr');
      
      const firstRow = page.locator('tbody tr').first();
      await firstRow.hover();
      await firstRow.locator('button[aria-label*="Baixar"], button:has-text("Baixar")').click();
      
      // Download should start
      const downloadPromise = page.waitForEvent('download');
      await firstRow.locator('button[aria-label*="Baixar"]').click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toBeTruthy();
    });

    test('should delete media', async ({ page }) => {
      await page.goto('/admin/media');
      await page.waitForSelector('tbody tr');
      
      const firstRow = page.locator('tbody tr').first();
      await firstRow.hover();
      await firstRow.locator('button[aria-label*="Excluir"], button:has-text("Excluir")').click();
      
      // Confirm deletion
      await page.click('button:has-text("Confirmar"), button:has-text("Excluir"):not([aria-label])');
      
      await expect(page.locator('.toast-success')).toContainText(/excluído|deleted/i);
    });
  });
});