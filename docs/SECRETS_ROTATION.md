# Secret Rotation — OkCMS

> Automated rotation is planned for the future. See
> [`FUTURE_SECRET_ROTATION_PLAN.md`](./FUTURE_SECRET_ROTATION_PLAN.md) for the
> proposed architecture, rollout and acceptance criteria. Until that work is
> implemented, follow the manual procedure below.

## Secrets that must be rotated periodically

| Variable | Usage | When to rotate |
|----------|-------|----------------|
| `JWT_SECRET` | Access token signing | Every 90 days, or immediately upon suspected leak |
| `ADMIN_JWT_SECRET` | Admin token signing | Every 90 days |
| `CSRF_SECRET` | CSRF protection key | Every 90 days |
| `WEBHOOK_SECRET` | Webhook signing | Every 90 days |
| `S3_SECRET_ACCESS_KEY` / `R2_SECRET_ACCESS_KEY` / storage credentials | Bucket access | Every 90 days |
| `SMTP_PASS` / `RESEND_API_KEY` | Email sending | Every 90 days |

## Rotation procedure

1. Generate a new value (e.g., `openssl rand -base64 32`).
2. Add the new value to `.env` with a version suffix (e.g., `JWT_SECRET_V2`).
3. Deploy with both versions present (old and new).
4. The server accepts tokens signed with any active version during the overlap window.
5. After confirming no client depends on the old version, remove it and keep only the current one.
6. Never commit secrets to git. Use `.env` (not versioned) or a secrets manager (AWS Secrets Manager, GCP Secret Manager, Vault, etc.).

## In production

The server refuses to start without `JWT_SECRET`, `CSRF_SECRET` and `WEBHOOK_SECRET` defined with non-default values. Values like `generate-with-openssl-rand-base64-32` are development placeholders only.
