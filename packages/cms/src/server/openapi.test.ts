import { describe, expect, it } from 'vitest';
import { buildOpenApiDocument, openApiRoutes, validateOpenApiDocument } from './openapi';

describe('OpenAPI contract', () => {
  it('publishes the versioned API groups and security schemes', () => {
    const document = buildOpenApiDocument();
    expect(document.openapi).toBe('3.1.0');
    expect(document.paths['/api/v1/content'].get).toBeDefined();
    expect(document.paths['/api/v1/webhooks']).toBeDefined();
    expect(document.components.securitySchemes.cookieAuth).toBeDefined();
    expect(document['x-api-versioning'].current).toBe('v1');
  });

  it('does not expose the removed /api/v1/blocks routes', () => {
    const document = buildOpenApiDocument();
    expect(document.paths['/api/v1/blocks']).toBeUndefined();
    expect(document.paths['/api/v1/blocks/{id}']).toBeUndefined();
    expect(document.paths['/api/v1/blocks/reorder']).toBeUndefined();
    expect(document.components.schemas.BlockRequest).toBeUndefined();
    expect(document.components.schemas.BlockUpdateRequest).toBeUndefined();
    expect(document.components.schemas.BlockReorderRequest).toBeUndefined();
  });

  it('generates every registered operation with Zod-backed request contracts', () => {
    const document = buildOpenApiDocument();
    expect(document['x-zod-generation'].operationCount).toBe(openApiRoutes.length);
    expect(document['x-zod-generation'].schemaCount).toBeGreaterThan(50);
    expect(validateOpenApiDocument(document)).toEqual([]);

    for (const route of openApiRoutes) {
      const operation = document.paths[`/api/v1${route.path}`][route.method];
      expect(operation.summary).not.toMatch(/Access the .* API resource/);
      expect(operation.responses['200']).toBeDefined();
    }
  });
});
