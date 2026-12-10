import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../../../shared/schema';
import { APP_CONFIG } from '../config';
import {
  MemoryVaultRepository,
  PostgresVaultRepository,
  type VaultRepository,
} from './repository';
import { seedDatabase } from './seedData';

let activeRepo: VaultRepository | null = null;
let activeDbMode: 'postgres' | 'memory' = 'memory';
let activePool: Pool | null = null;

/**
 * Initializes the database connection (PostgreSQL via Drizzle ORM when reachable,
 * or deterministic MemoryVaultRepository fallback) and runs idempotent seeding.
 */
export async function initDatabase(options?: { forceMemory?: boolean }): Promise<{
  repo: VaultRepository;
  mode: 'postgres' | 'memory';
}> {
  if (activeRepo && !options?.forceMemory) {
    return { repo: activeRepo, mode: activeDbMode };
  }

  const shouldTryPostgres =
    !options?.forceMemory &&
    APP_CONFIG.nodeEnv !== 'test' &&
    Boolean(APP_CONFIG.databaseUrl);

  if (shouldTryPostgres) {
    try {
      const pool = new Pool({
        connectionString: APP_CONFIG.databaseUrl,
        connectionTimeoutMillis: 1500,
      });
      await pool.query('SELECT 1');
      const db = drizzle(pool, { schema });
      const pgRepo = new PostgresVaultRepository(db);
      await seedDatabase(pgRepo);
      activePool = pool;
      activeRepo = pgRepo;
      activeDbMode = 'postgres';
      return { repo: pgRepo, mode: 'postgres' };
    } catch {
      // Gracefully fall back to deterministic in-memory repository when Postgres isn't running
    }
  }

  const memRepo = new MemoryVaultRepository();
  await seedDatabase(memRepo);
  activeRepo = memRepo;
  activeDbMode = 'memory';
  return { repo: memRepo, mode: 'memory' };
}

/**
 * Returns the active VaultRepository instance, initializing in-memory store if needed.
 */
export function getRepo(): VaultRepository {
  if (!activeRepo) {
    const memRepo = new MemoryVaultRepository();
    activeRepo = memRepo;
    activeDbMode = 'memory';
  }
  return activeRepo;
}

/**
 * Returns the active storage backend mode (`postgres` or `memory`).
 */
export function getDbMode(): 'postgres' | 'memory' {
  return activeDbMode;
}

/**
 * Closes any active PostgreSQL connection pool cleanly.
 */
export async function closeDatabase(): Promise<void> {
  if (activePool) {
    await activePool.end();
    activePool = null;
  }
}
