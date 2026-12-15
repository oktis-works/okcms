import { $ } from 'bun';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
import { 
  validatePostgresConnection, 
  getDatabaseUrl, 
  ensurePostgresContainer,
  autoFixDatabaseUrlPort,
  ValidationResult 
} from './validate-db';
import { 
  handleConnectionFailure, 
  promptExternalDatabaseUrl, 
  confirmAutoFixPort, 
  showSuccess, 
  showInfo
} from './prompts';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');

// Find drizzle config - works both in development and when installed as package
function findDrizzleConfig(): string {
  const candidates = [
    // In published package: node_modules/@oktis-works/okcms/drizzle.config.ts
    resolve(__dirname, '../../drizzle.config.ts'),
    // In development: packages/cms/drizzle.config.ts
    resolve(__dirname, '../../drizzle.config.ts'),
    // Fallback: look in node_modules/@oktis-works/okcms
    resolve(__dirname, '../../../node_modules/@oktis-works/okcms/drizzle.config.ts'),
  ];
  
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  
  // Fallback - will error appropriately
  return resolve(__dirname, '../../drizzle.config.ts');
}

const CONFIG = findDrizzleConfig();

interface MigrateOptions {
  push?: boolean;
  skipValidation?: boolean;
  nonInteractive?: boolean;
  dbUrl?: string;
}

/**
 * Update DATABASE_URL in .env file
 */
async function updateEnvDatabaseUrl(newUrl: string): Promise<void> {
  const { readFileSync, writeFileSync, existsSync } = await import('fs');
  const { resolve } = await import('path');
  
  const envPath = resolve(process.cwd(), '.env');
  let content = '';
  
  if (existsSync(envPath)) {
    content = readFileSync(envPath, 'utf-8');
  }
  
  const lines = content.split('\n');
  let found = false;
  
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith('DATABASE_URL=')) {
      lines[i] = `DATABASE_URL="${newUrl}"`;
      found = true;
      break;
    }
  }
  
  if (!found) {
    lines.push(`DATABASE_URL="${newUrl}"`);
  }
  
  writeFileSync(envPath, lines.join('\n') + '\n', 'utf-8');
}

/**
 * Validate database connection before migration
 */
async function validateConnection(
  options: MigrateOptions
): Promise<ValidationResult> {
  const dbUrl = options.dbUrl || await getDatabaseUrl();
  
  console.log('🔍 Validating PostgreSQL connection...');
  const result = await validatePostgresConnection(dbUrl, { timeout: 15000, retries: 1 });
  
  if (result.success) {
    console.log(`✅ Connection OK (${result.connectionType}) - ${result.latencyMs}ms`);
    if (result.containerInfo) {
      console.log(`   Container: ${result.containerInfo.name} (${result.containerInfo.status})`);
    }
    return result;
  }

  // Connection failed - handle based on options
  console.log(`❌ ${result.error?.message}`);
  if (result.error?.suggestion) {
    console.log(`   💡 ${result.error.suggestion}`);
  }

  // Auto-fix port mismatch if possible
  if (result.error?.code === 'CONTAINER_PORT_MISMATCH' && result.containerInfo) {
    const actualPort = result.error.details?.actualHostPort as number;
    if (actualPort && !options.nonInteractive) {
      const confirmed = await confirmAutoFixPort(result.port, actualPort);
      if (confirmed) {
        const newUrl = await autoFixDatabaseUrlPort(dbUrl, actualPort);
        // Update .env file
        await updateEnvDatabaseUrl(newUrl);
        console.log(`✅ Updated .env with port ${actualPort}`);
        // Re-validate with new URL
        return validatePostgresConnection(newUrl, { timeout: 15000, retries: 1 });
      }
    }
  }

  // Non-interactive mode: fail fast
  if (options.nonInteractive) {
    throw new Error(`Database connection failed: ${result.error?.message}`);
  }

  // Interactive recovery
  const action = await handleConnectionFailure(result);
  
  switch (action) {
    case 'retry':
      console.log('\n🔁 Retrying connection...');
      return validateConnection(options);
    
    case 'update-env': {
      const newUrl = await promptExternalDatabaseUrl(dbUrl);
      if (!newUrl) throw new Error('Cancelled');
      await updateEnvDatabaseUrl(newUrl);
      console.log('✅ Updated .env with new DATABASE_URL');
      return validateConnection({ ...options, dbUrl: newUrl });
    }
    
    case 'start-container': {
      if (!result.containerInfo) throw new Error('No container to start');
      showInfo(`Starting container ${result.containerInfo.name}...`);
      const { startContainer } = await import('./docker-utils');
      const started = await startContainer(result.containerInfo.id);
      if (!started) throw new Error('Failed to start container');
      showSuccess(`Container ${result.containerInfo.name} started`);
      // Wait a bit for PostgreSQL to be ready
      await new Promise(r => setTimeout(r, 3000));
      return validateConnection(options);
    }
    
    case 'create-container': {
      const { promptCreateContainerOptions } = await import('./prompts');
      const options_ = await promptCreateContainerOptions();
      if (!options_) throw new Error('Cancelled');
      
      showInfo('Creating PostgreSQL container...');
      const result_ = await ensurePostgresContainer(options_);
      if (!result_) throw new Error('Failed to create container');
      
      showSuccess(`Container created: ${result_.container.name}`);
      await updateEnvDatabaseUrl(result_.url);
      console.log(`✅ Updated .env with new connection URL`);
      return validateConnection({ ...options, dbUrl: result_.url });
    }
    
    case 'external': {
      const newUrl = await promptExternalDatabaseUrl(dbUrl);
      if (!newUrl) throw new Error('Cancelled');
      await updateEnvDatabaseUrl(newUrl);
      console.log('✅ Updated .env with external DATABASE_URL');
      return validateConnection({ ...options, dbUrl: newUrl });
    }
    
    case 'cancel':
    default:
      throw new Error('Database connection validation cancelled by user');
  }
}

async function migrate(options: MigrateOptions = {}): Promise<void> {
  const { push = false, skipValidation = false, nonInteractive = false, dbUrl } = options;

  // 1. Validate connection (unless skipped)
  if (!skipValidation) {
    await validateConnection({ push, nonInteractive, dbUrl });
  }

  // 2. Run migration
  console.log('🗄️  Running database migrations...');

  try {
    if (push) {
      await $`bunx drizzle-kit push --config ${CONFIG}`;
      console.log('✅ Schema pushed to database');
    } else {
      try {
        await $`bunx drizzle-kit migrate --config ${CONFIG}`.quiet();
        console.log('✅ Migrations applied');
      } catch (error) {
        // drizzle-kit migrate exits with code 1 when there are no pending migrations
        // This is expected behavior - treat it as success
        const errorMessage = String(error);
        const exitCode = (error as { exitCode?: number }).exitCode;
        
        if (errorMessage.includes('no pending migrations') || 
            errorMessage.includes('nothing to migrate') ||
            (exitCode === 1 && !errorMessage.toLowerCase().includes('error'))) {
          console.log('✅ No pending migrations (database already up to date)');
        } else {
          throw error;
        }
      }
    }
  } catch (error) {
    console.error('❌ Migration failed:', error);
    if (import.meta.main) {
      process.exit(1);
    } else {
      throw error;
    }
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const options: MigrateOptions = {
    push: args.includes('--push'),
    skipValidation: args.includes('--skip-validation') || args.includes('--no-db-check'),
    nonInteractive: args.includes('--non-interactive'),
    dbUrl: args.find(a => a.startsWith('--db-url='))?.split('=')[1],
  };
  
  await migrate(options);
}

export { migrate };