import { z } from 'zod';

export const llmLeadSchema = z.object({
  name: z.string().trim().min(1).nullable().optional(),
  phone: z.string().trim().min(5).nullable().optional(),
  email: z.string().trim().email().nullable().optional(),
  interest: z.string().trim().min(1).nullable().optional(),
});

export const llmReplySchema = z.object({
  reply: z.string().trim().min(1),
  lead: llmLeadSchema.default({}),
  needs_human: z.boolean().default(false),
});

export type LlmStructuredReply = z.infer<typeof llmReplySchema>;

export interface LlmChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmGenerateInput {
  systemPrompt: string;
  history: LlmChatMessage[];
  userMessage: string;
}

export interface LlmProvider {
  readonly name: string;
  generateStructuredReply(input: LlmGenerateInput): Promise<LlmStructuredReply>;
}

export function parseStructuredLlmJson(rawText: string): LlmStructuredReply {
  let cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned.startsWith('{')) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
  }

  const parsedJson = JSON.parse(cleaned) as unknown;
  return llmReplySchema.parse(parsedJson);
}
