import { readFileSync } from 'fs';
import { join } from 'path';
import {
  context,
  propagation,
  trace,
  SpanKind,
  SpanStatusCode,
  type Attributes,
  type AttributeValue,
  type Context,
  type Span,
  type SpanContext,
} from '@opentelemetry/api';
import {
  CompositePropagator,
  TraceState,
  W3CBaggagePropagator,
  W3CTraceContextPropagator,
} from '@opentelemetry/core';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  AlwaysOnSampler,
  BatchSpanProcessor,
  TracerProvider,
  type ReadableSpan,
  type SpanExporter,
  type SpanProcessor,
} from '@opentelemetry/sdk-trace';
import { OTLPTraceExporter as OTLPProtoTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { OTLPTraceExporter as OTLPHttpTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { PACKAGE_ROOT } from './config';
import { recordOutbound } from './utils/metrics';

const TRACER_NAME = 'okcms';
const TRACER_VERSION = readPackageVersion();
const MAX_ATTRIBUTE_LENGTH = 512;
const DEFAULT_SLOW_MS = 1000;

let initialized = false;
let enabled = false;
let provider: TracerProvider | null = null;
let sampleRatio = 0.1;
let slowMs = DEFAULT_SLOW_MS;

function readPackageVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf-8')) as { version?: string };
    return pkg.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function envFlag(value: string | undefined): boolean {
  return value === 'true' || value === '1' || value === 'yes' || value === 'on';
}

export function tracingEnabledByEnv(): boolean {
  return envFlag(process.env.OKCMS_TRACING_ENABLED);
}

export function isTracingEnabled(): boolean {
  return enabled;
}

function intFromEnv(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function resolveSampleRatio(): number {
  const sampler = (process.env.OTEL_TRACES_SAMPLER || 'parentbased_traceidratio').toLowerCase();
  const rawArg = process.env.OTEL_TRACES_SAMPLER_ARG;
  const parsedArg = rawArg !== undefined && rawArg !== '' ? Number(rawArg) : Number.NaN;
  const argRatio = Number.isFinite(parsedArg) ? Math.min(1, Math.max(0, parsedArg)) : 0.1;

  switch (sampler) {
    case 'always_on':
    case 'parentbased_always_on':
      return 1;
    case 'always_off':
    case 'parentbased_always_off':
      return 0;
    case 'traceidratio':
    case 'parentbased_traceidratio':
      return argRatio;
    default:
      return argRatio;
  }
}

function parseResourceAttributes(): Attributes {
  const raw = process.env.OTEL_RESOURCE_ATTRIBUTES;
  const attrs: Attributes = {};
  if (!raw) return attrs;
  for (const pair of raw.split(',')) {
    const index = pair.indexOf('=');
    if (index <= 0) continue;
    const key = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (key && value) attrs[key] = value;
  }
  return attrs;
}

function parseOtlpHeaders(): Record<string, string> | undefined {
  const raw = process.env.OTEL_EXPORTER_OTLP_HEADERS;
  if (!raw) return undefined;
  const headers: Record<string, string> = {};
  for (const pair of raw.split(',')) {
    const index = pair.indexOf('=');
    if (index <= 0) continue;
    const key = pair.slice(0, index).trim();
    let value = pair.slice(index + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      // Keep the raw value when it is not URL-encoded.
    }
    if (key) headers[key] = value;
  }
  return Object.keys(headers).length > 0 ? headers : undefined;
}

function resolveTracesEndpoint(): string | undefined {
  const specific = process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT;
  if (specific) return specific;
  const base = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  if (!base) return undefined;
  if (/\/v1\/traces\/?$/.test(base)) return base;
  return `${base.replace(/\/+$/, '')}/v1/traces`;
}

function createExporter(): SpanExporter {
  const timeoutMillis = intFromEnv('OTEL_EXPORTER_OTLP_TIMEOUT', 10000);
  const url = resolveTracesEndpoint();
  const headers = parseOtlpHeaders();
  const protocol = (process.env.OTEL_EXPORTER_OTLP_PROTOCOL || 'http/protobuf').toLowerCase();

  if (protocol === 'grpc') {
    console.warn('[tracing] OTLP gRPC is not bundled; falling back to http/protobuf');
  }

  const config = {
    ...(url ? { url } : {}),
    ...(headers ? { headers } : {}),
    timeoutMillis,
  };

  if (protocol === 'http/json') {
    return new OTLPHttpTraceExporter(config);
  }
  return new OTLPProtoTraceExporter(config);
}

function hrTimeToMs(duration: [number, number]): number {
  return duration[0] * 1000 + duration[1] / 1e6;
}

/**
 * Wraps the batch processor and applies bounded sampling:
 * - traces that fail or are slow are always exported;
 * - remote parents keep their sampled flag;
 * - new root traces are sampled by a deterministic ratio on the trace ID.
 */
class SamplingSpanProcessor implements SpanProcessor {
  private decisions = new Map<string, { keep: boolean; at: number }>();

  constructor(
    private readonly inner: SpanProcessor,
    private readonly options: { getRatio: () => number; slowMs: number }
  ) {}

  private prune() {
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const [traceId, decision] of this.decisions) {
      if (decision.at < cutoff) this.decisions.delete(traceId);
    }
  }

  private ratioDecision(traceId: string): boolean {
    const ratio = this.options.getRatio();
    if (ratio >= 1) return true;
    if (ratio <= 0) return false;
    const suffix = Number.parseInt(traceId.slice(-8), 16);
    return suffix / 0xffffffff < ratio;
  }

  onStart(span: Span, parentContext: Context): void {
    if (this.decisions.size > 10000) this.prune();
    const traceId = span.spanContext().traceId;
    if (this.decisions.has(traceId)) return;

    const parent = trace.getSpanContext(parentContext);
    if (parent && parent.isRemote) {
      this.decisions.set(traceId, { keep: (parent.traceFlags & 1) === 1, at: Date.now() });
      return;
    }
    if (!parent) {
      this.decisions.set(traceId, { keep: this.ratioDecision(traceId), at: Date.now() });
    }
  }

  onEnd(span: ReadableSpan): void {
    const traceId = span.spanContext().traceId;
    const isError = span.status.code === SpanStatusCode.ERROR;
    const isSlow = hrTimeToMs(span.duration) >= this.options.slowMs;
    let decision = this.decisions.get(traceId);

    if (isError || isSlow) {
      decision = { keep: true, at: Date.now() };
    } else if (!decision) {
      decision = { keep: this.ratioDecision(traceId), at: Date.now() };
    }
    this.decisions.set(traceId, decision);

    if (decision.keep) this.inner.onEnd(span);
  }

  forceFlush(): Promise<void> {
    return this.inner.forceFlush();
  }

  shutdown(): Promise<void> {
    return this.inner.shutdown();
  }
}

export interface TracingOptions {
  /** Override the exporter (used by tests). */
  exporter?: SpanExporter;
}

/**
 * Initialize OpenTelemetry before the server starts accepting requests.
 * Tracing is opt-in: when disabled no SDK is created and the API stays no-op.
 */
export function initTracing(options: TracingOptions = {}): boolean {
  if (initialized) return enabled;

  if (!tracingEnabledByEnv()) {
    initialized = true;
    enabled = false;
    return false;
  }

  try {
    sampleRatio = resolveSampleRatio();
    slowMs = intFromEnv('OKCMS_TRACE_SLOW_MS', DEFAULT_SLOW_MS);

    const serviceName = process.env.OTEL_SERVICE_NAME || 'okcms';
    const serviceVersion = process.env.OTEL_SERVICE_VERSION || TRACER_VERSION;
    const resourceAttrs = parseResourceAttributes();
    const attributes: Attributes = {
      'deployment.environment': process.env.NODE_ENV || 'development',
      ...resourceAttrs,
      'service.name': serviceName,
      'service.version': serviceVersion,
    };

    const exporter = options.exporter ?? createExporter();
    const timeoutMillis = intFromEnv('OTEL_EXPORTER_OTLP_TIMEOUT', 10000);
    const maxQueueSize = intFromEnv('OTEL_BSP_MAX_QUEUE_SIZE', 2048);
    const batchProcessor = new BatchSpanProcessor({
      exporter,
      maxQueueSize,
      exportTimeoutMillis: timeoutMillis,
      scheduledDelayMillis: 5000,
      maxExportBatchSize: 512,
    });
    const samplingProcessor = new SamplingSpanProcessor(batchProcessor, {
      getRatio: () => sampleRatio,
      slowMs,
    });

    provider = new TracerProvider({
      resource: resourceFromAttributes(attributes),
      sampler: new AlwaysOnSampler(),
      spanProcessors: [samplingProcessor],
    });

    trace.setGlobalTracerProvider(provider);
    context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
    propagation.setGlobalPropagator(
      new CompositePropagator({
        propagators: [new W3CTraceContextPropagator(), new W3CBaggagePropagator()],
      })
    );

    enabled = true;
    initialized = true;
    return true;
  } catch (error) {
    console.warn('[tracing] Failed to initialize OpenTelemetry; tracing disabled:', (error as Error).message);
    enabled = false;
    initialized = true;
    provider = null;
    return false;
  }
}

/** Flush pending spans to the exporter without shutting the provider down. */
export async function forceFlushTracing(): Promise<void> {
  if (!provider) return;
  try {
    await provider.forceFlush();
  } catch {
    // Flushing is best-effort.
  }
}

/** Flush pending spans within a timeout. Never throws. */
export async function shutdownTracing(timeoutMs = 5000): Promise<void> {
  if (!initialized) return;
  const activeProvider = provider;
  provider = null;
  enabled = false;
  initialized = false;

  if (activeProvider) {
    try {
      await Promise.race([
        activeProvider.shutdown(),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    } catch {
      // Shutdown must never block process exit.
    }
  }
  trace.disable();
  context.disable();
  propagation.disable();
}

export interface ParsedTraceparent {
  version: string;
  traceId: string;
  parentSpanId: string;
  traceFlags: number;
  sampled: boolean;
}

/** Validate a W3C `traceparent` header value. Returns null when invalid. */
export function parseTraceparent(header: string | undefined | null): ParsedTraceparent | null {
  if (!header) return null;
  const value = header.trim();
  const match = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})(-.+)?$/.exec(value);
  if (!match) return null;
  const [, version, traceId, parentSpanId, flags, extra] = match;
  if (version === 'ff') return null;
  if (version === '00' && extra) return null;
  if (/^0{32}$/.test(traceId) || /^0{16}$/.test(parentSpanId)) return null;
  const traceFlags = Number.parseInt(flags, 16);
  return {
    version,
    traceId,
    parentSpanId,
    traceFlags,
    sampled: (traceFlags & 1) === 1,
  };
}

/** Build a remote parent context from incoming W3C headers. */
export function extractTraceContext(headers: {
  traceparent?: string | null;
  tracestate?: string | null;
}): Context {
  const parsed = parseTraceparent(headers.traceparent);
  if (!parsed) return context.active();
  if (parsed.version !== '00' || (parsed.traceFlags & 0xfe) !== 0) {
    // Keep strict W3C acceptance for the fields this module understands.
  }
  let traceState: TraceState | undefined;
  if (headers.tracestate) {
    try {
      traceState = new TraceState(headers.tracestate);
    } catch {
      traceState = undefined;
    }
  }
  const remote: SpanContext = {
    traceId: parsed.traceId,
    spanId: parsed.parentSpanId,
    traceFlags: parsed.traceFlags,
    isRemote: true,
    traceState,
  };
  return trace.setSpanContext(context.active(), remote);
}

/** Format the active span as a W3C `traceparent` header value. */
export function formatTraceparent(spanContext: SpanContext): string | null {
  if (!trace.isSpanContextValid(spanContext)) return null;
  const flags = (spanContext.traceFlags & 0xff).toString(16).padStart(2, '0');
  return `00-${spanContext.traceId}-${spanContext.spanId}-${flags}`;
}

export function injectTraceContext(carrier: Record<string, string> = {}): Record<string, string> {
  const active = trace.getActiveSpan();
  if (!active) return carrier;
  const traceparent = formatTraceparent(active.spanContext());
  if (traceparent && !carrier.traceparent) carrier.traceparent = traceparent;
  return carrier;
}

export interface TraceContextInfo {
  traceId: string;
  spanId: string;
  traceFlags: string;
}

export function currentTraceContext(): TraceContextInfo | null {
  const spanContext = trace.getActiveSpan()?.spanContext();
  if (!spanContext || !trace.isSpanContextValid(spanContext)) return null;
  return {
    traceId: spanContext.traceId,
    spanId: spanContext.spanId,
    traceFlags: (spanContext.traceFlags & 0xff).toString(16).padStart(2, '0'),
  };
}

const SENSITIVE_KEY_PATTERN =
  /^(authorization|proxy-authorization|cookie|set-cookie|token|access[_-]?token|refresh[_-]?token|id[_-]?token|password|passwd|secret|client[_-]?secret|api[_-]?key|x-api-key|apikey|csrf|csrf[_-]?token|preview[_-]?token|webhook[_-]?secret|private[_-]?key|credentials?|to|email|recipients?|subject|payload|webhook[_-]?payload|request[_-]?body|response[_-]?body|html|text)$/i;

/** Redact tokens, API keys and e-mail addresses from free text. */
export function redactText(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/okcms_[A-Za-z0-9_-]+/g, 'okcms_[REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]');
}

/** Deep-redact sensitive keys and values before they reach logs or spans. */
export function redactSensitive<T>(value: T, depth = 0): T {
  if (value === null || value === undefined) return value;
  if (depth > 6) return '[TRUNCATED]' as unknown as T;
  if (typeof value === 'string') return redactText(value) as unknown as T;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1)) as unknown as T;
  }
  if (value instanceof Error) {
    return { name: value.name, message: redactText(value.message), stack: value.stack ? redactText(value.stack) : undefined } as unknown as T;
  }
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = '[REDACTED]';
    } else {
      output[key] = redactSensitive(entry, depth + 1);
    }
  }
  return output as T;
}

