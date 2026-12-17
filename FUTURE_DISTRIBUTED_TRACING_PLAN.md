# Future Plan: Distributed Tracing with OpenTelemetry

## Status

Planned for a future observability phase. The current release provides request
and trace IDs, structured logs, Prometheus-compatible metrics, and a database
readiness endpoint. It does not install OpenTelemetry SDKs, create spans, or
export traces.

## Why this is needed

Tracing will make a slow or failed operation visible across the complete
workflow:

```text
Admin or public request
  -> Hono route and authorization
  -> PostgreSQL queries
  -> PgBoss background job
  -> storage, mail, or webhook provider
  -> response or retry
```

Logs identify events and metrics show aggregate behavior. A trace connects
those events to one operation and shows where time was spent.

## Goals

- Follow one operation across HTTP requests, database queries, background jobs,
  WebSockets, and outbound integrations.
- Measure latency and errors by route, job, provider, and database operation.
- Propagate W3C Trace Context across internal and external boundaries.
- Export traces through OTLP without coupling the CMS to a specific vendor.
- Keep overhead, cardinality, and sensitive-data exposure controlled.
- Preserve useful local logs and metrics when no collector is configured.

## Proposed architecture

### 1. OpenTelemetry dependencies

Add the OpenTelemetry API and SDK as optional runtime dependencies. The initial
implementation should support:

- `@opentelemetry/api` for instrumentation contracts;
- a Node SDK for tracer/provider lifecycle;
- OTLP HTTP and/or gRPC exporters;
- resource attributes for service name, version, environment and instance;
- a propagator using W3C Trace Context and baggage.

The application must start with tracing disabled when no exporter or endpoint is
configured. A missing collector must not prevent the CMS from booting.

### 2. Configuration

Introduce explicit configuration, for example:

| Variable | Purpose | Default |
|---|---|---|
| `OKCMS_TRACING_ENABLED` | Enable span creation and export | `false` |
| `OTEL_SERVICE_NAME` | Logical service name | `okcms` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Collector endpoint | unset |
| `OTEL_EXPORTER_OTLP_HEADERS` | Authenticated collector headers | unset |
| `OTEL_TRACES_SAMPLER` | Sampling strategy | parent-based trace ID ratio |
| `OTEL_TRACES_SAMPLER_ARG` | Sampling ratio or strategy argument | `0.1` |
| `OTEL_RESOURCE_ATTRIBUTES` | Deployment metadata | unset |

Secrets in exporter headers must be redacted from logs and diagnostics.

### 3. HTTP instrumentation

Create a server span for every request after the request ID and trace context
are resolved. Record only safe attributes:

- HTTP method, normalized route template, status code and duration;
- authenticated permission scope, without user email or token data;
- request ID and trace ID for log correlation;
- error type and sanitized message when a request fails.

Never record authorization headers, cookies, CSRF tokens, preview tokens,
request bodies, query values containing credentials, or arbitrary user content.
Use route templates such as `/api/v1/content/:id`, not raw paths containing
high-cardinality IDs.

### 4. Database instrumentation

Instrument PostgreSQL calls or Drizzle's underlying client and create database
spans with:

- operation type and normalized statement name;
- database system and pool timing;
- error category and timeout information.

Do not store full SQL text or bound values by default. A development-only debug
mode may expose sanitized statements locally.

### 5. Jobs and queue propagation

When an HTTP request queues a PgBoss job, inject the current trace context into
the job metadata. The worker extracts that context and creates a consumer span
linked to the producer span.

Each job span should include the normalized job name, attempt number, state,
duration, retry decision and sanitized failure category. Never put secrets or
full webhook payloads in trace attributes.

### 6. Outbound integrations

Instrument outbound fetches for webhooks, mail, storage and provider APIs.
Propagate trace context only to integrations that explicitly support it and
allow propagation to be disabled per integration. Record host/provider name,
status, timeout and duration, but never URLs containing credentials or request
bodies.

### 7. WebSocket and collaboration spans

Create a connection span for collaboration WebSockets and short-lived spans for
authentication, room join, persistence and disconnect errors. Avoid creating a
span for every awareness keystroke or document update; aggregate those events
into counters and periodic metrics instead.

## Sampling and performance

- Use parent-based sampling so an upstream decision is respected.
- Sample a small ratio of successful requests in production.
- Always sample errors, slow requests, failed jobs and retries.
- Keep an explicit maximum attribute length and event count.
- Batch exports asynchronously and bound exporter queues.
- Drop spans safely when the collector is unavailable.
- Measure CPU, memory and latency overhead in the release gate.

## Collector and deployment

The recommended deployment is:

```text
OkCMS -> OpenTelemetry Collector -> Jaeger, Grafana Tempo, or vendor backend
```

The collector should handle batching, retries, TLS, authentication, sampling
adjustments and vendor-specific exporters. Production applications should not
send traces directly to multiple vendor backends.

## Correlation with existing observability

Keep `X-Request-ID` and `X-Trace-ID` response headers. Add `trace_id` and
`span_id` fields to structured logs and expose trace exemplars from request and
job metrics when the metrics backend supports them. Dashboard links should let
an operator move from a latency metric to representative traces and then to
the related log events.

## Security and privacy

- Treat traces as sensitive operational data.
- Apply retention and access controls at the collector and backend.
- Redact cookies, authorization values, preview tokens, API keys, webhook
  secrets, email content and user-entered content.
- Hash or omit identifiers when a vendor requires lower data sensitivity.
- Document which operators may query production traces.
- Test redaction against thrown errors and rejected requests.

## Testing plan

Before enabling tracing by default, add tests for:

- propagation of valid, missing and malformed `traceparent` headers;
- parent/child span relationships for HTTP, database and jobs;
- queue metadata injection and extraction;
- retry and error span status;
- disabled tracing and unavailable collector startup;
- sampling configuration and forced error sampling;
- attribute normalization and secret redaction;
- WebSocket connection lifecycle;
- exporter queue limits and graceful shutdown;
- no trace payload leakage in logs or database records.

The release gate should start a disposable collector or use an in-process test
exporter and verify at least one HTTP-to-job trace end to end.

## Rollout plan

1. Add configuration, resource metadata and no-op-safe provider initialization.
2. Instrument HTTP requests and correlate spans with existing request logs.
3. Add database and outbound integration spans behind the feature flag.
4. Propagate context through PgBoss and instrument job retries.
5. Add collector deployment documentation and dashboards.
6. Validate overhead, redaction and collector failure behavior in staging.
7. Enable low-rate production sampling and tune from observed volume.

## Acceptance criteria

The feature is ready only when:

- one request can be followed through API, database, job and outbound provider;
- errors and slow operations are discoverable from metrics and traces;
- tracing is optional and cannot block application startup;
- trace attributes contain no secrets or user content;
- collector outages cause bounded local loss, not request failures;
- shutdown flushes pending spans within a configured timeout;
- the release gate validates propagation, export and redaction.
