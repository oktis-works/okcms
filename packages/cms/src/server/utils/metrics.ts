const counters = new Map<string, number>();
const durations = new Map<string, { count: number; totalMs: number }>();

function increment(name: string, value = 1) {
  counters.set(name, (counters.get(name) || 0) + value);
}

export function recordRequest(method: string, path: string, status: number, durationMs: number) {
  const route = path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id');
  increment('okcms_http_requests_total');
  increment(`okcms_http_requests_by_status_total{method="${method}",route="${route}",status="${status}"}`);
  const key = `okcms_http_request_duration_ms{method="${method}",route="${route}"}`;
  const current = durations.get(key) || { count: 0, totalMs: 0 };
  current.count += 1;
  current.totalMs += durationMs;
  durations.set(key, current);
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
  lines.push('# TYPE okcms_http_request_duration_ms summary');
  for (const [name, value] of durations) {
    lines.push(`${name}_count ${value.count}`);
    lines.push(`${name}_sum ${value.totalMs}`);
  }
  return `${lines.join('\n')}\n`;
}
