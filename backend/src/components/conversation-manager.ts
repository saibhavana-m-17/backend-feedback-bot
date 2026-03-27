/**
 * Conversation manager component for managing conversation lifecycle
 */

import { randomUUID } from 'node:crypto';
import pino from 'pino';
import type { Attachment, Conversation, Message } from '../types.js';
import type { ConversationRepository } from '../database/conversation-repository.js';
import type { PromptsLoader } from './prompts-loader.js';
import type { LLMIntegration } from './llm-integration.js';

const logger = pino();

export class ConversationManager {
  private promptsLoader: PromptsLoader;
  private llmIntegration: LLMIntegration;
  private conversationRepository: ConversationRepository;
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

  async startConversation(): Promise<Conversation> {
    try {
      const conversationId = randomUUID();
      const startTime = new Date().toISOString();

      const conversation: Conversation = {
        id: conversationId,
        developerName: '',
        messages: [],
        extracted_feedback: {
          timeEffortImpact: '',
          reasons: [],
          suggestions: [],
        },
        startTime,
      };

      const greeting = this.promptsLoader.getPromptByIndex(0);
      if (!greeting) {
        throw new Error('Greeting prompt not found at index 0');
      }

      const greetingMessage: Message = {
        sender: 'bot',
        text: greeting.text,
        timestamp: new Date().toISOString(),
      };
      conversation.messages.push(greetingMessage);
      this.questionIndexMap.set(conversationId, 1);
      await this.conversationRepository.saveConversation(conversation);
      logger.info({ conversationId }, 'Started new conversation');
      return conversation;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ error: errorMsg }, 'Failed to start conversation');
      throw new Error(`Failed to start conversation: ${errorMsg}`);
    }
  }

  async addMessage(conversationId: string, developerMessage: string, attachment?: Attachment, attachments?: Attachment[]): Promise<{ message: Message; conversationId: string }> {
    try {
      let conversation = await this.conversationRepository.getConversationById(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      const actualConversationId = conversationId;

      const developerMsg: Message = {
        sender: 'developer',
        text: developerMessage,
        timestamp: new Date().toISOString(),
        ...(attachment && { attachment }),
        ...(attachments && attachments.length > 0 && { attachments }),
      };
      conversation.messages.push(developerMsg);

      // First developer message — extract name and send acknowledgment
      if (conversation.messages.length === 2) {
        const developerName = await this.llmIntegration.extractDeveloperName(conversation.messages);
        if (developerName) {
          await this.conversationRepository.updateConversation(conversationId, { developerName });
          conversation.developerName = developerName;
          logger.info({ conversationId, developerName }, 'Captured developer name from first message');
        }

        const greetingPrompt = this.promptsLoader.getPromptByIndex(1);
        const acknowledgmentText = greetingPrompt
          ? greetingPrompt.text.replace('{name}', developerName || 'there')
          : `Thanks ${developerName || 'for sharing'}! Ready to share your feedback?`;

        const acknowledgmentMessage: Message = {
          sender: 'bot',
          text: acknowledgmentText,
          timestamp: new Date().toISOString(),
        };
        conversation.messages.push(acknowledgmentMessage);
        await this.conversationRepository.updateConversation(conversationId, { messages: conversation.messages });
        logger.info({ conversationId }, 'Sent acknowledgment after name extraction');
        return { message: acknowledgmentMessage, conversationId };
      }

      // Second developer message — ask first feedback question
      const currentQuestionIndex = this.questionIndexMap.get(actualConversationId) || 1;
      if (currentQuestionIndex === 1) {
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
        this.questionIndexMap.set(actualConversationId, 2);
        await this.conversationRepository.updateConversation(actualConversationId, { messages: conversation.messages });
        logger.info({ conversationId: actualConversationId, questionIndex: 2, messageCount: conversation.messages.length }, 'Sent first feedback question');
        return { message: firstQuestionMessage, conversationId: actualConversationId };
      }

      // Subsequent messages — generate follow-up or end conversation
      const botResponseText = await this.llmIntegration.generateFollowUpQuestion(conversation.messages);

      if (!botResponseText) {
        // End conversation — extract feedback summary and set endTime
        await this.endConversation(actualConversationId);

        const closingMessage: Message = {
          sender: 'bot',
          text: "That's really helpful — thank you for taking the time, especially in the middle of a sprint. Honest feedback like this is exactly what will help us shape where this goes next. Appreciate it. If you have any files you'd like to upload, feel free to do so using the 📎 button below.",
          timestamp: new Date().toISOString(),
        };
        conversation.messages.push(closingMessage);
        await this.conversationRepository.updateConversation(actualConversationId, { messages: conversation.messages });
        logger.info({ conversationId: actualConversationId }, 'Conversation completed and ended');
        return { message: closingMessage, conversationId: actualConversationId };
      }

      const botResponse: Message = {
        sender: 'bot',
        text: botResponseText,
        timestamp: new Date().toISOString(),
      };
      conversation.messages.push(botResponse);
      await this.conversationRepository.updateConversation(actualConversationId, { messages: conversation.messages });
      logger.info({ conversationId: actualConversationId }, 'Added message and generated bot response');
      return { message: botResponse, conversationId: actualConversationId };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ conversationId, error: errorMsg }, 'Failed to add message');
      throw new Error(`Failed to add message: ${errorMsg}`);
    }
  }

  async getConversation(conversationId: string): Promise<Conversation | null> {
    try {
      return await this.conversationRepository.getConversationById(conversationId);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ conversationId, error: errorMsg }, 'Failed to get conversation');
      throw new Error(`Failed to get conversation: ${errorMsg}`);
    }
  }

  async getAllConversations(filter?: { developerName?: string }): Promise<Conversation[]> {
    try {
      return await this.conversationRepository.getAllConversations(filter);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ filter, error: errorMsg }, 'Failed to get all conversations');
      throw new Error(`Failed to get all conversations: ${errorMsg}`);
    }
  }

  async endConversation(conversationId: string): Promise<void> {
    try {
      const conversation = await this.conversationRepository.getConversationById(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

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

      const endTime = new Date().toISOString();
      await this.conversationRepository.updateConversation(conversationId, {
        developerName: developerName || 'Unknown',
        extracted_feedback: {
          timeEffortImpact,
          reasons,
          suggestions,
          feedbackSummary,
        },
        endTime,
      });

      this.questionIndexMap.delete(conversationId);
      logger.info({ conversationId }, 'Ended conversation and extracted feedback');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error({ conversationId, error: errorMsg }, 'Failed to end conversation');
      throw new Error(`Failed to end conversation: ${errorMsg}`);
    }
  }
}
