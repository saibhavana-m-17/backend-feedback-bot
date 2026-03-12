/**
 * Unit tests for conversation repository
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConversationRepository } from './conversation-repository.js';
import type { MongoDBConnectionManager } from './connection.js';
import type { Conversation } from '../types.js';

describe('ConversationRepository', () => {
  let repository: ConversationRepository;
  let mockConnectionManager: any;

  beforeEach(() => {
    mockConnectionManager = {
      conversations: vi.fn(),
    };
    repository = new ConversationRepository(mockConnectionManager);
  });

  describe('saveConversation', () => {
    it('should save a conversation to MongoDB', async () => {
      const mockInsertOne = vi.fn().mockResolvedValue({ insertedId: 'test-id' });
      mockConnectionManager.conversations.mockReturnValue({
        insertOne: mockInsertOne,
      });

      const conversation: Conversation = {
        id: 'conv-1',
        developerName: 'John Doe',
        messages: [
          {
            sender: 'bot',
            text: 'Hello!',
            timestamp: '2024-01-01T00:00:00Z',
          },
          {
            sender: 'developer',
            text: 'Hi there!',
            timestamp: '2024-01-01T00:00:01Z',
          },
        ],
        extracted_feedback: {
          timeEffortImpact: 'Saved 2 hours',
          reasons: ['Automated testing'],
          suggestions: ['Add more features'],
        },
        startTime: '2024-01-01T00:00:00Z',
      };

      await repository.saveConversation(conversation);

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'conv-1',
          developerName: 'John Doe',
        })
      );
    });

    it('should throw error on save failure', async () => {
      const mockInsertOne = vi.fn().mockRejectedValue(new Error('Insert failed'));
      mockConnectionManager.conversations.mockReturnValue({
        insertOne: mockInsertOne,
      });

      const conversation: Conversation = {
        id: 'conv-1',
        developerName: 'John Doe',
        messages: [],
        extracted_feedback: {
          timeEffortImpact: '',
          reasons: [],
          suggestions: [],
        },
        startTime: '2024-01-01T00:00:00Z',
      };

      await expect(repository.saveConversation(conversation)).rejects.toThrow(
        'Failed to save conversation'
      );
    });
  });

  describe('getConversationById', () => {
    it('should retrieve a conversation by ID', async () => {
      const mockConversation = {
        id: 'conv-1',
        developerName: 'John Doe',
        messages: [],
        extracted_feedback: {
          timeEffortImpact: 'Saved 2 hours',
          reasons: [],
          suggestions: [],
        },
        startTime: '2024-01-01T00:00:00Z',
      };

      const mockFindOne = vi.fn().mockResolvedValue(mockConversation);
      mockConnectionManager.conversations.mockReturnValue({
        findOne: mockFindOne,
      });

      const result = await repository.getConversationById('conv-1');

      expect(result).toEqual(mockConversation);
      expect(mockFindOne).toHaveBeenCalledWith({ id: 'conv-1' });
    });

    it('should return null when conversation not found', async () => {
      const mockFindOne = vi.fn().mockResolvedValue(null);
      mockConnectionManager.conversations.mockReturnValue({
        findOne: mockFindOne,
      });

      const result = await repository.getConversationById('nonexistent');

      expect(result).toBeNull();
    });

    it('should throw error on retrieval failure', async () => {
      const mockFindOne = vi.fn().mockRejectedValue(new Error('Query failed'));
      mockConnectionManager.conversations.mockReturnValue({
        findOne: mockFindOne,
      });

      await expect(repository.getConversationById('conv-1')).rejects.toThrow(
        'Failed to get conversation'
      );
    });
  });

  describe('getAllConversations', () => {
    it('should retrieve all conversations sorted by startTime descending', async () => {
      const mockConversations = [
        {
          id: 'conv-2',
          developerName: 'Jane Doe',
          startTime: '2024-01-02T00:00:00Z',
        },
        {
          id: 'conv-1',
          developerName: 'John Doe',
          startTime: '2024-01-01T00:00:00Z',
        },
      ];

      const mockToArray = vi.fn().mockResolvedValue(mockConversations);
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray });
      const mockFind = vi.fn().mockReturnValue({ sort: mockSort });

      mockConnectionManager.conversations.mockReturnValue({
        find: mockFind,
      });

      const result = await repository.getAllConversations();

      expect(result).toEqual(mockConversations);
      expect(mockFind).toHaveBeenCalledWith({});
      expect(mockSort).toHaveBeenCalledWith({ startTime: -1 });
    });

    it('should filter conversations by developerName', async () => {
      const mockConversations = [
        {
          id: 'conv-1',
          developerName: 'John Doe',
          startTime: '2024-01-01T00:00:00Z',
        },
      ];

      const mockToArray = vi.fn().mockResolvedValue(mockConversations);
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray });
      const mockFind = vi.fn().mockReturnValue({ sort: mockSort });

      mockConnectionManager.conversations.mockReturnValue({
        find: mockFind,
      });

      const result = await repository.getAllConversations({ developerName: 'John Doe' });

      expect(result).toEqual(mockConversations);
      expect(mockFind).toHaveBeenCalledWith({ developerName: 'John Doe' });
    });

    it('should throw error on retrieval failure', async () => {
      const mockFind = vi.fn().mockRejectedValue(new Error('Query failed'));
      mockConnectionManager.conversations.mockReturnValue({
        find: mockFind,
      });

      await expect(repository.getAllConversations()).rejects.toThrow(
        'Failed to get conversations'
      );
    });
  });

  describe('updateConversation', () => {
    it('should update a conversation', async () => {
      const mockUpdateOne = vi.fn().mockResolvedValue({ matchedCount: 1 });
      mockConnectionManager.conversations.mockReturnValue({
        updateOne: mockUpdateOne,
      });

      const updates: Partial<Conversation> = {
        endTime: '2024-01-01T00:30:00Z',
      };

      await repository.updateConversation('conv-1', updates);

      expect(mockUpdateOne).toHaveBeenCalledWith(
        { id: 'conv-1' },
        { $set: updates }
      );
    });

    it('should throw error when conversation not found', async () => {
      const mockUpdateOne = vi.fn().mockResolvedValue({ matchedCount: 0 });
      mockConnectionManager.conversations.mockReturnValue({
        updateOne: mockUpdateOne,
      });

      await expect(
        repository.updateConversation('nonexistent', { endTime: '2024-01-01T00:30:00Z' })
      ).rejects.toThrow('Conversation nonexistent not found');
    });

    it('should throw error on update failure', async () => {
      const mockUpdateOne = vi.fn().mockRejectedValue(new Error('Update failed'));
      mockConnectionManager.conversations.mockReturnValue({
        updateOne: mockUpdateOne,
      });

      await expect(
        repository.updateConversation('conv-1', { endTime: '2024-01-01T00:30:00Z' })
      ).rejects.toThrow('Failed to update conversation');
    });
  });
});
