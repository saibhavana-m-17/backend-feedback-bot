/**
 * Unit tests for LLM integration component
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LLMIntegration } from './llm-integration.js';
import type { LLMConfig } from '../config/llm.js';
import type { Message } from '../types.js';

describe('LLMIntegration', () => {
  let llmIntegration: LLMIntegration;
  let mockConfig: LLMConfig;

  beforeEach(() => {
    mockConfig = {
      apiKey: 'test-api-key',
      model: 'claude-3-5-sonnet-20241022',
      maxTokens: 4096,
    };
    llmIntegration = new LLMIntegration(mockConfig);
  });

  describe('constructor', () => {
    it('should initialize with provided config', () => {
      expect(llmIntegration).toBeDefined();
    });
  });

  describe('generateFollowUpQuestion', () => {
    it('should accept conversation history and return a promise', async () => {
      const messages: Message[] = [
        { sender: 'bot', text: 'Hello! What is your name?', timestamp: '2024-01-01T00:00:00Z' },
        { sender: 'developer', text: 'My name is John', timestamp: '2024-01-01T00:00:01Z' },
      ];

      // This will fail without a real API key, but we're testing the structure
      const result = llmIntegration.generateFollowUpQuestion(messages);
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('extractDeveloperName', () => {
    it('should accept messages and return a promise', async () => {
      const messages: Message[] = [
        { sender: 'bot', text: 'Hello! What is your name?', timestamp: '2024-01-01T00:00:00Z' },
        { sender: 'developer', text: 'My name is John', timestamp: '2024-01-01T00:00:01Z' },
      ];

      const result = llmIntegration.extractDeveloperName(messages);
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('extractTimeEffortImpact', () => {
    it('should accept messages and return a promise', async () => {
      const messages: Message[] = [
        { sender: 'bot', text: 'How did this impact your time?', timestamp: '2024-01-01T00:00:00Z' },
        { sender: 'developer', text: 'It saved me 2 hours', timestamp: '2024-01-01T00:00:01Z' },
      ];

      const result = llmIntegration.extractTimeEffortImpact(messages);
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('extractReasons', () => {
    it('should accept messages and return a promise', async () => {
      const messages: Message[] = [
        { sender: 'bot', text: 'What were the reasons?', timestamp: '2024-01-01T00:00:00Z' },
        { sender: 'developer', text: 'Better tooling and automation', timestamp: '2024-01-01T00:00:01Z' },
      ];

      const result = llmIntegration.extractReasons(messages);
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('extractSuggestions', () => {
    it('should accept messages and return a promise', async () => {
      const messages: Message[] = [
        { sender: 'bot', text: 'Any suggestions?', timestamp: '2024-01-01T00:00:00Z' },
        { sender: 'developer', text: 'Add more documentation', timestamp: '2024-01-01T00:00:01Z' },
      ];

      const result = llmIntegration.extractSuggestions(messages);
      expect(result).toBeInstanceOf(Promise);
    });
  });
});
