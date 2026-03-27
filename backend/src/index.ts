import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pino from 'pino';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoDBConnectionManager } from './database/index.js';
import { loadDatabaseConfig } from './config/database.js';
import { ConversationRepository } from './database/conversation-repository.js';
import { PromptsLoader } from './components/prompts-loader.js';
import { LLMIntegration } from './components/llm-integration.js';
import { ConversationManager } from './components/conversation-manager.js';
import { loadLLMConfig } from './config/llm.js';
import { createFeedbackRouter } from './routes/feedback.js';
import { FileStorageService } from './components/file-storage.js';
import { createUploadRouter } from './routes/upload.js';

dotenv.config();

const app = express();
const logger = pino();

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());

// Content Security Policy — permissive enough for ngrok tunnelling
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self' https: data: blob:; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; " +
    "style-src 'self' 'unsafe-inline' https:; " +
    "font-src 'self' https: data:; " +
    "img-src 'self' https: data: blob:; " +
    "connect-src 'self' https: wss:;"
  );
  next();
});

// Serve static files from Angular build
const frontendPath = path.join(__dirname, '../../../frontend-feedback-bot/frontend/dist/feedback-bot-frontend/browser');
app.use(express.static(frontendPath));

// Database connection manager
let connectionManager: MongoDBConnectionManager | null = null;

// Health check endpoint
app.get('/health', async (req, res) => {
  if (!connectionManager) {
    return res.status(503).json({ status: 'unavailable', reason: 'Database not initialized' });
  }

  const dbHealth = await connectionManager.healthCheck();
  if (dbHealth.connected) {
    res.json({ status: 'ok', database: dbHealth });
  } else {
    res.status(503).json({ status: 'unavailable', database: dbHealth });
  }
});

// Initialize and start server
async function startServer() {
  try {
    // Initialize database connection
    const dbConfig = loadDatabaseConfig();
    connectionManager = new MongoDBConnectionManager(dbConfig);
    await connectionManager.connect();
    logger.info('Database connection established');

    // Initialize components
    const conversationRepository = new ConversationRepository(connectionManager);
    
    const promptsLoader = new PromptsLoader();
    await promptsLoader.load();
    logger.info('Prompts loaded successfully');

    const llmConfig = loadLLMConfig();
    const llmIntegration = new LLMIntegration(llmConfig);
    logger.info('LLM integration initialized');

    const conversationManager = new ConversationManager(
      conversationRepository,
      promptsLoader,
      llmIntegration
    );
    logger.info('Conversation manager initialized');

    // Initialize file storage
    const fileStorageService = new FileStorageService({
      uploadDir: process.env.UPLOAD_DIR || './uploads',
    });
    await fileStorageService.ensureUploadDir();
    logger.info('File storage initialized');

    // Wire up routes — upload router first so its POST messages route takes precedence
    const uploadRouter = createUploadRouter({ conversationManager, fileStorageService });
    const feedbackRouter = createFeedbackRouter({ conversationManager });
    app.use(uploadRouter);
    app.use(feedbackRouter);
    logger.info('Feedback and upload routes registered');

    // Serve Angular app for all other routes (must be last)
app.use((req, res, next) => {
  // Skip API routes
  if (req.path.startsWith('/api') || req.path.startsWith('/health')) {
    return next();
  }
  
  // Serve index.html for all other routes (Angular routing)
  res.sendFile(path.join(frontendPath, 'index.html'), (err) => {
    if (err) {
      res.status(404).send('Not found');
    }
  });
});

    // Start server
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`Frontend served from ${frontendPath}`);
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error(`Failed to start server: ${errorMsg}`);
    process.exit(1);
  }
}

startServer();

export default app;
export { connectionManager };
