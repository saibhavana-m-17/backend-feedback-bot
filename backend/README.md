# Developer Feedback Bot - Backend

A Node.js backend for the Developer Feedback Bot system, built with Express.js and TypeScript.

## Overview

The backend provides REST API endpoints for managing conversations between developers and a conversational bot. It integrates with MongoDB for persistent storage and Claude API for intelligent follow-up question generation.

## Project Structure

```
src/
├── components/          # Core business logic components
├── routes/             # API route handlers
├── config/             # Configuration files (prompts.json)
├── types.ts            # TypeScript interfaces
└── index.ts            # Application entry point
```

## Setup

### Prerequisites

- Node.js 18+
- MongoDB instance
- Claude API key

### Installation

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file with required variables:
```bash
cp .env.example .env
```

3. Configure environment variables:
```
PORT=3000
MONGODB_URI=mongodb://localhost:27017/feedback-bot
CLAUDE_API_KEY=your_api_key_here
```

## Development

### Build

```bash
npm run build
```

### Run Development Server

```bash
npm run dev
```

### Testing

Run tests once:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

## API Endpoints

### Start New Conversation
- **POST** `/api/feedback/conversations`
- Returns: Conversation object with initial greeting

### Send Message
- **POST** `/api/feedback/conversations/{id}/messages`
- Body: `{ "text": "developer message" }`
- Returns: Bot response message

### Get All Conversations
- **GET** `/api/feedback/conversations`
- Query params: `developerName` (optional)
- Returns: Array of conversation summaries

### Get Specific Conversation
- **GET** `/api/feedback/conversations/{id}`
- Returns: Complete conversation with all messages

## Data Models

### Conversation
```typescript
interface Conversation {
  id: string;
  developerName: string;
  messages: Message[];
  extracted_feedback: ExtractedFeedback;
  startTime: string;
  endTime?: string;
}
```

### Message
```typescript
interface Message {
  sender: "developer" | "bot";
  text: string;
  timestamp: string;
}
```

### ExtractedFeedback
```typescript
interface ExtractedFeedback {
  timeEffortImpact: string;
  reasons: string[];
  suggestions: string[];
}
```

## Error Handling

The backend returns appropriate HTTP status codes:
- **200**: Successful GET or message sent
- **201**: Successful conversation creation
- **400**: Validation error (empty message)
- **404**: Conversation not found
- **500**: Server error

## Logging

All errors and important events are logged using Pino logger with timestamps and context information.

## Testing

The project uses Vitest for unit testing and fast-check for property-based testing. Tests are co-located with source files using `.test.ts` suffix.

## License

ISC
