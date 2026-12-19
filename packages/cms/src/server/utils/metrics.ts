const counters = new Map<string, number>();
const durations = new Map<string, { count: number; totalMs: number }>();

function increment(name: string, value = 1) {
  counters.set(name, (counters.get(name) || 0) + value);
}

function observe(name: string, durationMs: number) {
  const current = durations.get(name) || { count: 0, totalMs: 0 };
  current.count += 1;
  current.totalMs += durationMs;
  durations.set(name, current);
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ');
}

/**
 * Record an HTTP request. Callers should pass a normalized route template
 * (see `normalizeRoute` in `tracing.ts`); UUIDs are still collapsed as a
 * safety net for older callers.
 */
export function recordRequest(method: string, path: string, status: number, durationMs: number) {
  const route = path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id');
  const labels = `method="${escapeLabel(method)}",route="${escapeLabel(route)}",status="${status}"`;
  increment('okcms_http_requests_total');
  increment(`okcms_http_requests_by_status_total{${labels}}`);
  observe(`okcms_http_request_duration_ms{method="${escapeLabel(method)}",route="${escapeLabel(route)}"}`, durationMs);
}

export function recordJob(name: string, status: string, durationMs: number) {
  const job = escapeLabel(name);
  increment(`okcms_jobs_total{job="${job}",status="${escapeLabel(status)}"}`);
  observe(`okcms_job_duration_ms{job="${job}"}`, durationMs);
}

export function recordOutbound(system: string, operation: string, status: string, durationMs: number) {
  const labels = `system="${escapeLabel(system)}",operation="${escapeLabel(operation)}",status="${escapeLabel(status)}"`;
  increment(`okcms_outbound_requests_total{${labels}}`);
  observe(
    `okcms_outbound_request_duration_ms{system="${escapeLabel(system)}",operation="${escapeLabel(operation)}"}`,
    durationMs
  );
}

export function recordWs(event: string) {
  increment(`okcms_ws_events_total{event="${escapeLabel(event)}"}`);
}

export function recordDb(operation: string, status: string, durationMs: number) {
  const labels = `operation="${escapeLabel(operation)}",status="${escapeLabel(status)}"`;
  increment(`okcms_db_queries_total{${labels}}`);
  observe(`okcms_db_query_duration_ms{operation="${escapeLabel(operation)}"}`, durationMs);
}

export function renderMetrics(): string {
  const lines = [
    '# HELP okcms_http_requests_total Total HTTP requests handled by OkCMS.',
    '# TYPE okcms_http_requests_total counter',
  ];
  for (const [name, value] of counters) {
    if (name === 'okcms_http_requests_total') lines.push(`${name} ${value}`);
    else lines.push(`${name} ${value}`);
  }
  const counterTypes: Array<[string, string]> = [
    ['okcms_jobs_total', 'Jobs processed by the queue.'],
    ['okcms_outbound_requests_total', 'Outbound integration requests.'],
    ['okcms_ws_events_total', 'Collaboration WebSocket events.'],
    ['okcms_db_queries_total', 'Database queries executed.'],
  ];
  for (const [prefix, help] of counterTypes) {
    if (![...counters.keys()].some((key) => key.startsWith(`${prefix}{`))) continue;
    lines.push(`# HELP ${prefix} ${help}`, `# TYPE ${prefix} counter`);
  }
  lines.push('# TYPE okcms_http_request_duration_ms summary');
  for (const [name, value] of durations) {
    lines.push(`${name}_count ${value.count}`);
    lines.push(`${name}_sum ${value.totalMs}`);
  }
  return `${lines.join('\n')}\n`;
}
