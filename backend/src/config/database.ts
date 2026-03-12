/**
 * Database configuration loader
 */

import type { MongoDBConfig } from '../database/index.js';

/**
 * Load MongoDB configuration from environment variables
 */
export function loadDatabaseConfig(): MongoDBConfig {
  const mongodbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/feedback-bot';
  const maxRetries = parseInt(process.env.DB_MAX_RETRIES || '3', 10);
  const retryDelayMs = parseInt(process.env.DB_RETRY_DELAY_MS || '1000', 10);
  const serverSelectionTimeoutMs = parseInt(process.env.DB_SERVER_SELECTION_TIMEOUT_MS || '5000', 10);
  const connectTimeoutMs = parseInt(process.env.DB_CONNECT_TIMEOUT_MS || '10000', 10);

  return {
    url: mongodbUri,
    dbName: 'feedback-bot',
    maxRetries,
    retryDelayMs,
    serverSelectionTimeoutMs,
    connectTimeoutMs,
  };
}

export type { MongoDBConfig };
