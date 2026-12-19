# Future Plan: Distributed Tracing with OpenTelemetry

## Status

Implemented in release 2.6.0 as an opt-in feature (`OKCMS_TRACING_ENABLED=true`).
The sections below keep the 2.5.4 baseline assessment, followed by the
implementation status of this plan.

### Implementation status (2.6.0)

Implemented:

- OpenTelemetry SDK initialized before startup (`tracing.ts`), W3C trace
  context validation and propagation, OTLP/HTTP exporters (`http/protobuf`,
  `http/json`), resource attributes, bounded sampling with forced error/slow
  traces, and graceful flush on shutdown.
- HTTP root spans with normalized route templates; child spans for auth, CSRF,
  rate limit, audit, health, SSR/theme rendering, static assets and dev theme
  proxies; `traceId` in `onError`; `X-Trace-ID` on SSR responses.
- PostgreSQL spans through one `pg.Client.prototype.query` patch (application
  pool, raw clients and pg-boss pool); metrics for database, jobs, outbound
  requests and WebSocket events.
- pg-boss trace propagation in job data (`__okcms_trace`), producer/consumer
  spans for on-demand, delayed and cron jobs, dropped-job tracking and job
  status metrics; webhook attempt spans and media migration file spans.
- Outbound client spans for webhooks, Resend mail, SEO pings and dev theme
  proxies; storage service spans for local and cloud drivers.
- Collaboration WebSocket upgrade/open/close spans, Redis spans with an
  in-memory fallback attribute, aggregated awareness metrics and auto-persist
  spans.
- Plugin hook/load/install/build spans and public/customer route handler spans.
- Collector example (`otel-collector-config.yaml`, Compose `tracing` profile),
  `.env.example`, README docs and unit tests.

Not covered in 2.6.0 (documented scope):

- No OpenTelemetry auto-instrumentation packages for provider SDKs; storage
  spans wrap the storage service and cloud SDK calls remain children.
- OTLP gRPC is not bundled; selecting `grpc` falls back to `http/protobuf`.
- CLI and maintenance processes (`migrate`, `db:seed`, `deploy`, `update`, dev
  scripts) are not traced.
- Existing database sinks (audit log body/query, webhook payload/response body)
  keep their current data policy; only logs and trace attributes are redacted.
- Plugin code using raw `api.db` or `fetch` joins traces only through the shared
  `pg`/storage wrappers; there is no plugin SDK tracing helper yet.

The current release already provides:

- `X-Request-ID` and `X-Trace-ID` response headers;
- JSON structured logs written to stdout and an optional log file;
- an in-memory Prometheus-compatible metrics endpoint (`GET /metrics`);
- `GET /health` and a database readiness endpoint (`GET /health/ready`).

This document was reviewed against the complete 2.5.4 codebase. It lists what
the system does today, what the original plan covered, what was missing, and the
updated implementation scope.

## Current observability baseline (verified)

### HTTP request correlation and logging

File: `packages/cms/src/server/index.ts`

- The request middleware creates a random UUID `requestId` for every request
  that reaches the Hono application.
- It reads the second segment of an incoming `traceparent` header. If that
  segment is 32 hexadecimal characters, it is used as `traceId`; otherwise
  `traceId` is derived from `requestId`. The version, flags, and parent span ID
  are ignored, and no remote parent span context is created.
- After the response it logs `http.request` with `status`, `duration`,
  `requestId`, `traceId`, client IP, and user agent.
- It sets `X-Request-ID` and `X-Trace-ID` response headers.
- Static routes, SSR routes, rate limiting, authentication, CSRF, and audit
  middleware all run inside this Hono chain.
- Collaboration WebSocket upgrades are handled directly in the `Bun.serve`
  `fetch` callback, before `app.fetch` runs. They do not pass through the
  request logging or metrics middleware.
- `app.onError` logs `http.error` with `requestId`, but not `traceId`.

### Structured logging

File: `packages/cms/src/server/utils/logger.ts`

- Logs are JSON lines written to stdout and optionally appended to
  `OKCMS_LOG_FILE` (disabled with `OKCMS_LOG_FILE=none`).
- Levels: `debug`, `info`, `warn`, `error`, `fatal`, controlled by
  `OKCMS_LOG_LEVEL` and `OKCMS_DEBUG`.
