import { loadEnv } from '../../config/env.js';
import {
  parseStructuredLlmJson,
  type LlmGenerateInput,
  type LlmProvider,
  type LlmStructuredReply,
} from './types.js';

export class GroqProvider implements LlmProvider {
  readonly name = 'groq';
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey?: string, model?: string) {
    const env = loadEnv();
    this.apiKey = apiKey ?? env.GROQ_API_KEY;
    this.model = model ?? env.GROQ_MODEL;
  }

  async generateStructuredReply(input: LlmGenerateInput): Promise<LlmStructuredReply> {
    if (!this.apiKey) {
      throw new Error('GROQ_API_KEY is not configured.');
    }

    const messages = [
      { role: 'system', content: input.systemPrompt },
      ...input.history.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: input.userMessage },
    ];

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages,
      }),
    });

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(`Groq API error (${res.status}): ${json.error?.message ?? 'Unknown error'}`);
    }

    const rawText = json.choices?.[0]?.message?.content;
    if (!rawText) {
      throw new Error('Groq API returned an empty response.');
    }
    return parseStructuredLlmJson(rawText);
  }
}
