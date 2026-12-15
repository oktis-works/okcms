import { parse } from 'url';
import { findPostgresContainer, createPostgresContainer } from './docker-utils';
import type { PostgresContainerInfo } from './docker-utils';

export type { PostgresContainerInfo } from './docker-utils';

export type ConnectionType = 'local-container' | 'named-container' | 'external' | 'unix-socket' | 'unknown';

export type ConnectionErrorCode = 
  | 'CONNECTION_REFUSED' 
  | 'HOST_UNREACHABLE' 
  | 'AUTH_FAILED' 
  | 'DATABASE_NOT_FOUND' 
  | 'TIMEOUT' 
  | 'SSL_REQUIRED'
  | 'CONTAINER_NOT_RUNNING'
  | 'CONTAINER_PORT_MISMATCH'
  | 'UNKNOWN';

export interface ConnectionError {
  code: ConnectionErrorCode;
  message: string;
  suggestion?: string;
  details?: Record<string, unknown>;
}

export interface ValidationResult {
  success: boolean;
  connectionType: ConnectionType;
  host: string;
  port: number;
  database: string;
  user?: string;
  containerInfo?: PostgresContainerInfo;
  error?: ConnectionError;
  latencyMs?: number;
}

interface ParsedDatabaseUrl {
  host: string;
  port: number;
  database: string;
  user?: string;
  password?: string;
  ssl?: boolean;
  sslmode?: string;
}

/**
 * Parse DATABASE_URL into components
 */
export function parseDatabaseUrl(url: string): ParsedDatabaseUrl | null {
  try {
    const parsed = parse(url);
    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
      return null;
    }

    const host = parsed.hostname || 'localhost';
    const port = parsed.port ? parseInt(parsed.port, 10) : 5432;
    const database = parsed.pathname?.slice(1) || 'postgres';
    const user = parsed.auth?.split(':')[0];
    const password = parsed.auth?.split(':')[1];
    const ssl = parsed.query?.includes('ssl=true') || parsed.query?.includes('sslmode=require');
    const sslmode = new URLSearchParams(parsed.query || '').get('sslmode') || undefined;

    return { host, port, database, user, password, ssl, sslmode };
  } catch {
    return null;
  }
}

/**
 * Detect connection type from parsed URL
 */
export function detectConnectionType(parsed: ParsedDatabaseUrl): ConnectionType {
  // Unix socket
  if (parsed.host.startsWith('/') || parsed.host.includes('host=')) {
    return 'unix-socket';
  }

  // Named container (Docker service name)
  if (!['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(parsed.host)) {
    // Check if it looks like a Docker service name (no dots, or ends with known TLDs)
    const isLikelyDockerService = !parsed.host.includes('.') || parsed.host.endsWith('.local');
    if (isLikelyDockerService) {
      return 'named-container';
    }
    return 'external';
  }

  return 'local-container';
}

/**
 * Test TCP connection to PostgreSQL
 */
async function testTcpConnection(
  host: string,
  port: number,
  timeoutMs = 5000
): Promise<{ success: boolean; latencyMs?: number; error?: string }> {
  const start = Date.now();
  try {
    const net = await import('net');
    await Promise.race([
      new Promise<void>((resolve, reject) => {
        const socket = net.createConnection(port, host);
        socket.on('connect', () => {
          socket.end();
          resolve();
        });
        socket.on('error', (err: NodeJS.ErrnoException) => {
          reject(err);
        });
        socket.setTimeout(timeoutMs, () => {
          socket.destroy();
          reject(new Error('TIMEOUT'));
        });
      }),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs)
      ),
    ]);
    
    return { success: true, latencyMs: Date.now() - start };
  } catch (error) {
    const message = String(error);
    if (message.includes('ECONNREFUSED') || message.includes('connection refused')) {
      return { success: false, error: 'CONNECTION_REFUSED' };
    }
    if (message.includes('ENOTFOUND') || message.includes('EAI_AGAIN') || message.includes('getaddrinfo')) {
      return { success: false, error: 'HOST_UNREACHABLE' };
    }
    if (message.includes('TIMEOUT') || message.includes('ETIMEDOUT')) {
      return { success: false, error: 'TIMEOUT' };
    }
    return { success: false, error: 'UNKNOWN', latencyMs: Date.now() - start };
  }
}

/**
 * Test full PostgreSQL connection (TCP + Auth)
 */