- Entry shape: `timestamp`, `level`, `context`, `message`, `error`
  (`name`, `message`, `stack`), and `contextData`.
- The `LogEntry` type declares `requestId`, `userId`, `ip`, and `userAgent`,
  but the logger methods never populate them as top-level fields. Callers put
  them inside `contextData`.
- There is no `trace_id`, `span_id`, or `trace_flags` field, and no redaction
  layer.
- Existing log calls include sensitive values by design today: mail logger
  records recipient and subject; webhook logs are stored in `webhook_logs`;
  audit entries store request body and query in `audit_logs`; SSR error logs
  include the preview request ID and full error stack.

### Metrics

File: `packages/cms/src/server/utils/metrics.ts`

- In-memory counters and duration sums, reset on process restart.
- `GET /metrics` renders Prometheus text format with:
  - `okcms_http_requests_total`;
  - `okcms_http_requests_by_status_total{method,route,status}`;
  - `okcms_http_request_duration_ms{method,route}` as a summary
    (`_count` and `_sum`).
- Route normalization only replaces UUID-shaped segments with `:id`. Paths
  with slugs or other identifiers keep raw values, which causes high
  cardinality.
- No metrics exist for database calls, jobs, queues, WebSockets, collaboration,
  outbound providers, storage, SSR rendering, or authentication failures.
- Metrics are recorded for every request that reaches Hono, including health,
  static assets, sitemaps, and admin assets.

### Health and readiness

- `GET /health` returns a static `ok`.
- `GET /health/ready` runs `SELECT 1` through the application pool and returns
  `200` or `503`.
- `GET /api/openapi.json` returns the generated OpenAPI document.

### Correlation fields currently stored

- `audit_logs.requestId` stores the request ID for audited mutations.
- SSR logs `ssr.render` with a `requestId` (taken from the Hono context or a new
  UUID) and returns `X-Request-ID` plus `X-Render-Time`. It does not return its
  own `X-Trace-ID`.
- Job and webhook logs include job/webhook IDs, but no trace context.

## System inventory and plan coverage assessment

