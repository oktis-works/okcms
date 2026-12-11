import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { StorageService, LocalStorageDriver, type FileInfo } from './storage';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { tmpdir } from 'os';

describe('Storage Service', () => {
  let storageService: StorageService;
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `okcms-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(testDir, { recursive: true });

    storageService = new StorageService();
    storageService.registerDriver('local', new LocalStorageDriver({
      path: testDir,
      url: '/storage',
    }));
    storageService.setDefaultDriver('local');
  });

  afterEach(async () => {
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  describe('LocalStorageDriver', () => {
    it('should put and get file', async () => {
      const driver = new LocalStorageDriver({
        path: testDir,
        url: '/storage',
      });

      const content = Buffer.from('test content');
      const result = await driver.put('test.txt', content, { contentType: 'text/plain' });

      expect(result.success).toBe(true);
      expect(result.key).toBe('test.txt');
      expect(result.size).toBe(content.length);
      expect(result.url).toBe('/storage/test.txt');
      expect(result.driver).toBe('local');

      // Verify file exists
      const exists = await driver.exists('test.txt');
      expect(exists).toBe(true);

      // Get file
      const stream = await driver.get('test.txt');
      expect(stream).toBeDefined();
    });

    it('should delete file', async () => {
      const driver = new LocalStorageDriver({
        path: testDir,
        url: '/storage',
      });

      await driver.put('delete-test.txt', Buffer.from('delete me'), { contentType: 'text/plain' });
      await driver.delete('delete-test.txt');

      const exists = await driver.exists('delete-test.txt');
      expect(exists).toBe(false);
    });

    it('should generate correct URL', async () => {
      const driver = new LocalStorageDriver({
        path: testDir,
        url: 'https://cdn.example.com',
      });

      const url = driver.url('image.jpg');
      expect(url).toBe('https://cdn.example.com/image.jpg');
    });

    it('should list files', async () => {
      const driver = new LocalStorageDriver({
        path: testDir,
        url: '/storage',
      });

      await driver.put('file1.txt', Buffer.from('file 1'));
      await driver.put('file2.txt', Buffer.from('file 2'));

      const files: FileInfo[] = [];
      for await (const file of driver.list('')) {
        files.push(file);
      }

      expect(files.length).toBeGreaterThanOrEqual(2);
      const keys = files.map(f => f.key);
      expect(keys).toContain('file1.txt');
      expect(keys).toContain('file2.txt');
    });
  });

  describe('StorageService', () => {
    let storageService: StorageService;

    beforeEach(() => {
      storageService = new StorageService();
      storageService.registerDriver('local', new LocalStorageDriver({
        path: testDir,
        url: '/storage',
      }));
      storageService.setDefaultDriver('local');
    });

    it('should put file using default driver', async () => {
      const result = await storageService.put({
        key: 'service-test.txt',
        stream: Buffer.from('service content'),
      });
      expect(result.success).toBe(true);
      expect(result.driver).toBe('local');
    });

    it('should use fallback driver on failure', async () => {
      // Register a failing driver
      class FailingDriver {
        async put() {
          return { success: false, key: '', url: '', size: 0, driver: 'failing', error: 'Failed' };
        }
        async get() { return null; }
        async delete() {}
        async exists() { return false; }
        url(key: string) { return `/fallback/${key}`; }
        async *list() { yield* []; }
      }

      storageService.registerDriver('failing', new FailingDriver() as any);
      storageService.setFallbackOrder(['failing', 'local']);

      const result = await storageService.put({
        key: 'fallback-test.txt',
        stream: Buffer.from('fallback content'),
      });
      expect(result.success).toBe(true);
      expect(result.driver).toBe('local');
    });

    it('should delete file', async () => {
      await storageService.put({
        key: 'delete-service.txt',
        stream: Buffer.from('delete me'),
      });
      await storageService.delete('delete-service.txt');

      const exists = await storageService.exists('delete-service.txt');
      expect(exists).toBe(false);
    });

    it('should get file URL', async () => {
      await storageService.put({
        key: 'url-test.txt',
        stream: Buffer.from('url test'),
      });
      const url = storageService.url('url-test.txt');
      expect(url).toBe('/storage/url-test.txt');
    });

    it('should list files', async () => {
      await storageService.put({
        key: 'list1.txt',
        stream: Buffer.from('1'),
      });
      await storageService.put({
        key: 'list2.txt',
        stream: Buffer.from('2'),
      });

      const files: FileInfo[] = [];
      for await (const file of storageService.list('')) {
        files.push(file);
      }

      expect(files.length).toBeGreaterThanOrEqual(2);
    });
  });
});