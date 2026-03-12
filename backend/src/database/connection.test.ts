/**
 * Unit tests for MongoDB connection manager
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MongoClient } from 'mongodb';
import { MongoDBConnectionManager, type MongoDBConfig } from './connection.js';

// Mock MongoDB client
vi.mock('mongodb');

describe('MongoDBConnectionManager', () => {
  let connectionManager: MongoDBConnectionManager;
  let mockConfig: MongoDBConfig;

  beforeEach(() => {
    mockConfig = {
      url: 'mongodb://localhost:27017',
      dbName: 'feedback_bot_test',
      maxRetries: 3,
      retryDelayMs: 100,
      serverSelectionTimeoutMs: 5000,
      connectTimeoutMs: 10000,
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create a connection manager with config', () => {
      connectionManager = new MongoDBConnectionManager(mockConfig);
      expect(connectionManager).toBeDefined();
      expect(connectionManager.isConnected()).toBe(false);
    });
  });

  describe('isConnected', () => {
    it('should return false when not connected', () => {
      connectionManager = new MongoDBConnectionManager(mockConfig);
      expect(connectionManager.isConnected()).toBe(false);
    });
  });

  describe('healthCheck', () => {
    it('should return not connected when no client', async () => {
      connectionManager = new MongoDBConnectionManager(mockConfig);
      const health = await connectionManager.healthCheck();
      
      expect(health.connected).toBe(false);
      expect(health.error).toBe('Not connected');
    });
  });

  describe('disconnect', () => {
    it('should handle disconnect when not connected', async () => {
      connectionManager = new MongoDBConnectionManager(mockConfig);
      // Should not throw
      await expect(connectionManager.disconnect()).resolves.toBeUndefined();
    });
  });

  describe('getDatabase', () => {
    it('should throw error when not connected', () => {
      connectionManager = new MongoDBConnectionManager(mockConfig);
      expect(() => connectionManager.getDatabase()).toThrow('Database not connected');
    });
  });

  describe('conversations', () => {
    it('should throw error when not connected', () => {
      connectionManager = new MongoDBConnectionManager(mockConfig);
      expect(() => connectionManager.conversations()).toThrow('Database not connected');
    });
  });
});