async function testPostgresConnection(
  parsed: ParsedDatabaseUrl,
  timeoutMs = 10000
): Promise<{ success: boolean; error?: ConnectionError }> {
  try {
    // Use pg to test actual connection with auth
    const { Client } = await import('pg');
    
    const client = new Client({
      host: parsed.host,
      port: parsed.port,
      database: parsed.database,
      user: parsed.user,
      password: parsed.password,
      ssl: parsed.ssl ? { rejectUnauthorized: false } : parsed.sslmode === 'require' ? { rejectUnauthorized: false } : false,
      connectionTimeoutMillis: timeoutMs,
    });

    await client.connect();
    await client.query('SELECT 1');
    await client.end();
    return { success: true };
  } catch (error) {
    const message = String(error);
    let code: ConnectionErrorCode = 'UNKNOWN';
    let suggestion: string | undefined;

    if (message.includes('ECONNREFUSED') || message.includes('connection refused')) {
      code = 'CONNECTION_REFUSED';
      suggestion = 'PostgreSQL is not accepting connections on this port. Check if the container is running and the port mapping is correct.';
    } else if (message.includes('ENOTFOUND') || message.includes('EAI_AGAIN') || message.includes('getaddrinfo')) {
      code = 'HOST_UNREACHABLE';
      suggestion = 'Host cannot be resolved. Check DNS, VPN, or /etc/hosts.';
    } else if (message.includes('password authentication failed') || message.includes('authentication failed')) {
      code = 'AUTH_FAILED';
      suggestion = 'Invalid username or password. Check DATABASE_URL credentials in .env.';
    } else if (message.includes('database') && message.includes('does not exist')) {
      code = 'DATABASE_NOT_FOUND';
      suggestion = `Database "${parsed.database}" does not exist. It will be created automatically on first migration.`;
    } else if (message.includes('ETIMEDOUT') || message.includes('timeout')) {
      code = 'TIMEOUT';
      suggestion = 'Connection timed out. Check firewall, Security Groups, or network latency.';
    } else if (message.includes('SSL') || message.includes('sslmode') || message.includes('certificate')) {
      code = 'SSL_REQUIRED';
      suggestion = 'Server requires SSL. Add ?sslmode=require to DATABASE_URL.';
    }

    return { 
      success: false, 
      error: { code, message, suggestion } 
    };
  }
}

/**
 * Main validation function
 */
