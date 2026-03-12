import { describe, it, expect, beforeEach } from 'vitest';
import { PromptsLoader } from './prompts-loader.js';
import { join } from 'path';

describe('PromptsLoader', () => {
  let loader: PromptsLoader;

  beforeEach(() => {
    // Use the actual prompts.json file in the config directory
    const configPath = join(process.cwd(), 'src', 'config', 'prompts.json');
    loader = new PromptsLoader(configPath);
  });

  describe('load()', () => {
    it('should load prompts from prompts.json successfully', async () => {
      await loader.load();
      const prompts = loader.getAllPrompts();
      
      expect(prompts).toBeDefined();
      expect(prompts.length).toBeGreaterThan(0);
    });

    it('should throw error if file not found', async () => {
      const invalidLoader = new PromptsLoader('/nonexistent/path/prompts.json');
      
      await expect(invalidLoader.load()).rejects.toThrow('Prompts configuration file not found');
    });

    it('should validate prompts structure', async () => {
      await loader.load();
      const prompts = loader.getAllPrompts();
      
      // Each prompt should have id and text fields
      prompts.forEach(prompt => {
        expect(prompt).toHaveProperty('id');
        expect(prompt).toHaveProperty('text');
        expect(typeof prompt.id).toBe('string');
        expect(typeof prompt.text).toBe('string');
        expect(prompt.id.trim()).not.toBe('');
        expect(prompt.text.trim()).not.toBe('');
      });
    });
  });

  describe('getPromptByIndex()', () => {
    beforeEach(async () => {
      await loader.load();
    });

    it('should return prompt at valid index', () => {
      const prompt = loader.getPromptByIndex(0);
      
      expect(prompt).not.toBeNull();
      expect(prompt).toHaveProperty('id');
      expect(prompt).toHaveProperty('text');
    });

    it('should return null for negative index', () => {
      const prompt = loader.getPromptByIndex(-1);
      
      expect(prompt).toBeNull();
    });

    it('should return null for index out of bounds', () => {
      const count = loader.getPromptsCount();
      const prompt = loader.getPromptByIndex(count);
      
      expect(prompt).toBeNull();
    });

    it('should throw error if prompts not loaded', () => {
      const newLoader = new PromptsLoader();
      
      expect(() => newLoader.getPromptByIndex(0)).toThrow('Prompts have not been loaded');
    });
  });

  describe('getAllPrompts()', () => {
    beforeEach(async () => {
      await loader.load();
    });

    it('should return all prompts', () => {
      const prompts = loader.getAllPrompts();
      
      expect(Array.isArray(prompts)).toBe(true);
      expect(prompts.length).toBeGreaterThan(0);
    });

    it('should return a copy of prompts array', () => {
      const prompts1 = loader.getAllPrompts();
      const prompts2 = loader.getAllPrompts();
      
      // Should be equal but not the same reference
      expect(prompts1).toEqual(prompts2);
      expect(prompts1).not.toBe(prompts2);
    });

    it('should throw error if prompts not loaded', () => {
      const newLoader = new PromptsLoader();
      
      expect(() => newLoader.getAllPrompts()).toThrow('Prompts have not been loaded');
    });
  });

  describe('getPromptsCount()', () => {
    beforeEach(async () => {
      await loader.load();
    });

    it('should return correct count of prompts', () => {
      const count = loader.getPromptsCount();
      const prompts = loader.getAllPrompts();
      
      expect(count).toBe(prompts.length);
    });

    it('should throw error if prompts not loaded', () => {
      const newLoader = new PromptsLoader();
      
      expect(() => newLoader.getPromptsCount()).toThrow('Prompts have not been loaded');
    });
  });

  describe('prompts.json structure validation', () => {
    beforeEach(async () => {
      await loader.load();
    });

    it('should have greeting prompt', () => {
      const prompts = loader.getAllPrompts();
      const greeting = prompts.find(p => p.id === 'greeting');
      
      expect(greeting).toBeDefined();
      expect(greeting?.text).toContain('name');
    });

    it('should have time_impact prompt', () => {
      const prompts = loader.getAllPrompts();
      const timeImpact = prompts.find(p => p.id === 'time_impact');
      
      expect(timeImpact).toBeDefined();
      expect(timeImpact?.text).toContain('time');
    });

    it('should have reasons prompt', () => {
      const prompts = loader.getAllPrompts();
      const reasons = prompts.find(p => p.id === 'reasons');
      
      expect(reasons).toBeDefined();
      expect(reasons?.text).toContain('reasons');
    });

    it('should have suggestions prompt', () => {
      const prompts = loader.getAllPrompts();
      const suggestions = prompts.find(p => p.id === 'suggestions');
      
      expect(suggestions).toBeDefined();
      expect(suggestions?.text).toContain('suggestions');
    });
  });
});