| Component | Where it lives | Current instrumentation | Original plan coverage | Gap found |
|---|---|---|---|---|
| Hono HTTP API and all 25 route groups | `server/index.ts`, `modules/api.ts`, `modules/*.ts` | Request log, request ID, trace ID, basic metrics | Covered | Needs route-template normalization, error spans, `traceId` in `onError`, child spans for auth/CSRF/rate-limit/audit, and logging of middleware outcomes |
| Admin SPA, theme assets, plugin bundles, local media, robots, sitemaps | `modules/static.ts` | Same request log/metrics | Partial (generic HTTP) | Static file serving and dev proxies have no dedicated spans and add high-cardinality metric labels |
| Auth, CSRF, rate limit, audit | `middleware/auth.ts`, `csrf.ts`, `rate-limit.ts`, `audit.ts`, `utils/rate-limit.ts` | Request log only; audit row in database | Partial (permission scope attribute) | No spans for authentication method, API-key lookup, permission denial, CSRF rejection, or rate-limit rejection; rate limiter is in-memory only |
| Database (Drizzle + `pg` pool) | `server/db/index.ts`, all modules, `page-data.ts` | None | Covered for Drizzle | Also covers raw `db.execute(sql...)` and direct `pool.connect()` calls; note the second `pg-boss` connection pool is not covered |
| pg-boss jobs and scheduler | `server/jobs/index.ts`, `modules/scheduling.ts`, `modules/media.ts` | Debug/info/error logs per job | Covered for worker/producer propagation | Must also cover cron-triggered producer-less jobs, advisory-lock ownership, `queueJob` returning `null` when the scheduler is down, retry/backoff metadata, and job result status reporting |
| Plugins | `plugins/loader.ts`, `plugins/hooks.ts`, `modules/plugins.ts`, `plugin-sdk/index.ts` | Logs only | Missing | Plugin hooks run sequentially in-process; plugin install runs `bun add`/`git clone` subprocesses; plugin build runs as an unawaited background promise; plugin `routes` and `jobs` are declared in the SDK/docs but are not mounted/registered by the current loader; plugins receive raw `db` and can call `fetch` directly |
| Webhooks and delivery logs | `utils/webhook-events.ts`, `jobs/index.ts` (`sendWebhook`), `modules/webhooks.ts` | `webhook.sent`, `webhook.retry`, `webhook.error`, `webhook_logs` rows | Outbound fetch covered | Provider fetch has its own 3-attempt retry loop separate from pg-boss retries; payloads and response bodies are persisted to `webhook_logs`; dead-letter requeue endpoint needs trace propagation |
| Mail (Resend HTTP API or log transport) | `services/mailer.ts`, `modules/auth.ts` | `mail.sent`, `mail.failed`, `mail.error`, `mail.log` | Outbound fetch covered | Two call paths: direct call from request flow and `mail.send` job; uses plain `fetch`; logs recipient and subject |
| Storage (local, S3-compatible, GCS, Azure) | `services/storage.ts`, `modules/media.ts`, `jobs/index.ts` | Driver error/warn logs | Partial (says outbound fetches) | Cloud drivers use AWS SDK v3, `@google-cloud/storage`, and `@azure/storage-blob`, not `fetch`. Needs SDK/client instrumentation plus local filesystem spans for upload, replace, delete, presign, list, media migration, and thumbnail generation |
| SEO and sitemaps | `modules/seo.ts`, `server/index.ts`, static routes | `seo.sitemap.*` logs | Partial (outbound fetch) | Sitemap generation runs in a bootstrap promise, a request handler, and two jobs; it writes many files and pings Google/Bing with a 5-second timeout |
| SSR themes and preview | `modules/ssr.ts`, `theme-runtime.ts`, `page-data.ts` | `ssr.render` log with duration and request ID | Missing | Needs spans for page-data loading (parallel DB queries), template resolution, theme render, preview token validation, headless 404, and dev theme proxy; dev theme rebuild watcher runs untracked background builds |
| Dev proxies to Vite theme server | `modules/ssr.ts` (`proxyToThemeDev`), `modules/static.ts` (`proxyThemeAsset`) | None | Missing | Outbound `fetch` to `OKCMS_THEME_DEV_URL` should create client spans and propagate context when enabled |
| Redis | `collaboration/index.ts` (`ioredis`) | Warn logs | Missing | Optional; used only for collaboration doc storage and pub/sub, not for cache or sessions. Connects with `REDIS_HOST`/`REDIS_PORT` (not `REDIS_URL`) and falls back to in-memory |
| Collaboration WebSockets | `server/index.ts` upgrade handler, `collaboration/index.ts`, `modules/collaboration.ts` | `collaboration.*` logs; REST stats endpoint | Covered for lifecycle spans | Upgrade bypasses Hono middleware; needs token auth span, room join/leave, message handling, Redis publish/subscribe, periodic auto-persist (every 30 seconds) and REST session endpoints |
| Notifications | `modules/notifications.ts`, `utils/notifications.ts` | None | Not mentioned | Database-only polling from the admin; no server push channel exists today |
| Search | `modules/search.ts` | None | Not mentioned | PostgreSQL `ILIKE` queries only; no external search provider |
| Customer auth and public plugin routes | `customer-auth-routes.ts`, `modules/public-routes.ts` | Request log only | Through HTTP | Routes are registered after plugins load; need HTTP spans and login/reset spans with credential redaction |
| CLI, dev tooling, scripts | `src/cli/*`, `src/scripts/*` | CLI console output | Missing | Separate processes (`okcms dev`, `dev:all`, `dev-enhanced`, `migrate`, `seed`, `build`, `deploy`, `update`, `theme:dev` Vite server, plugin/theme scripts) are untraced. Scope choice is required: trace runtime only, or also emit CLI spans for migrate/seed/deploy |
| Deployment and packaging | `Dockerfile`, `docker-compose.yml`, `docker-compose.prod.yml`, `.env.example`, `README.md` | None | Collector section only | No collector container, no OTLP env vars in `.env.example`, no Bun/Node SDK compatibility note, graceful shutdown currently only stops jobs, closes the DB pool, and stops the server |

## What was missing or inaccurate in the original plan

1. **Storage is not fetch-based.** It uses cloud SDKs and local filesystem
   operations. Instrumenting generic `fetch` will not cover S3, GCS, or Azure
   calls.
2. **Collaboration WebSocket upgrades bypass the Hono middleware.** A span
   started only in `server/index.ts` request middleware will never see the
   upgrade handshake. The span must start in the `Bun.serve` fetch handler or in
   `createCollaborationWebSocketHandler`.