function sanitizeAttributes(attributes?: Attributes): Attributes | undefined {
  if (!attributes) return undefined;
  const output: Attributes = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (value === undefined) continue;
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = '[REDACTED]';
      continue;
    }
    if (typeof value === 'string') {
      output[key] = redactText(value).slice(0, MAX_ATTRIBUTE_LENGTH);
    } else if (Array.isArray(value)) {
      output[key] = value
        .slice(0, 32)
        .map((item) => (typeof item === 'string' ? redactText(item).slice(0, MAX_ATTRIBUTE_LENGTH) : item)) as AttributeValue;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      output[key] = value;
    }
  }
  return output;
}

export interface StartSpanOptions {
  kind?: SpanKind;
  attributes?: Attributes;
  context?: Context;
  root?: boolean;
  links?: Array<{ context: SpanContext; attributes?: Attributes }>;
}

export function startSpan(name: string, options: StartSpanOptions = {}): Span {
  const tracer = trace.getTracer(TRACER_NAME, TRACER_VERSION);
  return tracer.startSpan(
    name,
    {
      kind: options.kind ?? SpanKind.INTERNAL,
      attributes: sanitizeAttributes(options.attributes),
      links: options.links,
      ...(options.root ? { root: true } : {}),
    },
    options.context
  );
}

