import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken, getTokenExpiry, isTokenExpiringSoon } from './jwt';

// Mock jose module
vi.mock('jose', () => {
  const mockSignJWT = vi.fn().mockImplementation(() => ({
    setProtectedHeader: vi.fn().mockReturnThis(),
    setIssuedAt: vi.fn().mockReturnThis(),
    setExpirationTime: vi.fn().mockReturnThis(),
    sign: vi.fn().mockResolvedValue('mock.access.token'),
  }));

  const mockJwtVerify = vi.fn();

  return {
    SignJWT: vi.fn().mockImplementation(() => ({
      setProtectedHeader: vi.fn().mockReturnThis(),
      setIssuedAt: vi.fn().mockReturnThis(),
      setExpirationTime: vi.fn().mockReturnThis(),
      sign: vi.fn().mockResolvedValue('mock.access.token'),
    })),
    jwtVerify: mockJwtVerify,
  };
});

describe('JWT Utilities', () => {
  const testPayload = {
    sub: 'user-id',
    email: 'test@okcms.local',
    roles: ['admin'],
    permissions: ['content:read', 'content:write'],
  };

  let mockJwtVerify: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    const jose = await import('jose');
    // Reset the mock
    jose.jwtVerify.mockReset();
  });

  describe('signAccessToken', () => {
    it('should sign access token with correct payload', async () => {
      const token = await signAccessToken(testPayload);
      expect(token).toBe('mock.access.token');
    });
  });

  describe('signRefreshToken', () => {
    it('should sign refresh token with correct payload', async () => {
      const token = await signRefreshToken(testPayload);
      expect(token).toBe('mock.access.token'); // Uses same mock
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify valid access token', async () => {
      const jose = await import('jose');
      jose.jwtVerify.mockResolvedValueOnce({
        payload: {
          sub: 'user-id',
          email: 'test@okcms.local',
          roles: ['admin'],
          permissions: ['*:*'],
          type: 'access',
        },
      });

      const result = await verifyAccessToken('valid.access.token');
      expect(result).toEqual({
        sub: 'user-id',
        email: 'test@okcms.local',
        roles: ['admin'],
        permissions: ['*:*'],
        type: 'access',
      });
    });

    it('should return null for invalid token', async () => {
      const jose = await import('jose');
      jose.jwtVerify.mockRejectedValueOnce(new Error('Invalid token'));

      const result = await verifyAccessToken('invalid.token');
      expect(result).toBeNull();
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify valid refresh token', async () => {
      const jose = await import('jose');
      jose.jwtVerify.mockResolvedValueOnce({
        payload: {
          sub: 'user-id',
          email: 'test@okcms.local',
          roles: ['admin'],
          permissions: ['*:*'],
          type: 'refresh',
        },
      });

      const result = await verifyRefreshToken('valid.refresh.token');
      expect(result).toEqual({
        sub: 'user-id',
        email: 'test@okcms.local',
        roles: ['admin'],
        permissions: ['*:*'],
        type: 'refresh',
      });
    });

    it('should return null for invalid token', async () => {
      const jose = await import('jose');
      jose.jwtVerify.mockRejectedValueOnce(new Error('Invalid token'));

      const result = await verifyRefreshToken('invalid.token');
      expect(result).toBeNull();
    });
  });

  describe('getTokenExpiry', () => {
    it('should return expiry timestamp for valid JWT', () => {
      const futureTime = Math.floor(Date.now() / 1000) + 3600;
      const token = `header.${btoa(JSON.stringify({ exp: futureTime }))}.signature`;

      const expiry = getTokenExpiry(token);
      expect(expiry).toBe(futureTime * 1000);
    });

    it('should return null for invalid JWT', () => {
      expect(getTokenExpiry('invalid')).toBeNull();
      expect(getTokenExpiry('header.payload')).toBeNull();
    });
  });

  describe('isTokenExpiringSoon', () => {
    it('should return true for token expiring within buffer', () => {
      const nearFuture = Date.now() + 2 * 60 * 1000; // 2 minutes
      const token = `header.${btoa(JSON.stringify({ exp: Math.floor(nearFuture / 1000) }))}.signature`;

      expect(isTokenExpiringSoon(token, 5 * 60 * 1000)).toBe(true);
    });

    it('should return false for token expiring after buffer', () => {
      const farFuture = Date.now() + 60 * 60 * 1000; // 1 hour
      const token = `header.${btoa(JSON.stringify({ exp: Math.floor(farFuture / 1000) }))}.signature`;

      expect(isTokenExpiringSoon(token, 5 * 60 * 1000)).toBe(false);
    });

    it('should return true for invalid token', () => {
      expect(isTokenExpiringSoon('invalid')).toBe(true);
    });
  });
});