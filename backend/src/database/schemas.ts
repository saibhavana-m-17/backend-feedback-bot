/**
 * MongoDB document schemas and type definitions for Developer Feedback Bot
 */

import type { Document } from 'mongodb';

/**
 * MongoDB collection names
 */
export const COLLECTION_NAMES = {
  conversations: 'conversations',
} as const;

/**
 * Represents a file attachment associated with a message
 */
export interface AttachmentSchema {
  originalFilename: string;
  storedFilename: string;
  fileSize: number;
  mimeType: string;
  uploadTimestamp: string;
  conversationId: string;
}

/**
 * Represents a message in a conversation
 */
export interface MessageSchema {
  sender: 'developer' | 'bot';
  text: string;
  timestamp: string; // ISO 8601 format
  attachment?: AttachmentSchema;
}

/**
 * Represents extracted feedback from a conversation
 */
export interface ExtractedFeedbackSchema {
  timeEffortImpact: string;
  reasons: string[];
  suggestions: string[];
}

/**
 * MongoDB document for a conversation
 */
export interface ConversationDocument extends Document {
  id: string; // Unique conversation identifier
  developerName: string;
  messages: MessageSchema[];
  extracted_feedback: ExtractedFeedbackSchema;
  startTime: string; // ISO 8601 format
  endTime?: string; // ISO 8601 format (optional)
}
