import { readFile } from 'fs/promises';
import { join } from 'path';
import pino from 'pino';
import { Prompt, PromptsConfig } from '../types.js';

const logger = pino();

/**
 * PromptsLoader class handles loading and managing prompts from prompts.json
 * 
 * Features:
 * - Load prompts.json from configuration directory
 * - Validate prompts structure (array of objects with id and text)
 * - Provide function to get question by index
 * - Provide function to get all prompts
 * - Handle file not found errors
 * - Handle invalid JSON errors
 * - Cache loaded prompts in memory
 */
export class PromptsLoader {
  private prompts: Prompt[] | null = null;
  private readonly configPath: string;

  constructor(configPath?: string) {
    // Default to src/config/prompts.json relative to project root
    this.configPath = configPath || join(process.cwd(), 'src', 'config', 'prompts.json');
  }

  /**
   * Load prompts from prompts.json file
   * Validates structure and caches in memory
   * 
   * @throws Error if file not found
   * @throws Error if JSON is invalid
   * @throws Error if prompts structure is invalid
   */
  async load(): Promise<void> {
    try {
      // Read file
      const fileContent = await readFile(this.configPath, 'utf-8');
      
      // Parse JSON
      let config: unknown;
      try {
        config = JSON.parse(fileContent);
      } catch (error) {
        const message = `Invalid JSON in prompts configuration file: ${this.configPath}`;
        logger.error({ error, configPath: this.configPath }, message);
        throw new Error(message);
      }

      // Validate structure
      this.validatePromptsConfig(config);
      
      // Cache prompts
      this.prompts = (config as PromptsConfig).prompts;
      
      logger.info({ count: this.prompts.length, configPath: this.configPath }, 'Prompts loaded successfully');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        const message = `Prompts configuration file not found: ${this.configPath}`;
        logger.error({ configPath: this.configPath }, message);
        throw new Error(message);
      }
      throw error;
    }
  }

  /**
   * Validate that the config has the correct structure
   * 
   * @param config - The parsed JSON config
   * @throws Error if structure is invalid
   */
  private validatePromptsConfig(config: unknown): asserts config is PromptsConfig {
    // Check if config is an object
    if (!config || typeof config !== 'object') {
      throw new Error('Prompts configuration must be an object');
    }

    // Check if prompts field exists
    if (!('prompts' in config)) {
      throw new Error('Prompts configuration must have a "prompts" field');
    }

    const { prompts } = config as { prompts: unknown };

    // Check if prompts is an array
    if (!Array.isArray(prompts)) {
      throw new Error('Prompts field must be an array');
    }

    // Check if array is not empty
    if (prompts.length === 0) {
      throw new Error('Prompts array cannot be empty');
    }

    // Validate each prompt
    prompts.forEach((prompt, index) => {
      if (!prompt || typeof prompt !== 'object') {
        throw new Error(`Prompt at index ${index} must be an object`);
      }

      if (!('id' in prompt) || typeof prompt.id !== 'string' || prompt.id.trim() === '') {
        throw new Error(`Prompt at index ${index} must have a non-empty "id" field`);
      }

      if (!('text' in prompt) || typeof prompt.text !== 'string' || prompt.text.trim() === '') {
        throw new Error(`Prompt at index ${index} must have a non-empty "text" field`);
      }
    });
  }

  /**
   * Get a prompt by its index
   * 
   * @param index - The index of the prompt (0-based)
   * @returns The prompt at the given index, or null if index is out of bounds
   * @throws Error if prompts have not been loaded
   */
  getPromptByIndex(index: number): Prompt | null {
    if (this.prompts === null) {
      throw new Error('Prompts have not been loaded. Call load() first.');
    }

    if (index < 0 || index >= this.prompts.length) {
      return null;
    }

    return this.prompts[index];
  }

  /**
   * Get all prompts
   * 
   * @returns Array of all prompts
   * @throws Error if prompts have not been loaded
   */
  getAllPrompts(): Prompt[] {
    if (this.prompts === null) {
      throw new Error('Prompts have not been loaded. Call load() first.');
    }

    return [...this.prompts]; // Return a copy to prevent external modification
  }

  /**
   * Get the total number of prompts
   * 
   * @returns The number of prompts
   * @throws Error if prompts have not been loaded
   */
  getPromptsCount(): number {
    if (this.prompts === null) {
      throw new Error('Prompts have not been loaded. Call load() first.');
    }

    return this.prompts.length;
  }
}
