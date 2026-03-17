/**
 * Upload-aware routes for file attachments in feedback conversations.
 *
 * Endpoints:
 * - POST /api/feedback/conversations/:id/messages — multipart form (optional file + text)
 * - GET  /api/feedback/files/:storedFilename       — serve a stored file
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import multer, { MulterError } from 'multer';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { ConversationManager } from '../components/conversation-manager.js';
import type { FileStorageService } from '../components/file-storage.js';
import type { Attachment } from '../types.js';

export interface UploadRouteDeps {
  conversationManager: ConversationManager;
  fileStorageService: FileStorageService;
}

export function createUploadRouter(deps: UploadRouteDeps): Router {
  const router = Router();
  const { conversationManager, fileStorageService } = deps;

  // --- Multer configuration ---
  const uploadDir = fileStorageService.getFilePath('');

  const storage = multer.diskStorage({
    destination(_req, _file, cb) {
      cb(null, uploadDir);
    },
    filename(_req, file, cb) {
      const ext = path.extname(file.originalname);
      cb(null, `${randomUUID()}${ext}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  });

  // ---------------------------------------------------------------------------
  // POST /api/feedback/conversations/:id/messages
  // Accepts multipart form with optional `file` and `text` fields.
  // ---------------------------------------------------------------------------
  router.post(
    '/api/feedback/conversations/:id/messages',
    upload.array('files', 10),
    async (req: Request, res: Response) => {
      const conversationId = req.params.id as string;
      const text = (req.body?.text as string | undefined)?.trim() ?? '';
      const files = req.files as Express.Multer.File[] | undefined;
      const hasFiles = files && files.length > 0;

      // Require at least a file or non-empty text
      if (!hasFiles && text.length === 0) {
        res.status(400).json({
          error: 'Message text is required when no file is attached',
        });
        return;
      }

      try {
        // Build attachment metadata for uploaded files
        let attachments: Attachment[] | undefined;
        if (hasFiles) {
          attachments = files.map(file => ({
            originalFilename: file.originalname,
            storedFilename: file.filename,
            fileSize: file.size,
            mimeType: file.mimetype,
            uploadTimestamp: new Date().toISOString(),
            conversationId,
          }));
        }

        // Delegate to ConversationManager
        const fileNames = hasFiles ? files.map(f => f.originalname).join(', ') : '';
        const messageText = text || fileNames;
        const result = await conversationManager.addMessage(conversationId, messageText, undefined, attachments);

        res.status(200).json(result);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);

        if (errorMsg.includes('not found')) {
          res.status(404).json({ error: 'Conversation not found', details: errorMsg });
          return;
        }

        res.status(500).json({ error: 'Failed to send message', details: errorMsg });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // GET /api/feedback/files/:storedFilename
  // Serves a stored file with correct MIME type and Content-Disposition.
  // ---------------------------------------------------------------------------
  router.get(
    '/api/feedback/files/:storedFilename',
    async (req: Request, res: Response) => {
      const storedFilename = req.params.storedFilename as string;

      const exists = await fileStorageService.fileExists(storedFilename);
      if (!exists) {
        res.status(404).json({ error: 'File not found' });
        return;
      }

      const filePath = fileStorageService.getFilePath(storedFilename);

      // Derive MIME type from extension (Express/send will set Content-Type)
      // Set Content-Disposition with the stored filename as a fallback for the
      // original name. The original name mapping will be available once
      // attachment metadata is persisted (Task 4+). For now, use the stored name.
      res.download(filePath, storedFilename, (err) => {
        if (err && !res.headersSent) {
          res.status(500).json({ error: 'Failed to serve file' });
        }
      });
    },
  );

  // ---------------------------------------------------------------------------
  // Multer error-handling middleware
  // ---------------------------------------------------------------------------
  router.use(
    (err: Error, _req: Request, res: Response, next: NextFunction) => {
      if (err instanceof MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'File size exceeds the 10 MB limit' });
          return;
        }
        // Other multer errors (unexpected field, too many files, etc.)
        res.status(400).json({ error: err.message || 'Invalid request format' });
        return;
      }

      // Non-multer errors during multipart parsing
      if (err) {
        res.status(400).json({ error: 'Invalid request format' });
        return;
      }

      next();
    },
  );

  return router;
}
