import { describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from './openapi';

describe('OpenAPI contract', () => {
  it('publishes the versioned API groups and security schemes', () => {
    const document = buildOpenApiDocument();
    expect(document.openapi).toBe('3.1.0');
    expect(document.paths['/api/v1/content']).toBeDefined();
    expect(document.paths['/api/v1/webhooks']).toBeDefined();
    expect(document.components.securitySchemes.cookieAuth).toBeDefined();
    expect(document['x-api-versioning'].current).toBe('v1');
  });
});