3. **Redis is part of the collaboration path.** The plan did not mention Redis
   commands or pub/sub spans, nor the in-memory fallback when Redis is absent.
4. **There are two database pools.** The application uses a `pg` pool wrapped
   by Drizzle; pg-boss opens its own connection using `DATABASE_URL`. Both need
   instrumentation, or the collector must receive spans from both.
5. **The job system has more paths than HTTP-to-worker.** Cron schedules fire
   without an HTTP producer, scheduling can enqueue delayed jobs, the
   scheduler is single-instance through a PostgreSQL advisory lock, and
   `queueJob` silently drops work when the scheduler is not running. Spans and
   metrics must expose these states.
6. **Plugins are a major in-process extension surface.** Hooks, public routes,
   dynamic imports, field-type registration, install subprocesses, and
   background build promises have no spans. Raw `api.db` access from plugins
   cannot be traced automatically unless plugin authors use the shared tracing
   context or the SDK exposes wrapped helpers.
7. **SSR and theme rendering are absent from the plan.** Rendering a public
   page performs many database queries, dynamic imports, template rendering,
   preview token updates, and dev-time proxying to a separate Vite process.
8. **SEO pinging and sitemap bootstrap are absent.** Both are outbound
   operations and background startup work.
9. **CLI and maintenance processes are absent.** Migrations, seed, deploy,
   update, and the theme Vite server run in separate processes. Tracing must
   either cover them or explicitly declare them out of scope.
10. **Existing trace handling is partial.** The middleware extracts only the
    second `traceparent` segment into a log field and response header. It does
    not validate W3C format, capture the parent span ID, create a remote
    parent, propagate context to outbound calls or jobs, or parse `tracestate`
    and `baggage`.
11. **Logging lacks first-class trace fields and redaction.** `trace_id` and
    `span_id` must be added to log entries, and redaction must cover mail
    recipients, webhook payloads, audit request bodies, error stacks, tokens,
    cookies, and API keys.
12. **Metrics have a cardinality problem.** Route labels currently keep raw
    non-UUID path segments. The tracing change should also normalize metrics to
    route templates and add job, database, WebSocket, and outbound counters.
13. **Bun runtime constraints were not called out.** The server uses
    `Bun.serve`, Bun's WebSocket API, and Bun shell. The OpenTelemetry Node SDK
    must be verified on Bun (auto-instrumentation hooks, HTTP server spans for
    `Bun.serve`, graceful exporter shutdown).
14. **The release gate has no tracing check.** `scripts/verify-release.sh`
    covers startup, a sample of routes, and asset 404 behavior only.

## Goals

- Follow one operation across HTTP requests, database queries, background jobs,
  scheduled tasks, collaboration WebSockets, Redis, SSR rendering, and outbound
  integrations.
- Measure latency and errors by route template, job name, provider, and
  database operation.
- Propagate W3C Trace Context across internal and external boundaries,
  including `Bun.serve`, pg-boss job payloads, and outbound calls.
- Export traces through OTLP without coupling the CMS to one vendor.
- Keep overhead, cardinality, and sensitive-data exposure controlled.
- Preserve useful local logs and metrics when no collector is configured.

## Proposed architecture

### 1. OpenTelemetry dependencies and runtime

Add the OpenTelemetry API and SDK as dependencies with a no-op path when
tracing is disabled:

- `@opentelemetry/api` for instrumentation contracts;
- `@opentelemetry/sdk-node` (or equivalent Node SDK) plus resource and
  context managers;
- OTLP HTTP and/or gRPC exporters;
- `@opentelemetry/instrumentation-pg` and/or `@opentelemetry/instrumentation-drizzle`
  (verify Drizzle support for the installed version), plus instrumentation for
  the AWS SDK v3, GCS, Azure Blob, and `ioredis`;
- a propagator using W3C Trace Context and baggage;
- a small internal tracing module that initializes the provider before the
  server starts and exposes `withSpan`, `currentTraceContext`, and shutdown.

Verify on Bun that `Bun.serve` HTTP spans can be created by the request
middleware (custom span) instead of relying only on automatic HTTP
instrumentation, and that the SDK flushes on shutdown. The application must
start with tracing disabled when no exporter or endpoint is configured.

### 2. Configuration

Introduce explicit configuration and document it in `.env.example` and
`README.md`:

