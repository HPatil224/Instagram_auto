import { loadEnv } from '../../config/env.js';
import { GeminiProvider } from './gemini.js';
import { GroqProvider } from './groq.js';
import type { LlmProvider } from './types.js';

export function createLlmProvider(): LlmProvider {
  const env = loadEnv();
  return env.LLM_PROVIDER === 'groq' ? new GroqProvider() : new GeminiProvider();
}

export * from './types.js';
export * from './prompt.js';
export { GeminiProvider } from './gemini.js';
export { GroqProvider } from './groq.js';
