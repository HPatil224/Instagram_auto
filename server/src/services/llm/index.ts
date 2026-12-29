import { loadEnv } from '../../config/env.js';
import { GeminiProvider } from './gemini.js';
import { GroqProvider } from './groq.js';
import type { LlmProvider } from './types.js';

export function createLlmProvider(): LlmProvider {
  const env = loadEnv();
  if (env.LLM_PROVIDER === 'groq') {
    if (env.GROQ_API_KEY || !env.GEMINI_API_KEY) {
      return new GroqProvider();
    }
    return new GeminiProvider();
  }

  if (env.GEMINI_API_KEY || !env.GROQ_API_KEY) {
    return new GeminiProvider();
  }
  return new GroqProvider();
}

export * from './types.js';
export * from './prompt.js';
export { GeminiProvider } from './gemini.js';
export { GroqProvider } from './groq.js';