| Variable | Purpose | Default |
|---|---|---|
| `OKCMS_TRACING_ENABLED` | Enable span creation and export | `false` |
| `OTEL_SERVICE_NAME` | Logical service name | `okcms` |
| `OTEL_SERVICE_VERSION` | Service version resource attribute | package version |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Collector endpoint | unset |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | OTLP protocol (`http/protobuf` or `grpc`) | `http/protobuf` |
| `OTEL_EXPORTER_OTLP_HEADERS` | Authenticated collector headers | unset |
| `OTEL_TRACES_SAMPLER` | Sampling strategy | parent-based trace ID ratio |
| `OTEL_TRACES_SAMPLER_ARG` | Sampling ratio or strategy argument | `0.1` |
| `OTEL_RESOURCE_ATTRIBUTES` | Deployment metadata | unset |
| `OTEL_EXPORTER_OTLP_TIMEOUT` | Export timeout | SDK default |
| `OTEL_BSP_MAX_QUEUE_SIZE` | Bounded span queue | SDK default |

Add a `tracing` span for startup steps already timed by `server.timing`
(`testConnection`, `applyRuntimeSettings`, `loadActivePlugins`) and for
shutdown (`stopJobs`, `closePool`, `server.stop`, tracer shutdown). Secrets in
exporter headers must be redacted from logs and diagnostics.

### 3. HTTP instrumentation

Create a root server span in the request middleware after the request ID and
trace context are resolved, and run the rest of the request inside that
context. Record only safe attributes:

- HTTP method, normalized route template, status code, duration, and request
  size where available;
- authenticated permission scope (`authType`, role/permission summary),
  without email, user ID, token data, or API key;
- request ID and trace ID for log correlation;
- error type and sanitized message when a request fails.

Normalize routes to templates such as `/api/v1/content/:id`,
`/api/v1/media/:id/file`, `/themes/:theme/*`, `/storage/media/*`,
`/plugins/:slug/*`, and `/sitemap-:name.xml`. Do not use raw paths with
content slugs or identifiers.

Never record authorization headers, cookies, CSRF tokens, preview tokens, API
keys, request bodies, query values containing credentials, or arbitrary user
content. Add `traceId` to the `http.error` log in `onError`.

Add child spans for:

- authentication (cookie session, API key, public path) and permission
  denials;
- CSRF checks and rate-limit rejections;
- audit writes when a mutation is audited;
- static asset serving and dev proxies (with route-template attributes);
- health and readiness checks (low-priority spans; exclude `/metrics` from
  metrics recording or give it its own low-cardinality label).

### 4. Database instrumentation

Instrument the application `pg` pool and Drizzle's underlying client, and the
separate pg-boss pool. Create database spans with:

- operation type, normalized statement name, and table/entity when known;
- database system and pool timing;
- error category and timeout information.

Cover direct `pool.connect()` calls (`testConnection`, advisory lock
acquisition) and raw `db.execute(sql...)` statements. Do not store full SQL
text or bound values by default. A development-only debug mode may expose
sanitized statements locally.

### 5. Jobs, scheduler, and queue propagation

Propagation paths to cover:

- HTTP request calls `queueJob` / `queueJobLater` (scheduling, media
  migration, webhook events, test webhooks, dead-letter retry): inject trace
  context into the pg-boss job data under a reserved, non-secret key and create
  a producer span with links to the worker span;
- cron-scheduled jobs (`content.publish`, `content.unpublish`,
  `content.cleanup-revisions`, `media.cleanup-orphans`,
  `system.sitemap-generation`, `system.cleanup-sessions`,
  `system.cleanup-audit-logs`): start a root trace with a scheduler trigger
  attribute and record scheduler ownership (advisory lock holder);
- worker `boss.work` callback: extract context, create a consumer span with
  job name, attempt/retry count, state, duration, retry decision, and
  sanitized failure category;
- `webhook.send` and `media.migrate` internal loops: child spans per attempt or
  batch item, with bounded attributes.

Never put secrets, full webhook payloads, mail content, or user content in
trace attributes or job metadata visible to logs. When the scheduler is not
running, record the dropped queue operation as a warning metric/log with trace
context. Define behavior for plugin jobs once the plugin loader actually
registers them.

### 6. Outbound integrations

Instrument outbound calls with client spans:

- **Webhooks**: `fetch` to the webhook URL, including each retry attempt,
  status code, timeout, and dead-letter outcome. Do not propagate trace context
  unless the webhook consumer opts in or the integration is configured to
  accept `traceparent`; never place auth config or payload data in attributes.
