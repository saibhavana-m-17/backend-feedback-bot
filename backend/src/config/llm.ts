/**
 * LLM configuration loader for Claude API integration
 */

import dotenv from 'dotenv';

dotenv.config();

/**
 * LLM configuration type
 */
export interface LLMConfig {
  apiKey: string;
  model: string;
  maxTokens: number;
}

/**
 * Load LLM configuration from environment variables
 * @returns LLMConfig object with API key, model name, and max tokens
 * @throws Error if CLAUDE_API_KEY is not set
 */
export function loadLLMConfig(): LLMConfig {
  const apiKey = process.env.CLAUDE_API_KEY;
  
  if (!apiKey) {
    throw new Error('CLAUDE_API_KEY environment variable is required');
  }

  return {
    apiKey,
    model: process.env.CLAUDE_MODEL || 'claude-3-5-sonnet-20241022',
    maxTokens: parseInt(process.env.CLAUDE_MAX_TOKENS || '4096', 10),
  };
}
