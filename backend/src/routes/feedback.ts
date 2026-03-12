/**
 * Feedback API routes for Developer Feedback Bot
 * 
 * Endpoints:
 * - POST /api/feedback/conversations - Start new conversation
 * - POST /api/feedback/conversations/:id/messages - Send message and get bot response
 * - GET /api/feedback/conversations - Get all conversations (with optional developerName filter)
 * - GET /api/feedback/conversations/:id - Get specific conversation
 */

import { Router, type Request, type Response } from 'express';
import type { ConversationManager } from '../components/conversation-manager.js';

export interface FeedbackRouteDeps {
  conversationManager: ConversationManager;
}

export function createFeedbackRouter(deps: FeedbackRouteDeps): Router {
  const router = Router();
  const { conversationManager } = deps;

  /**
   * POST /api/feedback/conversations - Start new conversation
   * 
   * Request: Empty body
   * Response: 201 with conversation object
   */
  router.post('/api/feedback/conversations', async (_req: Request, res: Response) => {
    try {
      const conversation = await conversationManager.startConversation();
      res.status(201).json(conversation);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to start conversation',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * POST /api/feedback/conversations/:id/messages - Send message and get bot response
   * 
   * Request body: { "text": "developer message" }
   * Response: 200 with { message: Message, conversationId: string }
   * Note: conversationId may differ from request ID if merged with existing conversation
   */
  router.post('/api/feedback/conversations/:id/messages', async (req: Request, res: Response) => {
    const conversationId = req.params.id as string;
    const { text } = req.body as { text?: string };

    // Basic validation: check if text exists and not empty
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({
        error: 'Message text is required and cannot be empty',
      });
      return;
    }

    try {
      const result = await conversationManager.addMessage(conversationId, text.trim());
      res.status(200).json(result);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      
      // Check if conversation not found
      if (errorMsg.includes('not found')) {
        res.status(404).json({
          error: 'Conversation not found',
          details: errorMsg,
        });
        return;
      }

      res.status(500).json({
        error: 'Failed to send message',
        details: errorMsg,
      });
    }
  });

  /**
   * GET /api/feedback/conversations - Get all conversations
   * 
   * Query params: developerName (optional)
   * Response: 200 with array of conversations
   */
  router.get('/api/feedback/conversations', async (req: Request, res: Response) => {
    try {
      const developerName = req.query.developerName as string | undefined;
      
      const filter = developerName ? { developerName } : undefined;
      const conversations = await conversationManager.getAllConversations(filter);
      
      res.status(200).json(conversations);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get conversations',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * GET /api/feedback/conversations/:id - Get specific conversation
   * 
   * Response: 200 with conversation or 404 if not found
   */
  router.get('/api/feedback/conversations/:id', async (req: Request, res: Response) => {
    const conversationId = req.params.id as string;

    try {
      const conversation = await conversationManager.getConversation(conversationId);
      
      if (!conversation) {
        res.status(404).json({
          error: 'Conversation not found',
        });
        return;
      }

      res.status(200).json(conversation);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get conversation',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  return router;
}