export function recordSpanError(span: Span, error: unknown): void {
  const err = error instanceof Error ? error : new Error(String(error));
  const message = redactText(err.message).slice(0, MAX_ATTRIBUTE_LENGTH);
  span.recordException({ name: err.name, message, stack: err.stack ? redactText(err.stack).slice(0, 2048) : undefined });
  span.setStatus({ code: SpanStatusCode.ERROR, message });
}

export function addSpanAttributes(attributes: Attributes): void {
  const span = trace.getActiveSpan();
  if (!span) return;
  const sanitized = sanitizeAttributes(attributes);
  if (sanitized) span.setAttributes(sanitized);
}

export type WithSpanOptions = StartSpanOptions;

export async function withSpan<T>(name: string, fn: (span: Span) => Promise<T> | T): Promise<T>;
export async function withSpan<T>(name: string, options: WithSpanOptions, fn: (span: Span) => Promise<T> | T): Promise<T>;
export async function withSpan<T>(
  name: string,
  optionsOrFn: WithSpanOptions | ((span: Span) => Promise<T> | T),
  maybeFn?: (span: Span) => Promise<T> | T
): Promise<T> {
  const options: WithSpanOptions = typeof optionsOrFn === 'function' ? {} : optionsOrFn;
  const fn = typeof optionsOrFn === 'function' ? optionsOrFn : maybeFn!;

  if (!enabled) {
    const noopSpan = trace.getTracer(TRACER_NAME, TRACER_VERSION).startSpan(name);
    try {
      return await fn(noopSpan);
    } finally {
      noopSpan.end();
    }
  }

  const tracer = trace.getTracer(TRACER_NAME, TRACER_VERSION);
  const parentContext = options.context ?? context.active();
  const span = tracer.startSpan(
    name,
    {
      kind: options.kind ?? SpanKind.INTERNAL,
      attributes: sanitizeAttributes(options.attributes),
      links: options.links,
      ...(options.root ? { root: true } : {}),
    },
    parentContext
  );

  try {
    return await context.with(trace.setSpan(parentContext, span), () => fn(span));
  } catch (error) {
    recordSpanError(span, error);
    throw error;
  } finally {
    span.end();
  }
}

