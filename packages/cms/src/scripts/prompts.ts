import { 
  select, 
  confirm, 
  text, 
  intro, 
  log, 
  isCancel,
  cancel,
} from '@clack/prompts';
import { ValidationResult } from './validate-db';

/**
 * Display connection validation result and offer recovery options
 */
export async function handleConnectionFailure(
  result: ValidationResult
): Promise<'retry' | 'update-env' | 'start-container' | 'create-container' | 'external' | 'cancel'> {
  intro('🔴 PostgreSQL Connection Failed');
  
  log.error(result.error?.message || 'Unknown connection error');
  
  if (result.error?.suggestion) {
    log.info(result.error.suggestion);
  }

  // Determine available actions based on error and context
  const actions = buildActions(result);

  if (actions.length === 0) {
    log.error('No recovery options available');
    return 'cancel';
  }

  const choice = await select({
    message: 'What would you like to do?',
    options: actions,
  });

  if (isCancel(choice)) {
    cancel('Operation cancelled');
    return 'cancel';
  }

  return choice as 'retry' | 'update-env' | 'start-container' | 'create-container' | 'external' | 'cancel';
}

/**
 * Build available actions based on validation result
 */
function buildActions(result: ValidationResult): Array<{ value: string; label: string; hint?: string }> {
  const actions: Array<{ value: string; label: string; hint?: string }> = [];
  const { error, connectionType, containerInfo } = result;

  // Always offer retry
  actions.push({ value: 'retry', label: '🔁 Try connecting again', hint: 'In case it was a temporary issue' });

  // Container-specific actions
  if (connectionType === 'local-container' || connectionType === 'named-container') {
    if (containerInfo) {
      if (containerInfo.status === 'stopped' || containerInfo.status === 'exited' || containerInfo.status === 'created') {
        actions.push({ 
          value: 'start-container', 
          label: `▶️  Start container "${containerInfo.name}"`, 
          hint: `Status: ${containerInfo.status}` 
        });
      }
      
      if (error?.code === 'CONTAINER_PORT_MISMATCH') {
        const actualPort = error.details?.actualHostPort as number;
        actions.push({ 
          value: 'update-env', 
          label: `✏️  Update .env to use port ${actualPort}`, 
          hint: `Container maps 5432 → ${actualPort}` 
        });
      }

      actions.push({ 
        value: 'create-container', 
        label: '🔄 Recreate container (⚠️ destroys data)', 
        hint: 'Fresh container with correct port mapping' 
      });
    } else {
      // No container found
      actions.push({ 
        value: 'create-container', 
        label: '🐳 Create PostgreSQL container', 
        hint: 'Creates okcms-postgres with defaults (port 5432)' 
      });
    }
  }

  // External connection actions
  if (connectionType === 'external') {
    actions.push({ 
      value: 'external', 
      label: '🔧 Update DATABASE_URL (external DB)', 
      hint: 'Provide new connection string for managed DB (RDS, Supabase, Neon, etc.)' 
    });
  }

  // For any local connection, offer external as fallback
  if (connectionType !== 'external') {
    actions.push({ 
      value: 'external', 
      label: '🔧 Use external PostgreSQL instead', 
      hint: 'Connect to RDS, Supabase, Neon, or other managed DB' 
    });
  }

  actions.push({ value: 'cancel', label: '❌ Cancel update' });

  return actions;
}

/**
 * Prompt for external DATABASE_URL
 */
export async function promptExternalDatabaseUrl(currentUrl?: string): Promise<string | null> {
  const url = await text({
    message: 'Enter PostgreSQL connection string:',
    placeholder: 'postgresql://user:pass@host:5432/database?sslmode=require',
    defaultValue: currentUrl,
    validate: (value: string | undefined) => {
      if (!value || (!value.startsWith('postgresql://') && !value.startsWith('postgres://'))) {
        return 'Must be a valid postgresql:// URL';
      }
      try {
        new URL(value);
      } catch {
        return 'Invalid URL format';
      }
      return undefined;
    },
  });

  if (isCancel(url)) {
    cancel('Cancelled');
    return null;
  }

  return url;
}

/**
 * Confirm auto-fix of DATABASE_URL port
 */
export async function confirmAutoFixPort(currentPort: number, actualPort: number): Promise<boolean> {
  const confirmed = await confirm({
    message: `DATABASE_URL uses port ${currentPort}, but container maps to ${actualPort}. Update .env automatically?`,
    initialValue: true,
  });

  if (isCancel(confirmed)) {
    cancel('Cancelled');
    return false;
  }

  return confirmed;
}

/**
 * Prompt to create new container with custom options
 */
export async function promptCreateContainerOptions(): Promise<{
  name: string;
  port: number;
  user: string;
  password: string;
  database: string;
} | null> {
  intro('🐳 Create PostgreSQL Container');

  const name = await text({
    message: 'Container name:',
    defaultValue: 'okcms-postgres',
    validate: (v: string | undefined) => v ? undefined : 'Name is required',
  });
  if (isCancel(name)) return null;

  const port = await text({
    message: 'Host port (container port 5432 will be mapped to this):',
    defaultValue: '5432',
    validate: (v: string | undefined) => {
      if (!v) return 'Port is required';
      const n = parseInt(v, 10);
      if (isNaN(n) || n < 1 || n > 65535) return 'Invalid port (1-65535)';
      return undefined;
    },
  });
  if (isCancel(port)) return null;

  const user = await text({
    message: 'PostgreSQL username:',
    defaultValue: 'postgres',
  });
  if (isCancel(user)) return null;

  const password = await text({
    message: 'PostgreSQL password:',
    defaultValue: 'postgres',
  });
  if (isCancel(password)) return null;

  const database = await text({
    message: 'Database name:',
    defaultValue: 'okcms',
  });
  if (isCancel(database)) return null;

  const confirmed = await confirm({
    message: `Create container "${name}" on port ${port} with user "${user}"?`,
    initialValue: true,
  });
  if (isCancel(confirmed) || !confirmed) return null;

  return { name, port: parseInt(port, 10), user, password, database };
}

/**
 * Show success message
 */
export function showSuccess(message: string): void {
  log.success(message);
}

/**
 * Show info message
 */
export function showInfo(message: string): void {
  log.info(message);
}

/**
 * Show warning message
 */
export function showWarning(message: string): void {
  log.warn(message);
}

/**
 * Show error message
 */
export function showError(message: string): void {
  log.error(message);
}