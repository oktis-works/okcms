# Migration Guide

## 2.4.3

Run the normal CMS migration command. This release adds the `content_locks`
table for short-lived edit coordination.

Plugin manifests that declare `admin.sidebar.pages` must export an `adminPages`
map from the admin entrypoint. Plugin builds now fail when the bundle is
missing or does not expose that map.

Production responses include baseline browser security headers. Set
`OKCMS_CSP` when a theme or plugin needs additional trusted origins.

TipTap collaborative editing now binds to the shared Yjs document, and
administrators can disable collaboration from the collaboration page.
