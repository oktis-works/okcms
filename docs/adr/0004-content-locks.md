# ADR 0004: Content Edit Locks

## Status

Accepted

## Decision

Editing a persisted content item acquires a short-lived database-backed lock.
The lock is renewed by the editor and released on unmount. Updates from a
different user are rejected while the lock is active. Expired locks can be
reclaimed.

Locks are advisory coordination; authorization remains enforced independently
by the content permission middleware.
