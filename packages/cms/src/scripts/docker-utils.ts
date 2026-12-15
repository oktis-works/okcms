import { $ } from 'bun';

export interface PostgresContainerInfo {
  name: string;
  id: string;
  status: 'running' | 'stopped' | 'paused' | 'exited' | 'created';
  ports: ContainerPort[];
  image: string;
  createdAt: string;
}

export interface ContainerPort {
  containerPort: number;
  hostPort: number;
  hostIp?: string;
}

export interface DockerInfo {
  available: boolean;
  version?: string;
  error?: string;
}

/**
 * Check if Docker is available and get version
 */
export async function checkDocker(): Promise<DockerInfo> {
  try {
    const result = await $`docker version --format '{{.Server.Version}}'`.quiet();
    const version = result.stdout.toString().trim();
    return { available: true, version };
  } catch {
    try {
      const result = await $`docker --version`.quiet();
      const version = result.stdout.toString().trim();
      return { available: true, version };
    } catch {
      return { available: false, error: 'Docker not found in PATH' };
    }
  }
}

/**
 * Find PostgreSQL containers (running or stopped)
 */
export async function findPostgresContainers(): Promise<PostgresContainerInfo[]> {
  try {
    // List all containers with postgres ancestor
    const result = await $`docker ps -a --filter ancestor=postgres --format '{{json .}}'`.quiet();
    const output = result.stdout.toString().trim();
    
    if (!output) return [];
    
    const results: PostgresContainerInfo[] = [];
    for (const line of output.split('\n')) {
      if (!line.trim()) continue;
      try {
        const c = JSON.parse(line);
        const ports = await getContainerPorts(c.ID);
        results.push({
          name: c.Names,
          id: c.ID,
          status: c.State.toLowerCase() as PostgresContainerInfo['status'],
          ports,
          image: c.Image,
          createdAt: c.CreatedAt,
        });
      } catch {
        // Skip malformed lines
      }
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Find a specific PostgreSQL container by host/port or name
 */
export async function findPostgresContainer(
  host: string,
  port: number
): Promise<PostgresContainerInfo | null> {
  const containers = await findPostgresContainers();
  const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';

  for (const c of containers) {
    // Check if container has the port mapped
    const hasPort = c.ports.some(p => p.hostPort === port && p.containerPort === 5432);
    
    // For localhost, also match by name convention
    const nameMatch = isLocalhost && (
      c.name.includes('postgres') || 
      c.name.includes('pg') ||
      c.name.includes('okcms')
    );

    if (hasPort || nameMatch) {
      return c;
    }
  }
  return null;
}

/**
 * Get port mappings for a container
 */
export async function getContainerPorts(containerId: string): Promise<ContainerPort[]> {
  try {
    const inspect = await $`docker inspect ${containerId} --format '{{json .NetworkSettings.Ports}}'`.quiet();
    const output = inspect.stdout.toString().trim();
    if (!output) return [];
    
    const portsData = JSON.parse(output);
    if (!portsData) return [];

    const ports: ContainerPort[] = [];
    for (const [containerPortStr, mappings] of Object.entries(portsData)) {
      const containerPort = parseInt(containerPortStr.split('/')[0], 10);
      if (mappings && Array.isArray(mappings)) {
        for (const mapping of mappings) {
          ports.push({
            containerPort,
            hostPort: parseInt(mapping.HostPort, 10),
            hostIp: mapping.HostIp,
          });
        }
      }
    }
    return ports;
  } catch {
    return [];
  }
}

/**
 * Start a stopped container
 */
export async function startContainer(containerId: string): Promise<boolean> {
  try {
    await $`docker start ${containerId}`.quiet();
    // Wait for healthcheck or ready state
    await waitForContainerReady(containerId, 30000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Stop a running container
 */
export async function stopContainer(containerId: string): Promise<boolean> {
  try {
    await $`docker stop ${containerId}`.quiet();
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove a container
 */
export async function removeContainer(containerId: string, force = false): Promise<boolean> {
  try {
    await $`docker rm ${force ? '-f' : ''} ${containerId}`.quiet();
    return true;
  } catch {
    return false;
  }
}

/**
 * Create and start a new PostgreSQL container with okcms defaults
 */
export async function createPostgresContainer(options: {
  name?: string;
  image?: string;
  hostPort?: number;
  containerPort?: number;
  user?: string;
  password?: string;
  database?: string;
  dataVolume?: string;
  env?: Record<string, string>;
} = {}): Promise<PostgresContainerInfo | null> {
  const {
    name = 'okcms-postgres',
    image = 'postgres:16-alpine',
    hostPort = 5432,
    containerPort = 5432,
    user = 'postgres',
    password = 'postgres',
    database = 'okcms',
    dataVolume = 'okcms_postgres_data',
  } = options;

  try {
    // Create volume if it doesn't exist
    try {
      await $`docker volume create ${dataVolume}`.quiet();
    } catch {
      // Volume might already exist
    }

    // Remove existing container with same name if exists
    const existing = await findPostgresContainer('localhost', hostPort);
    if (existing && existing.name === name) {
      await removeContainer(existing.id, true);
    }

    // Run new container
    await $`docker run -d \
      --name ${name} \
      -e POSTGRES_USER=${user} \
      -e POSTGRES_PASSWORD=${password} \
      -e POSTGRES_DB=${database} \
      -p ${hostPort}:${containerPort} \
      -v ${dataVolume}:/var/lib/postgresql/data \
      --health-cmd "pg_isready -U ${user}" \
      --health-interval 5s \
      --health-timeout 5s \
      --health-retries 5 \
      --restart unless-stopped \
      ${image}`.quiet();

    // Wait for container to be healthy
    await waitForContainerReady(name, 60000);

    // Return container info
    const containers = await findPostgresContainers();
    return containers.find(c => c.name === name) || null;
  } catch (error) {
    console.error('Failed to create PostgreSQL container:', error);
    return null;
  }
}

/**
 * Wait for container to pass healthcheck
 */
export async function waitForContainerReady(
  containerId: string,
  timeoutMs = 30000
): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const inspect = await $`docker inspect ${containerId} --format '{{.State.Health.Status}}'`.quiet();
      const status = inspect.stdout.toString().trim();
      if (status === 'healthy') return true;
      if (status === 'unhealthy') return false;
    } catch {
      // Container might not have healthcheck yet
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  return false;
}

/**
 * Get container logs
 */
export async function getContainerLogs(containerId: string, tail = 50): Promise<string> {
  try {
    const result = await $`docker logs --tail ${tail} ${containerId}`.quiet();
    return result.stdout.toString();
  } catch {
    return '';
  }
}

/**
 * Check if a port is available on host
 */
export async function isPortAvailable(port: number, host = '127.0.0.1'): Promise<boolean> {
  try {
    // Use net module for reliable port checking
    const net = await import('net');
    return await new Promise<boolean>((resolve) => {
      const socket = net.createConnection(port, host);
      socket.on('connect', () => {
        socket.end();
        resolve(false); // Port is in use
      });
      socket.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'ECONNREFUSED') {
          resolve(true); // Port is available
        } else {
          resolve(false);
        }
      });
      socket.setTimeout(2000, () => {
        socket.destroy();
        resolve(false);
      });
    });
  } catch {
    return false;
  }
}