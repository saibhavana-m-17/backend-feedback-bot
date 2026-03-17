/**
 * Core TypeScript interfaces for the Developer Feedback Bot
 */

/**
 * Represents a single message in a conversation
 */
/**
 * Represents a file attachment associated with a message
 */
export interface Attachment {
  originalFilename: string;
  storedFilename: string;
  fileSize: number;
  mimeType: string;
  uploadTimestamp: string;
  conversationId: string;
}

export interface Message {
  sender: "developer" | "bot";
  text: string;
  timestamp: string; // ISO 8601 format
  attachment?: Attachment;
  attachments?: Attachment[];
}

/**
 * Represents extracted feedback information from a conversation
 */
export interface ExtractedFeedback {
  timeEffortImpact: string;
  reasons: string[];
  suggestions: string[];
  feedbackSummary?: any; // Add this line
}


/**
 * Represents a complete conversation between a developer and the bot
 */
export interface Conversation {
  id: string;
  developerName: string;
  messages: Message[];
  extracted_feedback: ExtractedFeedback;
  startTime: string; // ISO 8601 format
  endTime?: string; // ISO 8601 format (optional)
}

/**
 * Represents a question in the prompts configuration
 */
export interface Prompt {
  id: string;
  text: string;
}

/**
 * Represents the prompts configuration file structure
 */
export interface PromptsConfig {
  prompts: Prompt[];
}
