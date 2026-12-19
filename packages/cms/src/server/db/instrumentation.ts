import { Client } from 'pg';
import { context, SpanKind, trace } from '@opentelemetry/api';
import { isTracingEnabled, recordSpanError, startSpan } from '../tracing';
import { recordDb } from '../utils/metrics';

let patched = false;

const SQL_OPERATIONS = new Set([
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'WITH',
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
  'CREATE',
  'ALTER',
  'DROP',
  'TRUNCATE',
  'SET',
  'SHOW',
]);

function detectOperation(sql: string): string {
  const match = /^\s*\(?\s*([a-zA-Z]+)/.exec(sql);
  const keyword = (match?.[1] || '').toUpperCase();
  return SQL_OPERATIONS.has(keyword) ? keyword : 'OTHER';
}

/** Bounded SQL summary without literals or bound values. */
export function summarizeSql(sql: string): string {
  const trimmed = sql.trim().replace(/\s+/g, ' ');
  const match =
    /^\s*(SELECT|INSERT INTO|UPDATE|DELETE FROM)\s+([\w."]+)/i.exec(trimmed) ||
    /^\s*(BEGIN|COMMIT|ROLLBACK|CREATE|ALTER|DROP|TRUNCATE|SET|SHOW)/i.exec(trimmed);
  if (!match) return detectOperation(sql);
  return match.slice(1).filter(Boolean).join(' ').toUpperCase().slice(0, 80);
}

/**
 * Patch `pg.Client.prototype.query` once so every pool and client in the
 * process (application pool, raw `pool.connect()` calls and the pg-boss pool)
 * creates database spans. When tracing is disabled the original method is
 * called untouched.
 */
export function instrumentPg(): void {
  if (patched) return;
  const proto = (Client as unknown as { prototype?: { query?: (...args: unknown[]) => unknown } })?.prototype;
  if (!proto || typeof proto.query !== 'function') return;
  patched = true;

  const originalQuery = proto.query;

  proto.query = function patchedQuery(this: { __okcmsTraceQuery?: boolean }, ...args: unknown[]) {
    if (!isTracingEnabled() || this.__okcmsTraceQuery) {
      return originalQuery.apply(this, args);
    }

    const first = args[0] as string | { text?: string } | undefined;
    const sqlText = typeof first === 'string' ? first : typeof first?.text === 'string' ? first.text : '';
    const operation = detectOperation(sqlText);
    const started = Date.now();

    const span = startSpan(`db ${operation}`, {
      kind: SpanKind.CLIENT,
      attributes: {
        'db.system': 'postgresql',
        'db.operation': operation,
        'db.query.summary': summarizeSql(sqlText),
      },
    });
    const spanContext = trace.setSpan(context.active(), span);
    let finished = false;
    const finish = (status: 'ok' | 'error', error?: unknown) => {
      if (finished) return;
      finished = true;
      span.setAttribute('okcms.db.status', status);
      recordDb(operation, status, Date.now() - started);
      if (error) recordSpanError(span, error);
      span.end();
    };

    let callArgs = args;
    const lastArg = args[args.length - 1];
    if (typeof lastArg === 'function') {
      const callback = lastArg as (err: unknown, result: unknown) => unknown;
      callArgs = [
        ...args.slice(0, -1),
        function wrappedCallback(this: unknown, err: unknown, result: unknown) {
          finish(err ? 'error' : 'ok', err);
          return callback.call(this, err, result);
        },
      ];
    }

    let result: unknown;
    try {
      result = context.with(spanContext, () => originalQuery.apply(this, callArgs));
    } catch (error) {
      finish('error', error);
      throw error;
    }

    if (result && typeof (result as Promise<unknown>).then === 'function') {
      return (result as Promise<unknown>).then(
        (res) => {
          finish('ok');
          return res;
        },
        (error) => {
          finish('error', error);
          throw error;
        }
      );
    }

    if (typeof lastArg !== 'function' && result && typeof (result as { once?: unknown }).once === 'function') {
      const emitter = result as { once: (event: string, listener: (...args: unknown[]) => void) => void };
      emitter.once('end', () => finish('ok'));
      emitter.once('error', (error: unknown) => finish('error', error));
    } else if (typeof lastArg !== 'function') {
      finish('ok');
    }

    return result;
  };
}
