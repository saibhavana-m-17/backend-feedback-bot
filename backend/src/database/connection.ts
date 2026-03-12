/**
 * MongoDB connection manager with retry logic and health checks
 */

import { MongoClient, type Db, type Collection } from 'mongodb';
import pino from 'pino';
import { COLLECTION_NAMES, type ConversationDocument } from './schemas.js';

const logger = pino();

export interface MongoDBHealth {
  connected: boolean;
  latencyMs?: number;
  error?: string;
}

export interface MongoDBConfig {
  url: string;
  dbName: string;
  maxRetries: number;
  retryDelayMs: number;
  serverSelectionTimeoutMs: number;
  connectTimeoutMs: number;
}

export class MongoDBConnectionManager {
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private config: MongoDBConfig;

  constructor(config: MongoDBConfig) {
    this.config = config;
  }

  /**
   * Connect to MongoDB with retry logic
   */
  async connect(): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
      try {
        logger.info(`MongoDB connection attempt ${attempt}/${this.config.maxRetries}`);
        
        this.client = new MongoClient(this.config.url, {
          serverSelectionTimeoutMS: this.config.serverSelectionTimeoutMs,
          connectTimeoutMS: this.config.connectTimeoutMs,
        });
        
        await this.client.connect();
        this.db = this.client.db(this.config.dbName);
        
        // Verify connection
        await this.db.command({ ping: 1 });
        
        // Create indexes
        await this.createIndexes();
        
        logger.info('Successfully connected to MongoDB');
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        logger.warn(`Connection attempt ${attempt} failed: ${lastError.message}`);
        
        if (attempt < this.config.maxRetries) {
          const delayMs = this.config.retryDelayMs * attempt;
          await this.sleep(delayMs);
        }
      }
    }

    const errorMsg = `Failed to connect to MongoDB after ${this.config.maxRetries} attempts: ${lastError?.message}`;
    logger.error(errorMsg);
    throw new Error(errorMsg);
  }

  /**
   * Create MongoDB indexes for common queries
   */
  private async createIndexes(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    const conversations = this.db.collection(COLLECTION_NAMES.conversations);
    
    // Unique index on conversation id
    await conversations.createIndex({ id: 1 }, { unique: true });
    logger.debug('Created unique index on conversations.id');
    
    // Index on developerName for filtering
    await conversations.createIndex({ developerName: 1 });
    logger.debug('Created index on conversations.developerName');
    
    // Index on startTime for sorting (descending)
    await conversations.createIndex({ startTime: -1 });
    logger.debug('Created index on conversations.startTime');
  }

  /**
   * Get the database instance
   */
  getDatabase(): Db {
    if (!this.db) throw new Error('Database not connected');
    return this.db;
  }

  /**
   * Get a collection
   */
  getCollection<T extends ConversationDocument>(name: string): Collection<T> {
    if (!this.db) throw new Error('Database not connected');
    return this.db.collection<T>(name);
  }

  /**
   * Get conversations collection
   */
  conversations(): Collection<ConversationDocument> {
    return this.getCollection<ConversationDocument>(COLLECTION_NAMES.conversations);
  }

  /**
   * Check MongoDB connection health
   */
  async healthCheck(): Promise<MongoDBHealth> {
    if (!this.client || !this.db) {
      return { connected: false, error: 'Not connected' };
    }

    try {
      const start = Date.now();
      await this.db.command({ ping: 1 });
      const latencyMs = Date.now() - start;
      return { connected: true, latencyMs };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Health check failed: ${errorMsg}`);
      return {
        connected: false,
        error: errorMsg,
      };
    }
  }

  /**
   * Check if connected to MongoDB
   */
  isConnected(): boolean {
    return this.client !== null && this.db !== null;
  }

  /**
   * Disconnect from MongoDB
   */
  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.db = null;
      logger.info('Disconnected from MongoDB');
    }
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
