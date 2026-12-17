# Future Plan: Automated Secret Rotation

## Status

Planned. This document describes a future capability only. No automated
rotation is implemented by this plan, and the current manual procedure in
[`SECRETS_ROTATION.md`](./SECRETS_ROTATION.md) remains authoritative.

## Goals

- Rotate production secrets without avoidable downtime.
- Prevent secrets from being committed to source control or exposed in logs.
- Support a controlled overlap period for credentials that sign or validate
  existing requests.
- Provide auditability, monitoring, rollback and emergency revocation.
- Support a secrets manager without coupling the CMS to one vendor.

## Secrets in scope

| Secret | Rotation behavior |
|---|---|
| `JWT_SECRET` | Use a key ring with `kid`; sign new tokens with the active key and accept only non-expired previous keys during overlap. |
| `ADMIN_JWT_SECRET` | Use the same key-ring and overlap model for admin tokens. |
| `CSRF_SECRET` | Support an active and previous verification key during the overlap window. |
| `WEBHOOK_SECRET` | Keep an active and previous verification key so consumers can migrate safely. |
| Storage credentials | Create a new access key, validate it, switch the application, then revoke the old key. |
| SMTP/API credentials | Create and validate the replacement credential before revoking the old one. |

Database passwords and external provider credentials must use provider-specific
rotation APIs where available. Password hashes for CMS users are not rotated by
this mechanism; users must reset passwords through the account-security flow.

## Proposed architecture

### 1. Provider abstraction

Add a server-side secret provider interface:

```ts
interface SecretProvider {
  get(name: string): Promise<string | undefined>;
  put(name: string, value: string, metadata?: Record<string, string>): Promise<void>;
  revoke?(name: string, version: string): Promise<void>;
}
```

Implement adapters for:

- environment variables for development;
- AWS Secrets Manager;
- HashiCorp Vault;
- a future GCP Secret Manager adapter if required.

The CMS must never log secret values or persist them in its application
database.

### 2. Versioned key ring

Signing secrets should be represented internally as versioned keys:

```ts
interface ActiveKey {
  id: string;
  value: string;
  status: 'active' | 'overlap' | 'revoked';
  activatedAt: string;
  expiresAt?: string;
}
```

Each signed token must contain a `kid`. Verification must select the matching
non-revoked key and reject unknown or expired key IDs. New tokens must always
use the active key.

### 3. Rotation state machine

Every rotation should follow these states:

1. `planned` — rotation policy has scheduled the operation.
2. `generated` — a replacement secret was created but is not serving traffic.
3. `validated` — the replacement passed connectivity/signing checks.
4. `active` — new requests use the replacement.
5. `overlap` — the previous secret remains valid for the configured grace period.
6. `revoked` — the previous secret is rejected and disabled at the provider.
7. `failed` — the operation stopped and requires operator action.

The state transition must be idempotent. Re-running a failed step must not
create uncontrolled credentials or revoke the active secret.

### 4. Rotation worker

Add a protected background job, for example `security.rotate-secret`, with:

- per-secret policy and schedule;
- distributed/advisory lock so only one instance rotates a secret;
- dry-run mode;
- retry with backoff;
- timeout and health validation;
- audit event without secret values;
- notification on success, failure and overdue rotation.

The worker must not rotate all credentials in one transaction. Each provider
credential requires its own validation and rollback path.

### 5. Configuration

Add explicit configuration for:

- rotation enabled/disabled;
- default interval;
- overlap duration;
- per-secret overrides;
- emergency revocation mode;
- provider name and secret paths;
- notification destination.

Automatic rotation must be disabled by default until a production secret
provider is configured and validated.

## Zero-downtime strategy

### Token signing keys

- Publish the new key to all instances before using it.
- Ensure every instance has the previous key during overlap.
- Switch the active `kid` atomically through the provider/configuration.
- Wait at least the maximum token lifetime plus clock-skew allowance.
- Revoke the previous key.

### External credentials

- Create the replacement credential with the minimum required permissions.
- Run a non-destructive connectivity check.
- Roll out the replacement to instances using a reload or rolling deployment.
- Verify application health and representative operations.
- Revoke the old credential only after validation succeeds.

## Emergency rotation

Emergency rotation must be manually triggerable by an authorized operator and
must support:

- immediate key revocation;
- forced access-token invalidation;
- CSRF invalidation;
- webhook signing-key replacement;
- storage and email credential replacement;
- a reason, operator identity and audit record.

Emergency rotation may cause active sessions or integrations to require
re-authentication. That trade-off must be explicit in the admin confirmation.

## Security requirements

- Never print secret values, hashes, full URLs containing credentials, or
  provider responses that may contain secrets.
- Restrict rotation permissions to a dedicated administrative capability.
- Require confirmation and an audit reason for manual rotation.
- Use least-privilege provider credentials.
- Encrypt secrets at rest through the provider.
- Validate TLS and provider identity.
- Redact secrets from errors, request logs and job payloads.
- Prevent concurrent rotations for the same secret.
- Do not place secrets in GitHub Actions artifacts, build output or Docker
  image layers.

## Observability

Record only metadata such as:

- secret name;
- provider;
- key ID, never the key value;
- state transition;
- start/end timestamps;
- actor or scheduler;
- result and sanitized error category.

Expose metrics for rotation success, failure, duration and overdue policies.
Alert before expiry and immediately on failed or partially completed rotation.

## Testing plan

Before enabling the feature in production, add tests for:

- provider adapters using mocked secret managers;
- key-ring selection and `kid` validation;
- overlap and expiry behavior;
- idempotent retries;
- concurrent rotation locking;
- rollback after failed connectivity checks;
- emergency revocation;
- log redaction;
- missing provider configuration;
- deployment with old and new keys;
- token invalidation after the overlap period.

The release gate should run a disposable secret-manager emulator or a fully
mocked provider test suite. Production credentials must never be used in CI.

## Rollout plan

1. Add provider abstraction and redaction utilities behind a feature flag.
2. Implement read-only provider health checks.
3. Implement versioned JWT/CSRF key verification without automatic rotation.
4. Add dry-run rotation and audit events.
5. Enable automatic rotation for non-critical integrations in staging.
6. Test rollback and emergency revocation in staging.
7. Enable production rotation one secret family at a time.
8. Review metrics and alerts after every rotation.

## Acceptance criteria

The feature is ready only when:

- rotation succeeds without downtime in staging;
- old tokens remain valid only for the documented overlap period;
- old external credentials are revoked after successful validation;
- failed rotations leave the active credential usable;
- rollback is tested and documented;
- every operation is auditable without exposing values;
- alerts exist for failures and overdue rotations;
- the manual procedure remains available as a break-glass fallback.
