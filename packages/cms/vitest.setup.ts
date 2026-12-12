import { afterAll, vi } from 'vitest';
import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Mock environment variables for testing
vi.stubEnv('NODE_ENV', 'test');
vi.stubEnv('DATABASE_URL', 'postgresql://postgres:postgres@localhost:5432/okcms_test');
vi.stubEnv('JWT_SECRET', 'test-secret-key-for-testing-only');
vi.stubEnv('ADMIN_JWT_SECRET', 'test-admin-secret-key-for-testing-only');
vi.stubEnv('APP_URL', 'http://localhost:3000');
vi.stubEnv('OKCMS_DEBUG', 'true');
vi.stubEnv('OKCMS_LOG_LEVEL', 'error');

// Mock external services
vi.mock('argon2', () => {
  const mock = {
    argon2id: 2,
    hash: vi.fn().mockResolvedValue('$argon2id$v=19$m=65536,t=3,p=1$test$test'),
    verify: vi.fn().mockResolvedValue(true),
  };
  return { default: mock, ...mock };
});

vi.mock('bcryptjs', () => {
  const mock = {
    hash: vi.fn().mockResolvedValue('$2a$12$testhashedpassword'),
    compare: vi.fn().mockResolvedValue(true),
  };
  return { default: mock, ...mock };
});

// Create a proper SignJWT mock constructor
function createSignJWTMock() {
  const instance = {
    setProtectedHeader: vi.fn().mockReturnThis(),
    setIssuedAt: vi.fn().mockReturnThis(),
    setExpirationTime: vi.fn().mockReturnThis(),
    sign: vi.fn().mockResolvedValue('mock.jwt.token'),
  };
  // Use a class to make it constructable with `new`
  class SignJWTMock {
    constructor() {
      return instance;
    }
  }
  // Add static methods if needed
  return SignJWTMock;
}

vi.mock('jose', () => ({
  SignJWT: createSignJWTMock(),
  jwtVerify: vi.fn().mockResolvedValue({
    payload: {
      sub: 'test-user-id',
      email: 'test@okcms.local',
      roles: ['admin'],
      permissions: ['*:*'],
      type: 'access',
    },
  }),
}));

// Global test utilities
global.testUtils = {
  createMockUser: (overrides = {}) => ({
    id: 'test-user-id',
    email: 'test@okcms.local',
    name: 'Test User',
    avatarUrl: null,
    status: 'ACTIVE',
    locale: 'pt-BR',
    timezone: 'UTC',
    roles: ['admin'],
    permissions: ['*:*'],
    ...overrides,
  }),

  createMockContent: (overrides = {}) => ({
    id: 'test-content-id',
    contentTypeId: 'test-content-type-id',
    authorId: 'test-user-id',
    title: 'Test Content',
    slug: 'test-content',
    excerpt: 'Test excerpt',
    body: {},
    status: 'PUBLISHED',
    seo: {},
    featuredImageId: null,
    publishedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    locale: 'pt-BR',
    ...overrides,
  }),

  createMockRequest: (overrides = {}) => ({
    method: 'GET',
    url: 'http://localhost:3000/api/v1/test',
    headers: new Headers({
      'content-type': 'application/json',
      ...overrides.headers,
    }),
    json: vi.fn().mockResolvedValue(overrides.body || {}),
    text: vi.fn().mockResolvedValue(JSON.stringify(overrides.body || {})),
    ...overrides,
  }),

  createMockResponse: () => {
    const headers = new Headers();
    return {
      status: 200,
      headers,
      json: vi.fn().mockImplementation((data) => ({ status: 200, headers, data })),
      text: vi.fn().mockResolvedValue('OK'),
      redirect: vi.fn(),
    };
  },
};

// Cleanup after all tests
afterAll(() => {
  vi.unstubAllEnvs();
});