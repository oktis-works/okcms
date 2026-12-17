# ADR 0002: Preview Tokens and SSR

## Status

Accepted

## Decision

Preview requests are authorized by a short-lived preview token. The SSR route
validates the token, passes it to page-data resolution, and renders the active
theme with draft-aware content. Preview responses identify preview mode through
response headers.

The admin draft-mode context is a client-side convenience and is not the
authorization mechanism for public preview requests.
