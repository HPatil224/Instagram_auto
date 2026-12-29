import { loadEnv } from '../../config/env.js';
import {
  parseStructuredLlmJson,
  type LlmGenerateInput,
  type LlmProvider,
  type LlmStructuredReply,
} from './types.js';

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini';
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey?: string, model?: string) {
    const env = loadEnv();
    this.apiKey = apiKey ?? env.GEMINI_API_KEY;
    this.model = model ?? env.GEMINI_MODEL;
  }

  async generateStructuredReply(input: LlmGenerateInput): Promise<LlmStructuredReply> {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }

    const contents = [
      ...input.history.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: input.userMessage }] },
    ];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: input.systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
        },
      }),
    });

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status}): ${json.error?.message ?? 'Unknown error'}`);
    }

    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini API returned an empty response.');
    }
    return parseStructuredLlmJson(rawText);
  }
}
