# Deployment

### Quick Deploy (Cloudflare Tunnel)
```bash
# 1. Configure the production environment file.
cp .env.example .env.prod
# Edit .env.prod with production values:
#   APP_URL (public hostname configured in Cloudflare),
#   DATABASE_URL (reachable from the container),
#   JWT_SECRET, ADMIN_JWT_SECRET, CSRF_SECRET,
#   MAIL_TRANSPORT / RESEND_API_KEY.
# The scaffolded .env.example already contains generated JWT/CSRF secrets.

# 2. Provide the tunnel token and deploy.
# A local Dockerfile is used to build the runner image unless --skip-build is set.
# Deploy runs migrations, starts the container with cloudflared, and checks /health.
export CLOUDFLARE_TUNNEL_TOKEN="your-cloudflare-tunnel-token"
bunx okcms deploy

# Or pull an existing image instead of building locally:
bunx okcms deploy --skip-build --version latest
```

The tunnel is created in the Cloudflare Zero Trust dashboard; the public hostname is
also defined there. `okcms deploy` reads `APP_URL` from `.env.prod` and prints it as the
public URL. It does not create a `trycloudflare.com` hostname.

### Docker
```bash
# Build the production runner stage from this repository
docker build --target runner -t okcms:latest .

# Run with the production env file and persistent storage/logs
docker run -d --name okcms \
  -p 3000:3000 \
  --env-file .env.prod \
  -v "$PWD/storage:/app/storage" \
  -v "$PWD/logs:/app/logs" \
  --restart unless-stopped \
  okcms:latest
```

### Docker Compose (Production)
The repository includes [`docker-compose.prod.yml`](docker-compose.prod.yml) with the
`cms` service (built from the `runner` Docker stage), PostgreSQL 16, Redis 7,
healthchecks, and persistent volumes for database data, uploaded storage, and logs.

```bash
# .env.prod is loaded by the cms service.
# Set POSTGRES_PASSWORD in the shell or in a .env file next to the Compose file,
# and make DATABASE_URL in .env.prod use the same password and host `postgres`, e.g.:
#   DATABASE_URL=postgresql://cms:change-me@postgres:5432/okcms

POSTGRES_PASSWORD=change-me docker compose -f docker-compose.prod.yml up -d --build
```

### CI/CD Pipeline
- **Pull requests to `main`** (`.github/workflows/ci.yml`): runs typecheck, lint,
  sync-docs check, sync-version check, scaffold placeholder validation, tests,
  coverage gate, build, and admin bundle analysis. Separate jobs run a vlt security
  audit, an npm publish dry-run for both packages, and the mandatory release
  verification gate (`scripts/verify-release.sh`, which scaffolds a project and
  verifies migrations, seed, translation catalogs, and `/health` with `dev:all`).
- **Push to `main`** (`.github/workflows/publish.yml`): synchronizes versions, builds,
  runs dry-runs, publishes `@oktis-works/okcms` and `create-okcms` using npm OIDC
  trusted publishing with provenance, and creates a GitHub Release `v<version>`.
- There is no deployment workflow in the repository; production deployment is run
  explicitly with `okcms deploy` or Docker/Compose.

