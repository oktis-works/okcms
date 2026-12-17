# ADR 0005: Versioned REST Contract

## Decision

OkCMS exposes its current REST contract under `/api/v1`. The OpenAPI document is served at `/api/openapi.json`. A breaking contract receives a new `/api/vN` prefix; additive fields and endpoints remain in the current version.

## Consequences

Clients can pin a major API prefix while operators inspect the machine-readable contract. The server applies private no-store caching to API GET responses by default, with `OKCMS_API_CACHE_SECONDS` available for deployments that explicitly accept private response caching.
