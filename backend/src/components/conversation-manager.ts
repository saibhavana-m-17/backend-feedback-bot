/**
 * Conversation manager component for managing conversation lifecycle
 * 
 * Features:
 * - Start new conversation with greeting and first question
 * - Add developer messages and generate bot responses
 * - Retrieve conversations by ID or with filtering
 * - End conversations and extract feedback
 * - Track current question index for predefined question sequencing
 */

import { randomUUID } from 'node:crypto';
import pino from 'pino';
import type { Conversation, Message } from '../types.js';
import type { ConversationRepository } from '../database/conversation-repository.js';
import type { PromptsLoader } from './prompts-loader.js';
import type { LLMIntegration } from './llm-integration.js';

const logger = pino();

/**
 * Conversation manager class
 */
export class ConversationManager {
  private promptsLoader: PromptsLoader;
  private llmIntegration: LLMIntegration;
  private conversationRepository: ConversationRepository;
  
  // Track current question index per conversation (in-memory)
  private questionIndexMap: Map<string, number> = new Map();

  constructor(
    conversationRepository: ConversationRepository,
    promptsLoader: PromptsLoader,
    llmIntegration: LLMIntegration
  ) {
    this.conversationRepository = conversationRepository;
    this.promptsLoader = promptsLoader;
    this.llmIntegration = llmIntegration;
  }

  /**
   * Start a new conversation with greeting only
   * 
   * Flow:
   * 1. Generate unique conversation ID
   * 2. Create initial conversation object with empty messages and extracted_feedback
   * 3. Load greeting from PromptsLoader (index 0)
   * 4. Add greeting as bot message
   * 5. Save conversation to repository
   * 6. Return conversation object
   * 
   * @returns Promise resolving to the new conversation with greeting only
   */
  async startConversation(): Promise<Conversation> {
    try {
      // Generate unique conversation ID
      const conversationId = randomUUID();
      const startTime = new Date().toISOString();

      // Create initial conversation object
      const conversation: Conversation = {
        id: conversationId,
        developerName: '', // Will be extracted later
        messages: [],
        extracted_feedback: {
          timeEffortImpact: '',
          reasons: [],
          suggestions: [],
        },
        startTime,
      };

      // Load greeting from PromptsLoader (index 0)
      const greeting = this.promptsLoader.getPromptByIndex(0);
      if (!greeting) {
        throw new Error('Greeting prompt not found at index 0');
      }

      // Add greeting as bot message
      const greetingMessage: Message = {
        sender: 'bot',
        text: greeting.text,
        timestamp: new Date().toISOString(),
      };
      conversation.messages.push(greetingMessage);

      // Initialize question index to 1 (next question to ask)
      this.questionIndexMap.set(conversationId, 1);

      // Save conversation to repository
      await this.conversationRepository.saveConversation(conversation);

      logger.info({ conversationId }, 'Started new conversation');
      return conversation;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ error: errorMsg }, 'Failed to start conversation');
      throw new Error(`Failed to start conversation: ${errorMsg}`);
    }
  }

  /**
   * Add developer message and generate bot response
   * 
   * Flow:
   * 1. Get conversation from repository
   * 2. Add developer message to conversation
   * 3. Check if this is the first developer message (greeting + first response = 2 messages):
   *    a. Extract developer name
   *    b. Check for existing conversation and merge if found
   *    c. Send the first feedback question (index 1)
   * 4. For subsequent messages, determine next bot response:
   *    a. Try to generate LLM follow-up based on conversation history
   *    b. If LLM returns null, use next predefined question from PromptsLoader
   *    c. If no more predefined questions, end conversation
   * 5. Add bot response to conversation
   * 6. Update conversation in repository
   * 7. Return bot response message with actual conversation ID
   * 
   * @param conversationId - The conversation ID
   * @param developerMessage - The developer's message text
   * @returns Promise resolving to an object with bot response message and actual conversation ID
   */