- **Mail**: Resend `fetch` to `api.resend.com` with host, status, timeout, and
  duration; support log transport without network spans.
- **Storage**: AWS SDK v3 (S3-compatible), Google Cloud Storage, Azure Blob
  calls, plus local filesystem operations (put, get, delete, exists, list,
  presign). Use driver name and operation, not keys or URLs.
- **SEO pings**: Google/Bing sitemap pings with host, status, and timeout.
- **Dev proxies**: `proxyToThemeDev` and `proxyThemeAsset` fetches to the Vite
  theme server in development.

Propagate context only to integrations that explicitly support it, and allow
propagation to be disabled per integration. Record host/provider name, status,
timeout, and duration, but never URLs containing credentials or request
bodies.

### 7. WebSockets, collaboration, and Redis

Because collaboration upgrades are handled in the `Bun.serve` fetch callback
before Hono middleware, instrument the upgrade path directly:

- a connection span covering upgrade authentication (`token` query or cookie,
  `authorizeCollaborationAccess` database lookup), room join, and close;
- short-lived spans for room join/leave, message handling, sync, persistence,
  and disconnect errors;
- spans around Redis operations (`loadFromRedis`, `persistToRedis`,
  publish/subscribe handler), with the in-memory fallback recorded as an
  attribute;
- the periodic auto-persist loop (every 30 seconds) as a batch/interval span
  with per-document child spans only when useful, or aggregate as counters and
  periodic metrics.

Avoid creating a span for every awareness keystroke or document update;
aggregate those events into counters and periodic metrics instead. REST routes
under `/api/v1/collaboration/*` are covered by normal HTTP spans.

### 8. SSR, themes, and static serving

Instrument SSR as a workflow:

- `renderPage` root span (or child of the HTTP span) with locale, template
  key, preview flag, and headless result;
- child spans for preview token validation, authenticated user lookup, active
  theme lookup, `buildPageData` (and its parallel queries/menus/settings/
  translation loading), field resolution, and `renderTheme`;
- theme loading and dynamic import timing, including the dev-only theme build
  and watcher rebuilds;
- dev proxy calls to the Vite theme server;
- return `X-Trace-ID` on SSR responses for consistency with API responses, and
  include `traceId` in `ssr.render` logs.

### 9. Plugins, customer routes, and CLI scope

- Wrap `emitHook` calls with spans named by hook and plugin slug. Propagate
  context into hook handlers.
- Decide and document whether plugin authors receive tracing helpers in the
  plugin API (`startSpan` / current context) so plugin code that uses raw `db`
  or `fetch` can join traces.
- Instrument plugin install (npm/GitHub download) and plugin build background
  promises with duration/status spans and metrics; do not leave untracked
  fire-and-forget work.
- Customer auth routes are regular HTTP routes; add spans for token issuance
  or reset without recording credentials.
- CLI and maintenance commands (`migrate`, `db:seed`, `deploy`, `update`,
  `dev:all`, `dev-enhanced`, `theme:dev`) are separate processes. Either
  initialize tracing in those entry points and emit short-lived root spans, or
  document them as out of scope for the first phase. At minimum, export
  trace context from the spawned main server and theme dev server in
  `dev-enhanced`.

### 10. Collector and deployment

Recommended deployment:

```text
OkCMS (API + SSR + jobs + WebSockets in one Bun process)
  -> OpenTelemetry Collector -> Jaeger, Grafana Tempo, or vendor backend
```

Optional components in the same process or sidecars:

- PostgreSQL, Redis, and the Vite theme dev server (development only);
- the separate `pg-boss` pool sending spans to the same collector endpoint.

The collector handles batching, retries, TLS, authentication, sampling
adjustments, and vendor-specific exporters. Add a collector service to
development compose documentation and production deployment examples, with
the OTLP receiver bound only where appropriate. Production applications should
not send traces directly to multiple vendor backends.

## Sampling and performance

- Use parent-based sampling so an upstream decision is respected.
- Sample a small ratio of successful requests in production (default `0.1`).
- Always sample errors, slow requests, failed jobs, and retries.
- Apply explicit maximum attribute lengths and event counts.
- Bound exporter queues and batch exports asynchronously.
- Drop spans safely when the collector is unavailable or slow.
- Avoid per-keystroke collaboration spans; aggregate awareness/updates.
- Measure CPU, memory, and latency overhead in the release gate.

