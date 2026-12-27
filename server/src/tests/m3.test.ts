import { afterEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { Conversation, KnowledgeEntry, Lead, Message } from '../models/index.js';
import { isWithin24Hours, processDmJob } from '../processors/dmProcessor.js';
import { buildCoachingSystemPrompt, parseStructuredLlmJson } from '../services/llm/index.js';
import * as enqueueModule from '../queue/enqueue.js';
import * as messagingModule from '../services/meta/messaging.js';
import { DmPoller } from '../services/meta/dmPoller.js';

describe('M3 LLM, Knowledge Base, Lead Capture & Handoff', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses structured LLM JSON and strips markdown fences', () => {
    const raw = '```json\n{"reply":"Target batch fee is ₹85,000/yr.","lead":{"name":"Rohan","phone":"9876543210","email":null,"interest":"JEE Target"},"needs_human":false}\n```';
    const parsed = parseStructuredLlmJson(raw);
    expect(parsed.reply).toContain('85,000');
    expect(parsed.lead.name).toBe('Rohan');
    expect(parsed.needs_human).toBe(false);

    expect(() => parseStructuredLlmJson('{"reply":""}')).toThrow();
  });

  it('builds a grounded, prompt-injection-safe system prompt', () => {
    const prompt = buildCoachingSystemPrompt([
      { category: 'batches', title: 'Target Batch', content: 'Fee ₹85,000/year' },
    ]);
    expect(prompt).toContain('UNTRUSTED');
    expect(prompt).toContain('Target Batch: Fee ₹85,000/year');
  });

  it('enforces the 24-hour DM messaging window', () => {
    const now = new Date('2026-12-27T12:00:00Z');
    expect(isWithin24Hours('2026-12-27T01:00:00Z', now)).toBe(true);
    expect(isWithin24Hours('2026-12-26T11:59:00Z', now)).toBe(false);
  });

  it('keeps context, captures lead, and pauses on needs_human', async () => {
    const convId = new Types.ObjectId();
    vi.spyOn(Message, 'findOne').mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(null) } as never);
    vi.spyOn(Conversation, 'findOneAndUpdate').mockResolvedValueOnce({
      _id: convId,
      igScopedUserId: 'user_1',
      botPaused: false,
      lastUserMessageAt: new Date(),
    } as never);
    vi.spyOn(Message, 'create').mockResolvedValue({ _id: new Types.ObjectId() } as never);
    vi.spyOn(KnowledgeEntry, 'find').mockReturnValue({
      lean: vi.fn().mockResolvedValue([
        { category: 'batches', title: 'Target', content: '₹85,000/year' },
      ]),
    } as never);
    vi.spyOn(Message, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { direction: 'outbound', text: 'Reply here with your class!' },
          ]),
        }),
      }),
    } as never);

    const leadSpy = vi.spyOn(Lead, 'findOneAndUpdate').mockResolvedValueOnce({} as never);
    vi.spyOn(Conversation, 'findById').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ _id: convId, botPaused: false }),
    } as never);
    const convUpdateSpy = vi.spyOn(Conversation, 'updateOne').mockResolvedValueOnce({} as never);

    const llmMock = {
      name: 'mock',
      generateStructuredReply: vi.fn().mockResolvedValue({
        reply: 'Thanks Rahul! A human counselor will call you shortly.',
        lead: { name: 'Rahul', phone: '9876543210', email: null, interest: 'JEE Target' },
        needs_human: true,
      }),
    };
    const sendDmMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { message_id: 'out_1' } });

    const res = await processDmJob(
      { mid: 'in_1', senderId: 'user_1', text: 'My name is Rahul, 9876543210, want a counselor call' },
      { getLlmProvider: () => llmMock, sendDm: sendDmMock }
    );

    expect(res).toEqual({ created: true, replied: true, pausedReason: 'needs_human' });
    expect(llmMock.generateStructuredReply).toHaveBeenCalledWith(
      expect.objectContaining({
        history: [{ role: 'assistant', content: 'Reply here with your class!' }],
      })
    );
    expect(leadSpy).toHaveBeenCalledWith(
      { conversationId: convId },
      expect.objectContaining({
        $set: { name: 'Rahul', phone: '9876543210', interest: 'JEE Target' },
      }),
      expect.any(Object)
    );
    expect(sendDmMock).toHaveBeenCalledTimes(1);
    expect(convUpdateSpy).toHaveBeenCalledWith(
      { _id: convId },
      { $set: expect.objectContaining({ botPaused: true, pauseReason: 'needs_human' }) }
    );
  });

  it('sends nothing when chat is paused mid-flight', async () => {
    const convId = new Types.ObjectId();
    vi.spyOn(Message, 'findOne').mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(null) } as never);
    vi.spyOn(Conversation, 'findOneAndUpdate').mockResolvedValueOnce({
      _id: convId,
      igScopedUserId: 'user_2',
      botPaused: false,
      lastUserMessageAt: new Date(),
    } as never);
    vi.spyOn(Message, 'create').mockResolvedValue({ _id: new Types.ObjectId() } as never);
    vi.spyOn(KnowledgeEntry, 'find').mockReturnValue({ lean: vi.fn().mockResolvedValue([]) } as never);
    vi.spyOn(Message, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
      }),
    } as never);
    // Re-check immediately before send sees botPaused = true!
    vi.spyOn(Conversation, 'findById').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ _id: convId, botPaused: true, pauseReason: 'manual_reply' }),
    } as never);

    const sendDmMock = vi.fn();
    const res = await processDmJob(
      { mid: 'in_2', senderId: 'user_2', text: 'Hello?' },
      {
        getLlmProvider: () => ({
          name: 'mock',
          generateStructuredReply: vi.fn().mockResolvedValue({
            reply: 'Hi!',
            lead: {},
            needs_human: false,
          }),
        }),
        sendDm: sendDmMock,
      }
    );

    expect(res).toEqual({ created: true, replied: false, pausedReason: 'manual_reply' });
    expect(sendDmMock).not.toHaveBeenCalled();
  });

  it('DmPoller skips empty-text events and stops at own account reply', async () => {
    process.env.META_IG_USER_ID = '17841425553705893';
    process.env.META_ACCESS_TOKEN = 'test_tok';

    vi.spyOn(messagingModule, 'fetchInstagramConversations').mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: {
        data: [
          {
            id: 'thread_1',
            messages: {
              data: [
                {
                  id: 'm_empty',
                  message: '',
                  from: { id: 'cust_1', username: 'rohan' },
                  created_time: new Date().toISOString(),
                },
                {
                  id: 'm_real',
                  message: 'My name is Rohan Kulkarni',
                  from: { id: 'cust_1', username: 'rohan' },
                  created_time: new Date().toISOString(),
                },
                {
                  id: 'm_own',
                  message: 'Previous bot reply',
                  from: { id: '17841425553705893', username: 'apex_jee_academy' },
                  created_time: new Date().toISOString(),
                },
              ],
            },
          },
        ],
      },
    });

    const enqueueSpy = vi.spyOn(enqueueModule, 'enqueueIdempotentJob').mockResolvedValue(true);
    const poller = new DmPoller();
    const count = await poller.pollOnce();

    expect(count).toBe(1);
    expect(enqueueSpy).toHaveBeenCalledTimes(1);
    expect(enqueueSpy).toHaveBeenCalledWith(
      'PROCESS_DM',
      'dm:m_real',
      expect.objectContaining({ text: 'My name is Rohan Kulkarni' })
    );
  });
});