const STATIC_API_SEGMENTS = new Set([
  'activate',
  'auth',
  'build',
  'bulk',
  'cancel',
  'check',
  'config',
  'content-types',
  'dead-letter',
  'deactivate',
  'deliveries',
  'disable',
  'download',
  'duplicate',
  'enable',
  'events',
  'exists',
  'export',
  'fields',
  'file',
  'files',
  'forgot-password',
  'generate',
  'groups',
  'hooks',
  'import',
  'install',
  'list',
  'login',
  'logout',
  'logs',
  'media',
  'password',
  'permissions',
  'preview',
  'public',
  'publish',
  'refresh',
  'register',
  'reset',
  'reset-password',
  'restore',
  'retry',
  'revisions',
  'roles',
  'run',
  'schedule',
  'scheduled',
  'schema',
  'search',
  'slug',
  'stats',
  'terms',
  'test',
  'tree',
  'types',
  'unpublish',
  'upload',
  'versions',
]);

function normalizeApiPath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  if (parts.length < 3) return '/api/v1/*';
  const out = ['api', 'v1', parts[2]];
  for (const segment of parts.slice(3)) {
    const lower = segment.toLowerCase();
    const isStaticAction = STATIC_API_SEGMENTS.has(lower) && !/\d/.test(lower);
    out.push(isStaticAction ? lower : ':id');
  }
  return `/${out.join('/')}`;
}

