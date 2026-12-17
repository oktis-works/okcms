# ADR 0003: Content Collaboration

## Status

Accepted

## Decision

TipTap editors use a shared Yjs document and a Bun WebSocket provider. The
collaboration feature is controlled by an administrator setting and requires
content write permission. The server persists documents and exposes session
administration through the collaboration API.

The block editor is not implicitly collaborative; each editor must explicitly
bind its document to the collaboration extension before claiming real-time
editing support.