export async function validatePostgresConnection(
  databaseUrl: string,
  options: { timeout?: number; retries?: number } = {}
): Promise<ValidationResult> {
  const { timeout = 10000, retries = 1 } = options;

  // 1. Parse URL
  const parsed = parseDatabaseUrl(databaseUrl);
  if (!parsed) {
    return {
      success: false,
      connectionType: 'unknown',
      host: '',
      port: 0,
      database: '',
      error: {
        code: 'UNKNOWN',
        message: 'Invalid DATABASE_URL format. Expected: postgresql://user:pass@host:port/database',
        suggestion: 'Check your .env file and ensure DATABASE_URL is set correctly.',
      },
    };
  }

  // 2. Detect connection type
  const connectionType = detectConnectionType(parsed);

  // 3. If local container, check Docker
  let containerInfo: PostgresContainerInfo | undefined;
  if (connectionType === 'local-container') {
    const found = await findPostgresContainer(parsed.host, parsed.port);
    containerInfo = found ?? undefined;
    
    if (containerInfo) {
      // Container exists - check if running
      if (containerInfo.status !== 'running') {
        return {
          success: false,
          connectionType,
          host: parsed.host,
          port: parsed.port,
          database: parsed.database,
          user: parsed.user,
          containerInfo,
          error: {
            code: 'CONTAINER_NOT_RUNNING',
            message: `PostgreSQL container "${containerInfo.name}" is ${containerInfo.status}, not running.`,
            suggestion: 'Start the container with `docker start ' + containerInfo.name + '` or let okcms start it automatically.',
          },
        };
      }

      // Check port mapping
      const hasCorrectPort = containerInfo.ports.some(p => p.hostPort === parsed.port && p.containerPort === 5432);
      if (!hasCorrectPort && containerInfo.ports.length > 0) {
        const actualPort = containerInfo.ports[0]?.hostPort;
        return {
          success: false,
          connectionType,
          host: parsed.host,
          port: parsed.port,
          database: parsed.database,
          user: parsed.user,
          containerInfo,
          error: {
            code: 'CONTAINER_PORT_MISMATCH',
            message: `Container "${containerInfo.name}" maps port 5432 to host port ${actualPort}, but DATABASE_URL uses port ${parsed.port}.`,
            suggestion: `Update DATABASE_URL in .env to use port ${actualPort}, or recreate container with -p ${parsed.port}:5432.`,
            details: { actualHostPort: actualPort, expectedHostPort: parsed.port },
          },
        };
      }
    }
  }

  // 4. Test TCP connection first (fast fail)
  const tcpResult = await testTcpConnection(parsed.host, parsed.port, Math.min(timeout, 5000));
  if (!tcpResult.success) {
    let error: ConnectionError;
    switch (tcpResult.error) {
      case 'CONNECTION_REFUSED':
        error = {
          code: 'CONNECTION_REFUSED',
          message: `Connection refused to ${parsed.host}:${parsed.port}. PostgreSQL is not listening on this port.`,
          suggestion: connectionType === 'local-container' && containerInfo
            ? `Container "${containerInfo.name}" exists but is not accepting connections. Try restarting it.`
            : 'Ensure PostgreSQL is running and the port is correct.',
        };
        break;
      case 'HOST_UNREACHABLE':
        error = {
          code: 'HOST_UNREACHABLE',
          message: `Cannot resolve host "${parsed.host}".`,
          suggestion: 'Check DNS, VPN connection, or /etc/hosts. For external databases, verify the hostname is correct.',
        };
        break;
      case 'TIMEOUT':
        error = {
          code: 'TIMEOUT',
          message: `Connection to ${parsed.host}:${parsed.port} timed out.`,
          suggestion: 'Network latency or firewall blocking the connection. Check Security Groups (AWS), firewall rules, or VPC settings.',
        };
        break;
      default:
        error = {
          code: 'UNKNOWN',
          message: `TCP connection failed: ${tcpResult.error}`,
        };
    }
    return {
      success: false,
      connectionType,
      host: parsed.host,
      port: parsed.port,
      database: parsed.database,
      user: parsed.user,
      containerInfo,
      error,
    };
  }

  // 5. Test full PostgreSQL connection with auth
  let lastError: ConnectionError | undefined;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const authResult = await testPostgresConnection(parsed, timeout);
    if (authResult.success) {
      return {
        success: true,
        connectionType,
        host: parsed.host,
        port: parsed.port,
        database: parsed.database,
        user: parsed.user,
        containerInfo,
        latencyMs: tcpResult.latencyMs,
      };
    }
    lastError = authResult.error;
    
    // Don't retry on auth failures or database not found
    if (authResult.error && ['AUTH_FAILED', 'DATABASE_NOT_FOUND'].includes(authResult.error.code)) {
      break;
    }
    
    if (attempt < retries) {
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1))); // Exponential backoff
    }
  }

  return {
    success: false,
    connectionType,
    host: parsed.host,
    port: parsed.port,
    database: parsed.database,
    user: parsed.user,
    containerInfo,
    error: lastError,
  };
}

/**
 * Get DATABASE_URL from environment or .env file
 */
export async function getDatabaseUrl(): Promise<string> {
  // 1. Check process.env (highest priority)
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  // 2. Check .env file
  try {
    const { readFileSync, existsSync } = await import('fs');
    const { resolve } = await import('path');
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath)) {
      const content = readFileSync(envPath, 'utf-8');
      for (const line of content.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.startsWith('DATABASE_URL=')) {
          return trimmed.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '');
        }
      }
    }
  } catch {
    // Ignore .env read errors
  }

  // 3. Default fallback
  return 'postgresql://postgres:postgres@localhost:5432/okcms';
}

/**
 * Auto-fix DATABASE_URL port mismatch
 */
export async function autoFixDatabaseUrlPort(
  currentUrl: string,
  actualPort: number
): Promise<string> {
  const parsed = parseDatabaseUrl(currentUrl);
  if (!parsed) return currentUrl;
  
  const url = new URL(currentUrl);
  url.port = actualPort.toString();
  return url.toString();
}

/**
 * Create default PostgreSQL container and return connection URL
 */
export async function ensurePostgresContainer(options: {
  name?: string;
  image?: string;
  hostPort?: number;
  user?: string;
  password?: string;
  database?: string;
} = {}): Promise<{ url: string; container: PostgresContainerInfo } | null> {
  const container = await createPostgresContainer(options);
  if (!container) return null;

  const port = container.ports.find(p => p.containerPort === 5432)?.hostPort || options.hostPort || 5432;
  const user = options.user || 'postgres';
  const password = options.password || 'postgres';
  const database = options.database || 'okcms';
  
  const url = `postgresql://${user}:${password}@localhost:${port}/${database}`;
  
  return { url, container };
}