/**
 * Collapse a request path to a low-cardinality route template.
 * Uses the matched Hono route when available, otherwise applies stable rules.
 */
export function normalizeRoute(path: string, matchedRoute?: string): string {
  const clean = (path || '/').split('?')[0] || '/';

  if (
    clean === '/' ||
    clean === '/metrics' ||
    clean === '/health' ||
    clean === '/health/ready' ||
    clean === '/robots.txt' ||
    clean === '/favicon.ico' ||
    clean === '/favicon.svg' ||
    clean === '/sitemap.xml' ||
    clean === '/api/openapi.json'
  ) {
    return clean;
  }
  if (clean === '/admin' || clean.startsWith('/admin/')) return clean === '/admin' ? '/admin' : '/admin/*';
  if (clean.startsWith('/themes/')) return '/themes/:theme/*';
  if (clean.startsWith('/storage/media/')) return '/storage/media/*';
  if (clean.startsWith('/plugins/')) return '/plugins/:slug/*';
  if (clean.startsWith('/sitemap-') && clean.endsWith('.xml')) return '/sitemap-:name.xml';
  if (clean.startsWith('/preview/')) return '/preview/:token';
  if (clean.startsWith('/api/v1/collaboration/')) return '/api/v1/collaboration/:id';
  if (clean.startsWith('/api/v1/')) {
    if (matchedRoute && matchedRoute.startsWith('/api/v1/')) return matchedRoute;
    return normalizeApiPath(clean);
  }
  if (
    matchedRoute &&
    matchedRoute.startsWith('/') &&
    matchedRoute !== '/*' &&
    !matchedRoute.endsWith('/*')
  ) {
    return matchedRoute;
  }
  return '/*';
}

