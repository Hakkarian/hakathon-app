/**
 * Database Configuration - Prisma Client with Connection Pooling
 * Classic Web Chat Server
 *
 * Features:
 * - Connection pooling optimized for PostgreSQL
 * - Query logging for development
 * - Event handlers for connection management
 * - Graceful shutdown support
 * - Soft delete middleware support
 */

import { PrismaClient } from '@prisma/client';
import logger from './logger';

// Connection pool configuration from environment
const poolConfig = {
  min: parseInt(process.env.DATABASE_POOL_MIN || '5', 10),
  max: parseInt(process.env.DATABASE_POOL_MAX || '20', 10),
  timeout: parseInt(process.env.DATABASE_POOL_TIMEOUT || '30', 10),
  idleTimeout: parseInt(process.env.DATABASE_IDLE_TIMEOUT || '300000', 10),
};

// Initialize Prisma client with logging and connection options
const prisma = new PrismaClient({
  // Logging configuration - different levels for dev/prod
  log: process.env.NODE_ENV === 'development'
    ? [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ]
    : [
        { emit: 'stdout', level: 'error' },
        { emit: 'stdout', level: 'warn' },
      ],

  // Connection options
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },

  // Client options for connection pool
  // Note: These are passed through connection string parameters
});

// Query logging for development
if (process.env.NODE_ENV === 'development') {
  // @ts-ignore - Prisma event types
  prisma.$on('query', (e: any) => {
    logger.debug('Prisma Query', {
      query: e.query,
      params: e.params,
      duration: `${e.duration}ms`,
    });
  });
}

// @ts-ignore
prisma.$on('info', (e: any) => {
  logger.info('Prisma Info', { message: e.message });
});

// @ts-ignore
prisma.$on('warn', (e: any) => {
  logger.warn('Prisma Warning', { message: e.message });
});

// @ts-ignore
prisma.$on('error', (e: any) => {
  logger.error('Prisma Error', { message: e.message });
});

/**
 * Soft Delete Middleware
 * Automatically filters out deleted records on find operations
 * and sets deleted flag on delete operations
 */
prisma.$use(async (params, next) => {
  const modelsWithSoftDelete = ['Message']; // Only Message has soft delete for now

  // Skip soft delete handling if model doesn't support it
  if (!modelsWithSoftDelete.includes(params.model || '')) {
    return next(params);
  }

  const { model, action, args } = params;

  // Handle delete action - convert to soft delete
  if (action === 'delete') {
    // Convert to update
    params.action = 'update';
    params.args = {
      ...args,
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    };
  }

  // Handle deleteMany - convert to updateMany
  if (action === 'deleteMany') {
    params.action = 'updateMany';
    params.args = {
      ...args,
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    };
  }

  // Filter out deleted records on find operations
  if (action.startsWith('find')) {
    if (!args.where) args.where = {};

    // Only filter on non-aggregate queries
    if (action !== 'findFirstOrThrow' && action !== 'findUniqueOrThrow') {
      args.where = {
        ...args.where,
        isDeleted: false,
      };
    }
  }

  // Filter out deleted records on count
  if (action === 'count') {
    if (!args.where) args.where = {};
    args.where = {
      ...args.where,
      isDeleted: false,
    };
  }

  return next(params);
});

/**
 * Health check function for database connection
 */
export async function checkDatabaseHealth(): Promise<{
  status: 'healthy' | 'unhealthy';
  latency: number;
  message?: string;
}> {
  const start = Date.now();
  try {
    // Simple query to test connection
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: 'healthy',
      latency: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      latency: Date.now() - start,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Graceful shutdown - disconnect from database
 */
export async function disconnectDatabase(): Promise<void> {
  logger.info('Disconnecting from database...');
  await prisma.$disconnect();
  logger.info('Database disconnected');
}

/**
 * Connection pool stats (if available)
 */
export async function getConnectionStats(): Promise<{
  connections: number;
  idle: number;
  waiting: number;
} | null> {
  try {
    // This would require pg_stat_activity query or similar
    // Placeholder for connection monitoring
    return {
      connections: poolConfig.max,
      idle: poolConfig.min,
      waiting: 0,
    };
  } catch {
    return null;
  }
}

/**
 * Execute a transaction with automatic rollback on error
 */
export async function withTransaction<T>(
  callback: (prisma: PrismaClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    return callback(tx as unknown as PrismaClient);
  }, {
    isolationLevel: 'Serializable', // Highest isolation level
    maxWait: 5000, // 5 seconds max wait for transaction
    timeout: 30000, // 30 seconds timeout
  });
}

// Export the configured Prisma client
export default prisma;

// Re-export Prisma types for convenience
export * from '@prisma/client';
