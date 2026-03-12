/**
 * Unit tests for LLM configuration loader
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { loadLLMConfig } from './llm.js';

describe('loadLLMConfig', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset environment before each test
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    // Restore original environment
    process.env = originalEnv;
  });

  it('should load config with API key from environment', () => {
    process.env.CLAUDE_API_KEY = 'test-api-key';
    
    const config = loadLLMConfig();
    
    expect(config.apiKey).toBe('test-api-key');
  });

  it('should use default model when not specified', () => {
    process.env.CLAUDE_API_KEY = 'test-api-key';
    delete process.env.CLAUDE_MODEL;
    
    const config = loadLLMConfig();
    
    expect(config.model).toBe('claude-3-5-sonnet-20241022');
  });

  it('should use custom model when specified', () => {
    process.env.CLAUDE_API_KEY = 'test-api-key';
    process.env.CLAUDE_MODEL = 'claude-3-opus-20240229';
    
    const config = loadLLMConfig();
    
    expect(config.model).toBe('claude-3-opus-20240229');
  });

  it('should use default max tokens when not specified', () => {
    process.env.CLAUDE_API_KEY = 'test-api-key';
    delete process.env.CLAUDE_MAX_TOKENS;
    
    const config = loadLLMConfig();
    
    expect(config.maxTokens).toBe(4096);
  });

  it('should use custom max tokens when specified', () => {
    process.env.CLAUDE_API_KEY = 'test-api-key';
    process.env.CLAUDE_MAX_TOKENS = '8192';
    
    const config = loadLLMConfig();
    
    expect(config.maxTokens).toBe(8192);
  });

  it('should throw error when API key is not set', () => {
    delete process.env.CLAUDE_API_KEY;
    
    expect(() => loadLLMConfig()).toThrow('CLAUDE_API_KEY environment variable is required');
  });
});
