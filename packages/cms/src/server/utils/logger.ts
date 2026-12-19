import { createWriteStream, mkdirSync, type WriteStream } from 'fs';
import { join, dirname } from 'path';
import { currentTraceContext, redactSensitive, redactText } from '../tracing';

type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  context: string;
  message: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  contextData?: Record<string, unknown>;
  requestId?: string;
  userId?: string;
  ip?: string;
  userAgent?: string;
  trace_id?: string;
  span_id?: string;
  trace_flags?: string;
}

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3, fatal: 4 };
const CORRELATION_KEYS = ['requestId', 'userId', 'ip', 'userAgent'] as const;

class Logger {
  private stream: WriteStream | null = null;
  private level: LogLevel;
  private debugMode: boolean;

  constructor() {
    const configured = (process.env.OKCMS_LOG_LEVEL as LogLevel) || 'info';
    this.level = configured in LEVELS ? configured : 'info';
    this.debugMode = process.env.OKCMS_DEBUG === 'true';

    // Writes never depend on the filesystem: containers read stdout. The file
    // is an optional duplicate, disabled with OKCMS_LOG_FILE=none.
    const logFile = process.env.OKCMS_LOG_FILE ?? join(process.cwd(), 'logs', 'app.log');
    if (process.env.OKCMS_LOG_FILE !== 'none') {
      try {
        const logDir = dirname(logFile);
        mkdirSync(logDir, { recursive: true });
        this.stream = createWriteStream(logFile, { flags: 'a' });
        this.stream.on('error', () => {
          this.stream = null;
        });
      } catch {
        // Read-only filesystem (or missing permissions): stdout only.
        this.stream = null;
      }
    }
  }

  private shouldLog(level: LogLevel): boolean {
    return this.debugMode || LEVELS[level] >= LEVELS[this.level];
  }

  private write(entry: LogEntry) {
    if (!this.shouldLog(entry.level)) return;

    // Attach active trace context as top-level fields.
    const traceContext = currentTraceContext();
    if (traceContext) {
      entry.trace_id = traceContext.traceId;
      entry.span_id = traceContext.spanId;
      entry.trace_flags = traceContext.traceFlags;
    }

    // Promote correlation fields from contextData to top-level fields.
    if (entry.contextData) {
      for (const key of CORRELATION_KEYS) {
        if (entry[key] === undefined && typeof entry.contextData[key] === 'string') {
          entry[key] = entry.contextData[key] as string;
        }
      }
      entry.contextData = redactSensitive(entry.contextData);
    }

    if (entry.error) {
      entry.error = {
        name: entry.error.name,
        message: redactText(entry.error.message),
        stack: entry.error.stack ? redactText(entry.error.stack) : undefined,
      };
    }

    const line = JSON.stringify(entry) + '\n';
    try {
      process.stdout.write(line);
    } catch {
      // Never let logging break a request.
    }
    this.stream?.write(line);
  }

  debug(context: string, message: string, data?: Record<string, unknown>) {
    this.write({ timestamp: new Date().toISOString(), level: 'debug', context, message, contextData: data });
  }

  info(context: string, message: string, data?: Record<string, unknown>) {
    this.write({ timestamp: new Date().toISOString(), level: 'info', context, message, contextData: data });
  }

  warn(context: string, message: string, data?: Record<string, unknown>) {
    this.write({ timestamp: new Date().toISOString(), level: 'warn', context, message, contextData: data });
  }

  error(context: string, message: string, error?: Error, data?: Record<string, unknown>) {
    this.write({
      timestamp: new Date().toISOString(),
      level: 'error',
      context,
      message,
      error: error ? { name: error.name, message: error.message, stack: error.stack } : undefined,
      contextData: data,
    });
  }

  fatal(context: string, message: string, error?: Error, data?: Record<string, unknown>) {
    this.write({
      timestamp: new Date().toISOString(),
      level: 'fatal',
      context,
      message,
      error: error ? { name: error.name, message: error.message, stack: error.stack } : undefined,
      contextData: data,
    });
  }

  // Specific method for Argon2 fallback (mandatory logging)
  argon2Fallback(reason: string, config: Record<string, unknown>, error: Error) {
    this.error('auth.password.hash', 'Argon2 hash failed, falling back to bcrypt', error, {
      reason,
      argon2Config: config,
    });
  }
}

export const logger = new Logger();