export interface TracedFetchOptions {
  /** Logical integration name, e.g. `webhook`, `mail`, `seo`, `theme-dev`. */
  system: string;
  /** Operation name, e.g. `send`, `deliver`, `ping`, `proxy`. */
  operation: string;
  /** Inject W3C trace context into outbound headers. Defaults to true. */
  propagate?: boolean;
}

/**
 * `fetch` wrapper that creates a client span and records outbound metrics.
 * Never records URLs with query strings, headers or bodies as attributes.
 */
export type TracedFetchInput = string | URL | Request;

export async function tracedFetch(
  input: TracedFetchInput,
  init?: RequestInit,
  options: TracedFetchOptions = { system: 'http', operation: 'request' }
): Promise<Response> {
  let url: URL;
  try {
    url = input instanceof Request ? new URL(input.url) : new URL(String(input));
  } catch {
    return fetch(input as string | URL, init);
  }

  const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const started = Date.now();

  return withSpan(
    `http.client ${method} ${options.system}`,
    {
      kind: SpanKind.CLIENT,
      attributes: {
        'http.request.method': method,
        'server.address': url.hostname,
        'server.port': url.port ? Number(url.port) : undefined,
        'url.scheme': url.protocol.replace(':', ''),
        'okcms.outbound.system': options.system,
        'okcms.outbound.operation': options.operation,
      },
    },
    async (span) => {
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined)
      );
      if (options.propagate !== false) {
        const carrier: Record<string, string> = {};
        injectTraceContext(carrier);
        for (const [key, value] of Object.entries(carrier)) {
          if (!headers.has(key)) headers.set(key, value);
        }
      }

      try {
        const response = await fetch(input as string | URL, { ...init, headers });
        const duration = Date.now() - started;
        span.setAttribute('http.response.status_code', response.status);
        if (response.status >= 500) {
          span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${response.status}` });
        }
        recordOutbound(options.system, options.operation, response.ok ? 'ok' : 'error', duration);
        return response;
      } catch (error) {
        recordOutbound(options.system, options.operation, 'error', Date.now() - started);
        throw error;
      }
    }
  );
}

/** Extract a W3C parent context stored on a WebSocket session. */
export function contextFromTraceparent(traceparent: string | undefined | null): Context | undefined {
  const parsed = parseTraceparent(traceparent);
  if (!parsed) return undefined;
  return trace.setSpanContext(context.active(), {
    traceId: parsed.traceId,
    spanId: parsed.parentSpanId,
    traceFlags: parsed.traceFlags,
    isRemote: true,
  });
}
