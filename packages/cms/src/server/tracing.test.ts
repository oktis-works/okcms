import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { SpanKind, SpanStatusCode } from '@opentelemetry/api';
import { InMemorySpanExporter } from '@opentelemetry/sdk-trace';
import {
  currentTraceContext,
  forceFlushTracing,
  initTracing,
  injectTraceContext,
  normalizeRoute,
  parseTraceparent,
  redactSensitive,
  redactText,
  shutdownTracing,
  tracedFetch,
  withSpan,
} from './tracing';

let exporter: InMemorySpanExporter;

function enableTracing(sampler = 'always_on', samplerArg?: string) {
  process.env.OKCMS_TRACING_ENABLED = 'true';
  process.env.OTEL_TRACES_SAMPLER = sampler;
  if (samplerArg !== undefined) process.env.OTEL_TRACES_SAMPLER_ARG = samplerArg;
  else delete process.env.OTEL_TRACES_SAMPLER_ARG;
  delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  delete process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT;
  exporter = new InMemorySpanExporter();
  initTracing({ exporter });
}

afterEach(async () => {
  await shutdownTracing();
  delete process.env.OKCMS_TRACING_ENABLED;
  delete process.env.OTEL_TRACES_SAMPLER;
  delete process.env.OTEL_TRACES_SAMPLER_ARG;
  vi.restoreAllMocks();
});