## Correlation with existing observability

- Keep `X-Request-ID` and `X-Trace-ID` response headers on API and SSR
  responses.
- Add `trace_id`, `span_id`, and `trace_flags` fields to structured log
  entries (top-level, not only inside `contextData`). Populate `requestId`,
  `userId`, `ip`, and `userAgent` consistently.
- Add trace exemplars from request and job metrics when the metrics backend
  supports them.
- Fix route label normalization in `metrics.ts` to match the HTTP span route
  template.
- Dashboard links should let an operator move from a latency metric to
  representative traces and then to related log events.

## Security and privacy

- Treat traces as sensitive operational data.
- Apply retention and access controls at the collector and backend.
- Redact cookies, authorization values, preview tokens, API keys, webhook
  secrets, email addresses/content, and user-entered content.
- Pay special attention to existing sensitive sinks: mail logs (`to`, subject),
  webhook logs (payload and response body in the database), audit logs
  (request body and query), and error stacks.
- Hash or omit identifiers when a vendor requires lower data sensitivity.
- Document which operators may query production traces.
- Test redaction against thrown errors, rejected requests, failed jobs, and
  outbound failures.

## Testing plan

Before enabling tracing by default, add tests for:

- propagation of valid, missing, and malformed `traceparent` headers,
  including W3C format validation (`version-traceid-spanid-flags`) and
  parent span ID capture;
- parent/child span relationships for HTTP, middleware, database, SSR, jobs,
  and WebSockets;
- pg-boss queue metadata injection and extraction, including delayed jobs and
  cron-triggered jobs;
- retry and error span status for webhook retries and pg-boss retries;
- disabled tracing and unavailable collector startup;
- sampling configuration and forced error sampling;
- route-template normalization for UUIDs, content slugs, static assets,
  sitemaps, and plugin routes;
- attribute normalization and secret redaction across logs, traces, webhook
  logs, audit logs, and mail logs;
- WebSocket connection lifecycle, upgrade authentication failure, Redis
  fallback, and auto-persist spans;
- storage driver spans (local, S3, GCS, Azure mocked) and mail/SEO outbound
  spans;
- plugin hook propagation and plugin install/build task tracking;
- exporter queue limits and graceful shutdown;
- no trace payload leakage in logs or database records;
- Bun runtime: `Bun.serve` span creation, tracer provider startup, and flush
  on SIGTERM/SIGINT.

The release gate (`scripts/verify-release.sh`) should start a disposable
collector or use an in-process test exporter and verify at least one
HTTP-to-job trace end to end, for example a webhook or scheduled publish
triggered by an API request, plus one SSR trace and one WebSocket connection
trace.

## Rollout plan

1. Add configuration, resource metadata, no-op-safe provider initialization,
   W3C context parsing, and structured log trace fields.
2. Instrument HTTP requests, middleware, and SSR/static routes; correlate spans
   with existing request logs and fix metric route normalization.
3. Add database spans for the application pool, raw SQL, and the pg-boss pool.
4. Propagate context through pg-boss for on-demand, delayed, and cron jobs;
   instrument job results, retries, and scheduler state.
5. Add outbound integration spans: webhooks, mail, storage SDKs/local
   filesystem, SEO pings, and dev proxies.
6. Instrument collaboration WebSockets, Redis, and auto-persist.
7. Instrument plugin hooks, plugin install/build, customer auth flows, and
   choose CLI tracing scope.
8. Add collector deployment documentation, compose example, dashboards, and
   alerts.
9. Validate overhead, redaction, and collector failure behavior in staging.
10. Enable low-rate production sampling and tune from observed volume.

## Acceptance criteria

The feature is ready only when:

- one request can be followed through API, database, SSR, job, WebSocket,
  Redis, and outbound provider;
- cron jobs and delayed jobs have visible root traces;
- errors and slow operations are discoverable from metrics and traces;
- tracing is optional and cannot block application startup;
- trace attributes and existing log sinks contain no secrets or user content
  beyond what the security policy allows;
- collector outages cause bounded local loss, not request failures;
- shutdown flushes pending spans within a configured timeout before the
  process exits;
- route labels and span names use templates with controlled cardinality;
- the release gate validates propagation, export, redaction, and Bun runtime
  compatibility.
