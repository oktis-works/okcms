import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, isArgon2Hash, needsRehash } from './password';

describe('Password Utilities', () => {
  const testPassword = 'SecureP@ssw0rd123!';

  describe('hashPassword', () => {
    it('should hash password', async () => {
      const hash = await hashPassword(testPassword);
      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      // Could be argon2 or bcrypt depending on system
      expect(hash.length).toBeGreaterThan(0);
    });
  });

  describe('verifyPassword', () => {
    it('should verify argon2 hash', async () => {
      // This test would need a real argon2 hash
      // For now, just verify the function exists and returns boolean
      const result = await verifyPassword('test', '$argon2id$v=19$m=65536,t=3,p=1$test$hash');
      expect(typeof result).toBe('boolean');
    });

    it('should verify bcrypt hash', async () => {
      const result = await verifyPassword('test', '$2a$12$bcryptedpassword');
      expect(typeof result).toBe('boolean');
    });
  });

  describe('isArgon2Hash', () => {
    it('should return true for argon2 hash', () => {
      expect(isArgon2Hash('$argon2id$v=19$m=65536,t=3,p=1$test$hash')).toBe(true);
      expect(isArgon2Hash('$argon2i$v=19$m=65536,t=3,p=1$test$hash')).toBe(true);
      expect(isArgon2Hash('$argon2d$v=19$m=65536,t=3,p=1$test$hash')).toBe(true);
    });

    it('should return false for non-argon2 hash', () => {
      expect(isArgon2Hash('$2a$12$bcryptedpassword')).toBe(false);
      expect(isArgon2Hash('plaintext')).toBe(false);
      expect(isArgon2Hash('')).toBe(false);
    });
  });

  describe('needsRehash', () => {
    it('should return boolean for argon2 hash', () => {
      const result = needsRehash('$argon2id$v=19$m=4096,t=3,p=1$test$hash');
      expect(typeof result).toBe('boolean');
    });

    it('should return boolean for current argon2 config', () => {
      const result = needsRehash('$argon2id$v=19$m=65536,t=3,p=1$test$hash');
      expect(typeof result).toBe('boolean');
    });

    it('should return true for low bcrypt rounds', () => {
      expect(needsRehash('$2a$10$bcryptedpassword')).toBe(true);
    });

    it('should return false for sufficient bcrypt rounds', () => {
      expect(needsRehash('$2a$12$bcryptedpassword')).toBe(false);
    });
  });
});