describe('parseTraceparent', () => {
  it('accepts a valid W3C traceparent', () => {
    const parsed = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');
    expect(parsed).toMatchObject({
      version: '00',
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
      parentSpanId: '00f067aa0ba902b7',
      sampled: true,
    });
  });

  it('rejects malformed, uppercase, zero and forbidden values', () => {
    expect(parseTraceparent(undefined)).toBeNull();
    expect(parseTraceparent('')).toBeNull();
    expect(parseTraceparent('not-a-traceparent')).toBeNull();
    expect(parseTraceparent('00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01')).toBeNull();
    expect(parseTraceparent('00-00000000000000000000000000000000-00f067aa0ba902b7-01')).toBeNull();
    expect(parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-0000000000000000-01')).toBeNull();
    expect(parseTraceparent('ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01')).toBeNull();
    expect(parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01-extra')).toBeNull();
  });

  it('keeps the unsampled flag', () => {
    const parsed = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00');
    expect(parsed?.sampled).toBe(false);
  });
});

describe('normalizeRoute', () => {
  it('collapses UUIDs and identifiers in API paths', () => {
    expect(normalizeRoute('/api/v1/content/4bf92f35-77b3-4da6-a3ce-929d0e0e4736')).toBe('/api/v1/content/:id');
    expect(normalizeRoute('/api/v1/content/my-first-post')).toBe('/api/v1/content/:id');
    expect(normalizeRoute('/api/v1/media/abc/file')).toBe('/api/v1/media/:id/file');
    expect(normalizeRoute('/api/v1/content/publish')).toBe('/api/v1/content/publish');
  });

  it('uses matched route templates when present', () => {
    expect(normalizeRoute('/api/v1/content/anything', '/api/v1/content/:id')).toBe('/api/v1/content/:id');
  });

  it('normalizes static, sitemap and SSR paths', () => {
    expect(normalizeRoute('/themes/default/assets/style.css')).toBe('/themes/:theme/*');
    expect(normalizeRoute('/storage/media/photo.png')).toBe('/storage/media/*');
    expect(normalizeRoute('/plugins/demo/admin/index.js')).toBe('/plugins/:slug/*');
    expect(normalizeRoute('/sitemap-en.xml')).toBe('/sitemap-:name.xml');
    expect(normalizeRoute('/admin/dashboard')).toBe('/admin/*');
    expect(normalizeRoute('/blog/my-first-post')).toBe('/*');
    expect(normalizeRoute('/health')).toBe('/health');
  });
});

describe('redaction', () => {
  it('redacts sensitive keys recursively and keeps safe keys', () => {
    const input = {
      requestId: 'req-1',
      token: 'secret-token',
      nested: { password: 'p@ss', email: 'user@example.com', safe: 'value' },
      list: [{ authorization: 'Bearer abc' }],
    };
    const output = redactSensitive(input);
    expect(output.requestId).toBe('req-1');
    expect(output.token).toBe('[REDACTED]');
    expect(output.nested.password).toBe('[REDACTED]');
    expect(output.nested.email).toBe('[REDACTED]');
    expect(output.nested.safe).toBe('value');
    expect(output.list[0].authorization).toBe('[REDACTED]');
  });

  it('redacts tokens and e-mail addresses in free text', () => {
    const text = redactText('Authorization: Bearer abc.def okcms_abc123 user@example.com');
    expect(text).not.toContain('abc.def');
    expect(text).not.toContain('okcms_abc123');
    expect(text).not.toContain('user@example.com');
  });
});

describe('withSpan and propagation', () => {
  it('creates a parent/child span tree with trace context', async () => {
    enableTracing();
    let parentTraceId = '';
    await withSpan('parent', {}, async () => {
      const ctx = currentTraceContext();
      parentTraceId = ctx?.traceId || '';
      expect(ctx?.traceId).toMatch(/^[0-9a-f]{32}$/);
      await withSpan('child', { kind: SpanKind.CLIENT }, async () => {
        const carrier = injectTraceContext({});
        expect(carrier.traceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
      });
    });
    await forceFlushTracing();
    const spans = exporter.getFinishedSpans();
    const parent = spans.find((span) => span.name === 'parent');
    const child = spans.find((span) => span.name === 'child');
    expect(parent).toBeDefined();
    expect(child).toBeDefined();
    expect(child?.spanContext().traceId).toBe(parent?.spanContext().traceId);
    expect(child?.parentSpanContext?.spanId).toBe(parent?.spanContext().spanId);
    expect(parent?.spanContext().traceId).toBe(parentTraceId);
  });

  it('records errors and exports error spans even when sampling ratio is zero', async () => {
    enableTracing('always_off');
    await withSpan('ok-span', () => 'ok');
    await expect(
      withSpan('failing-span', async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');
    await forceFlushTracing();
    const spans = exporter.getFinishedSpans();
    expect(spans.some((span) => span.name === 'ok-span')).toBe(false);
    const failed = spans.find((span) => span.name === 'failing-span');
    expect(failed).toBeDefined();
    expect(failed?.status.code).toBe(SpanStatusCode.ERROR);
  });

  it('exposes trace fields on structured logs and redacts context data', async () => {
    process.env.OKCMS_LOG_FILE = 'none';
    const { logger } = await import('./utils/logger');
    enableTracing();

    const writes: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: string | Uint8Array) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stdout.write);

    let traceId = '';
    await withSpan('log-span', async () => {
      traceId = currentTraceContext()?.traceId || '';
      logger.info('test.context', 'hello', {
        requestId: 'req-1',
        userId: 'user-1',
        token: 'plain-secret',
        email: 'user@example.com',
      });
    });

    const entry = JSON.parse(writes.find((line) => line.includes('test.context')) || '{}');
    expect(entry.trace_id).toBe(traceId);
    expect(entry.span_id).toMatch(/^[0-9a-f]{16}$/);
    expect(entry.requestId).toBe('req-1');
    expect(entry.userId).toBe('user-1');
    expect(entry.contextData.token).toBe('[REDACTED]');
    expect(entry.contextData.email).toBe('[REDACTED]');
  });

  it('propagates trace context in tracedFetch by default', async () => {
    let receivedTraceparent: string | undefined;
    const server: Server = createServer((req, res) => {
      receivedTraceparent = req.headers.traceparent as string | undefined;
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    try {
      enableTracing();
      await withSpan('outbound-parent', async () => {
        const response = await tracedFetch(`http://127.0.0.1:${port}/ping`, undefined, {
          system: 'test',
          operation: 'ping',
        });
        expect(response.status).toBe(200);
      });
      await forceFlushTracing();

      expect(receivedTraceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
      const spans = exporter.getFinishedSpans();
      expect(spans.some((span) => span.name === 'http.client GET test')).toBe(true);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe('disabled tracing', () => {
  it('keeps tracing no-op when OKCMS_TRACING_ENABLED is not set', async () => {
    delete process.env.OKCMS_TRACING_ENABLED;
    const enabled = initTracing();
    expect(enabled).toBe(false);
    const result = await withSpan('noop', () => 42);
    expect(result).toBe(42);
    expect(currentTraceContext()).toBeNull();
    await shutdownTracing();
  });
});
