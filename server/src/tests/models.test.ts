import { describe, expect, it } from 'vitest';
import {
  CommentEvent,
  Conversation,
  DeliveryLog,
  Job,
  KeywordRule,
  KnowledgeEntry,
  Lead,
  Message,
  ScheduledPost,
} from '../models/index.js';
import { loadEnv } from '../config/env.js';

describe('M0 Data Models & Config', () => {
  it('loads environment defaults cleanly', () => {
    const env = loadEnv();
    expect(env.PORT).toBe(4000);
    expect(['gemini', 'groq']).toContain(env.LLM_PROVIDER);
    expect(env.META_GRAPH_VERSION).toBe('v21.0');
  });

  it('enforces unique idempotency fields on CommentEvent, Conversation, Message, Lead, and Job', () => {
    expect(CommentEvent.schema.path('commentId').options.unique).toBe(true);
    expect(Conversation.schema.path('igScopedUserId').options.unique).toBe(true);
    expect(Message.schema.path('mid').options.unique).toBe(true);
    expect(Message.schema.path('mid').options.sparse).toBe(true);
    expect(Lead.schema.path('conversationId').options.unique).toBe(true);
    expect(Job.schema.path('idempotencyKey').options.unique).toBe(true);
  });

  it('validates KeywordRule requires non-empty keywords and templates', () => {
    const invalid = new KeywordRule({
      name: 'Empty Rule',
      keywords: [],
      publicReplyTemplates: [],
      privateReplyText: 'Hi',
    });
    const err = invalid.validateSync();
    expect(err?.errors.keywords).toBeDefined();
    expect(err?.errors.publicReplyTemplates).toBeDefined();
  });

  it('validates ScheduledPost mediaItems bounds and types', () => {
    const valid = new ScheduledPost({
      type: 'IMAGE',
      mediaItems: [{ url: 'https://example.com/jee.jpg', mediaType: 'IMAGE' }],
      scheduledFor: new Date(),
    });
    expect(valid.validateSync()).toBeUndefined();

    const emptyMedia = new ScheduledPost({
      type: 'CAROUSEL',
      mediaItems: [],
      scheduledFor: new Date(),
    });
    expect(emptyMedia.validateSync()?.errors.mediaItems).toBeDefined();
  });

  it('validates DeliveryLog and KnowledgeEntry schemas', () => {
    const log = new DeliveryLog({
      actionType: 'PRIVATE_REPLY',
      targetId: 'comment_123',
      status: 'success',
      httpStatus: 200,
    });
    expect(log.validateSync()).toBeUndefined();

    const kb = new KnowledgeEntry({
      category: 'courses',
      title: 'JEE Target Batch',
      content: '1-year intensive batch for Class 12 & droppers.',
      keywords: ['target', 'dropper', 'jee'],
    });
    expect(kb.validateSync()).toBeUndefined();
  });
});
