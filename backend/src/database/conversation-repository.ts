/**
 * Conversation repository for MongoDB operations
 */

import pino from 'pino';
import { MongoDBConnectionManager } from './connection.js';
import { COLLECTION_NAMES, type ConversationDocument } from './schemas.js';
import type { Conversation } from '../types.js';

const logger = pino();

export class ConversationRepository {
  constructor(private connectionManager: MongoDBConnectionManager) {}

  /**
   * Save a conversation to MongoDB
   */
  async saveConversation(conversation: Conversation): Promise<void> {
    try {
      const collection = this.connectionManager.conversations();
      
      const document: ConversationDocument = {
        id: conversation.id,
        developerName: conversation.developerName,
        messages: conversation.messages,
        extracted_feedback: conversation.extracted_feedback,
        startTime: conversation.startTime,
        endTime: conversation.endTime,
      };

      await collection.insertOne(document as any);
      logger.info(`Saved conversation ${conversation.id}`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to save conversation: ${errorMsg}`);
      throw new Error(`Failed to save conversation: ${errorMsg}`);
    }
  }

  /**
   * Get a conversation by ID
   */
  async getConversationById(id: string): Promise<Conversation | null> {
    try {
      const collection = this.connectionManager.conversations();
      const document = await collection.findOne({ id });

      if (!document) {
        logger.debug(`Conversation ${id} not found`);
        return null;
      }

      return this.documentToConversation(document);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to get conversation ${id}: ${errorMsg}`);
      throw new Error(`Failed to get conversation: ${errorMsg}`);
    }
  }
  /**
   * Get a conversation by developer name
   */
  async getConversationByDeveloperName(developerName: string): Promise<Conversation | null> {
    try {
      const collection = this.connectionManager.conversations();
      const document = await collection.findOne({ developerName });

      if (!document) {
        logger.debug(`Conversation for developer ${developerName} not found`);
        return null;
      }

      return this.documentToConversation(document);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to get conversation for developer ${developerName}: ${errorMsg}`);
      throw new Error(`Failed to get conversation by developer name: ${errorMsg}`);
    }
  }

  /**
   * Get all conversations with optional filtering
   */
  async getAllConversations(filter?: { developerName?: string }): Promise<Conversation[]> {
    try {
      const collection = this.connectionManager.conversations();
      
      const query: Record<string, any> = {};
      if (filter?.developerName) {
        query.developerName = filter.developerName;
      }

      const documents = await collection
        .find(query)
        .sort({ startTime: -1 })
        .toArray();

      return documents.map((doc) => this.documentToConversation(doc));
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to get conversations: ${errorMsg}`);
      throw new Error(`Failed to get conversations: ${errorMsg}`);
    }
  }

  /**
   * Update a conversation
   */
  async updateConversation(id: string, updates: Partial<Conversation>): Promise<void> {
    try {
      const collection = this.connectionManager.conversations();
      
      const result = await collection.updateOne(
        { id },
        { $set: updates }
      );

      if (result.matchedCount === 0) {
        throw new Error(`Conversation ${id} not found`);
      }

      logger.info(`Updated conversation ${id}`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to update conversation ${id}: ${errorMsg}`);
      throw new Error(`Failed to update conversation: ${errorMsg}`);
    }
  }

  /**
   * Convert MongoDB document to Conversation type
   */
  private documentToConversation(doc: ConversationDocument): Conversation {
    return {
      id: doc.id,
      developerName: doc.developerName,
      messages: doc.messages,
      extracted_feedback: doc.extracted_feedback,
      startTime: doc.startTime,
      endTime: doc.endTime,
    };
  }
}