async addMessage(conversationId: string, developerMessage: string): Promise<{ message: Message; conversationId: string }> {
  try {
    // Get conversation from repository
    let conversation = await this.conversationRepository.getConversationById(conversationId);
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }

    // Check if conversation has already ended
    if (conversation.endTime) {
      throw new Error(`Conversation ${conversationId} has already ended. Please start a new conversation.`);
    }

    let actualConversationId = conversationId;

          // Add developer message to conversation
          const developerMsg: Message = {
            sender: 'developer',
            text: developerMessage,
            timestamp: new Date().toISOString(),
          };
          conversation.messages.push(developerMsg);

//           // Check if this is the first developer message (greeting + first response = 2 messages)
//           if (conversation.messages.length === 2) {
//             // Extract developer name from the first response
//             const developerName = await this.llmIntegration.extractDeveloperName(conversation.messages);
//             if (developerName) {
//               // Check if a conversation already exists for this developer
//               const existingConversation = await this.conversationRepository.getConversationByDeveloperName(developerName);

//               if (existingConversation && existingConversation.id !== conversationId) {
//                 // Found an existing conversation for this developer
//                 logger.info({ 
//                   newConversationId: conversationId, 
//                   existingConversationId: existingConversation.id, 
//                   developerName 
//                 }, 'Merging into existing conversation');

//                 // Merge the current conversation messages into the existing one
//                 // Skip the greeting from the new conversation (first message)
//                 const messagesToMerge = conversation.messages.slice(1);
//                 existingConversation.messages.push(...messagesToMerge);

//                 // Update the existing conversation
//                 await this.conversationRepository.updateConversation(existingConversation.id, {
//                   messages: existingConversation.messages,
//                 });

//                 // Transfer question index to existing conversation
//                 const currentIndex = this.questionIndexMap.get(conversationId);
//                 if (currentIndex !== undefined) {
//                   this.questionIndexMap.set(existingConversation.id, currentIndex);
//                   this.questionIndexMap.delete(conversationId);
//                 }

//                 // Switch to the existing conversation
//                 conversation = existingConversation;
//                 actualConversationId = existingConversation.id;
//               } else {
//                 // No existing conversation, update current one with developer name
//                 await this.conversationRepository.updateConversation(conversationId, {
//                   developerName,
//                 });
//                 conversation.developerName = developerName;
//                 logger.info({ conversationId, developerName }, 'Captured developer name from first message');
//               }
//             }
// const greetingPrompt = this.promptsLoader.getPromptByIndex(1);
//             // Send acknowledgment message
//             let acknowledgmentText = greetingPrompt 
//   ? greetingPrompt.text.replace('{name}', developerName || 'there')
//   : `Thanks ${developerName || 'for sharing'}! Ready to share your feedback?`;

// const acknowledgmentMessage: Message = {
//   sender: 'bot',
//   text: acknowledgmentText,
//   timestamp: new Date().toISOString(),
// };
// conversation.messages.push(acknowledgmentMessage);

//             // Keep question index at 1 (first question will be asked on next user message)
//             // Don't increment yet - we're waiting for the next user message

//             // Update conversation in repository
//             await this.conversationRepository.updateConversation(actualConversationId, {
//               messages: conversation.messages,
//             });

//             logger.info({ conversationId: actualConversationId }, 'Sent acknowledgment after name extraction');
//             return { message: acknowledgmentMessage, conversationId: actualConversationId };
//           }

// Check if this is the first developer message (greeting + first response = 2 messages)
          if (conversation.messages.length === 2) {
            // Extract developer name from the first response
            const developerName = await this.llmIntegration.extractDeveloperName(conversation.messages);
            if (developerName) {
              // Update current conversation with developer name
              await this.conversationRepository.updateConversation(conversationId, {
                developerName,
              });
              conversation.developerName = developerName;
              logger.info({ conversationId, developerName }, 'Captured developer name from first message');
            }

            const greetingPrompt = this.promptsLoader.getPromptByIndex(1);
            // Send acknowledgment message
            let acknowledgmentText = greetingPrompt 
              ? greetingPrompt.text.replace('{name}', developerName || 'there')
              : `Thanks ${developerName || 'for sharing'}! Ready to share your feedback?`;

            const acknowledgmentMessage: Message = {
              sender: 'bot',
              text: acknowledgmentText,
              timestamp: new Date().toISOString(),
            };
            conversation.messages.push(acknowledgmentMessage);

            // Keep question index at 1 (first question will be asked on next user message)
            // Don't increment yet - we're waiting for the next user message

            // Update conversation in repository
            await this.conversationRepository.updateConversation(conversationId, {
              messages: conversation.messages,
            });

            logger.info({ conversationId }, 'Sent acknowledgment after name extraction');
            return { message: acknowledgmentMessage, conversationId: conversationId };
          }

          // Check if this is the second developer message (after acknowledgment, messages.length === 4)
          // This is when we ask the first feedback question
          const currentQuestionIndex = this.questionIndexMap.get(actualConversationId) || 1;
          if (currentQuestionIndex === 1) {
            // Load and send the first feedback question (index 1)
            const firstQuestion = await this.llmIntegration.generateFollowUpQuestion(conversation.messages);
           if (!firstQuestion) {
              throw new Error('Failed to generate first question from Claude');
            }

            const firstQuestionMessage: Message = {
              sender: 'bot',
              text: firstQuestion,
              timestamp: new Date().toISOString(),
            };
            conversation.messages.push(firstQuestionMessage);

            // Update question index to 2 (next question after the first one)
            this.questionIndexMap.set(actualConversationId, 2);

            // Update conversation in repository
            await this.conversationRepository.updateConversation(actualConversationId, {
              messages: conversation.messages,
            });
            logger.info({ conversationId: actualConversationId, questionIndex: 2, messageCount: conversation.messages.length }, 'Sent first feedback question');
            return { message: firstQuestionMessage, conversationId: actualConversationId };
          }

          // For subsequent messages, determine next bot response
          let botResponseText: string | null = null;

          // Try to generate LLM follow-up
          // botResponseText = await this.llmIntegration.generateFollowUpQuestion(conversation.messages);

          // // If LLM returns null, use next predefined question
          // if (!botResponseText) {
          //   const currentIndex = this.questionIndexMap.get(actualConversationId) || 2;
          //   const nextQuestion = this.promptsLoader.getPromptByIndex(currentIndex);

          //   if (nextQuestion) {
          //     botResponseText = nextQuestion.text;
          //     // Increment question index for next time
          //     this.questionIndexMap.set(actualConversationId, currentIndex + 1);
          //   } else {
          //     // No more predefined questions, end conversation
          //     await this.endConversation(actualConversationId);

          //     // Return a closing message
          //     const closingMessage: Message = {
          //       sender: 'bot',
          //       text: 'Thank you for your feedback! This conversation has ended.',
          //       timestamp: new Date().toISOString(),
          //     };
          //     conversation.messages.push(closingMessage);
          //     await this.conversationRepository.updateConversation(actualConversationId, {
          //       messages: conversation.messages,
          //     });

          //     return { message: closingMessage, conversationId: actualConversationId };
          //   }
          // }
          botResponseText = await this.llmIntegration.generateFollowUpQuestion(conversation.messages);

// If LLM returns null, conversation is complete
if (!botResponseText) {
  // End conversation and generate summary
  await this.endConversation(actualConversationId);

  // Return a closing message
  const closingMessage: Message = {
    sender: 'bot',
    text: "That's really helpful — thank you for taking the time, especially in the middle of a sprint. Honest feedback like this is exactly what will help us shape where this goes next. Appreciate it.",
    timestamp: new Date().toISOString(),
  };
  conversation.messages.push(closingMessage);
  await this.conversationRepository.updateConversation(actualConversationId, {
    messages: conversation.messages,
  });
logger.info({ conversationId: actualConversationId }, 'Conversation completed and ended');
  return { message: closingMessage, conversationId: actualConversationId };
}

          // Add bot response to conversation
          const botResponse: Message = {
            sender: 'bot',
            text: botResponseText,
            timestamp: new Date().toISOString(),
          };
          conversation.messages.push(botResponse);

          // Update conversation in repository
          await this.conversationRepository.updateConversation(actualConversationId, {
            messages: conversation.messages,
          });

          logger.info({ conversationId: actualConversationId }, 'Added message and generated bot response');
          return { message: botResponse, conversationId: actualConversationId };
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          logger.error({ conversationId, error: errorMsg }, 'Failed to add message');
          throw new Error(`Failed to add message: ${errorMsg}`);
        }
      }

  /**
   * Get conversation by ID
   * 
   * @param conversationId - The conversation ID
   * @returns Promise resolving to the conversation, or null if not found
   */
  async getConversation(conversationId: string): Promise<Conversation | null> {
    try {
      return await this.conversationRepository.getConversationById(conversationId);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ conversationId, error: errorMsg }, 'Failed to get conversation');
      throw new Error(`Failed to get conversation: ${errorMsg}`);
    }
  }

  /**
   * Get all conversations with optional filtering and sorting
   * 
   * @param filter - Optional filter object with developerName
   * @returns Promise resolving to array of conversations sorted by startTime descending
   */
  async getAllConversations(filter?: { developerName?: string }): Promise<Conversation[]> {
    try {
      return await this.conversationRepository.getAllConversations(filter);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ filter, error: errorMsg }, 'Failed to get all conversations');
      throw new Error(`Failed to get all conversations: ${errorMsg}`);
    }
  }

  /**
   * End conversation and extract feedback
   * 
   * Flow:
   * 1. Get conversation from repository
   * 2. Extract feedback using LLMIntegration:
   *    - extractDeveloperName()
   *    - extractTimeEffortImpact()
   *    - extractReasons()
   *    - extractSuggestions()
   * 3. Update conversation with extracted_feedback and endTime
   * 4. Save to repository
   * 
   * @param conversationId - The conversation ID
   * @returns Promise resolving when conversation is ended
   */
  async endConversation(conversationId: string): Promise<void> {
    try {
      // Get conversation from repository
      const conversation = await this.conversationRepository.getConversationById(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      // Extract feedback using LLMIntegration
      // Only extract developer name if not already set
      // Generate structured feedback summary
const feedbackSummary = await this.llmIntegration.generateFeedbackSummary(conversation.messages);

      const developerNamePromise = conversation.developerName 
        ? Promise.resolve(conversation.developerName)
        : this.llmIntegration.extractDeveloperName(conversation.messages);

      const [developerName, timeEffortImpact, reasons, suggestions] = await Promise.all([
        developerNamePromise,
        this.llmIntegration.extractTimeEffortImpact(conversation.messages),
        this.llmIntegration.extractReasons(conversation.messages),
        this.llmIntegration.extractSuggestions(conversation.messages),
      ]);

      // Update conversation with extracted_feedback and endTime
      const endTime = new Date().toISOString();
      await this.conversationRepository.updateConversation(conversationId, {
  developerName: developerName || 'Unknown',
  extracted_feedback: {
    timeEffortImpact,
    reasons,
    suggestions,
    feedbackSummary, // Add this line
  },
  endTime,
});


      // Clean up question index map
      this.questionIndexMap.delete(conversationId);

      logger.info({ conversationId }, 'Ended conversation and extracted feedback');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ conversationId, error: errorMsg }, 'Failed to end conversation');
      throw new Error(`Failed to end conversation: ${errorMsg}`);
    }
  }
}
