import { afterEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { Conversation, KnowledgeEntry, Lead, Message, SpamRuleConfig } from '../models/index.js';
import { isWithin24Hours, processDmJob } from '../processors/dmProcessor.js';
import {
  buildCoachingSystemPrompt,
  createLlmProvider,
  parseStructuredLlmJson,
} from '../services/llm/index.js';
import * as enqueueModule from '../queue/enqueue.js';
import * as messagingModule from '../services/meta/messaging.js';
import { DmPoller } from '../services/meta/dmPoller.js';

describe('M3 LLM, Knowledge Base, Lead Capture & Handoff', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses structured LLM JSON and strips markdown fences or stray prose', () => {
    const raw = 'Here is the response:\n```json\n{"reply":"Target batch fee is ₹85,000/yr.","lead":{"name":"Rohan","phone":"9876543210","email":null,"interest":"JEE Target"},"needs_human":false}\n```';
    const parsed = parseStructuredLlmJson(raw);
    expect(parsed.reply).toContain('85,000');
    expect(parsed.lead.name).toBe('Rohan');
    expect(parsed.needs_human).toBe(false);

    expect(() => parseStructuredLlmJson('{"reply":""}')).toThrow();
  });

  it('builds a grounded, prompt-injection-safe system prompt with casual and out-of-DB handoff rules', () => {
    const prompt = buildCoachingSystemPrompt([
      { category: 'batches', title: 'Target Batch', content: 'Fee ₹85,000/year' },
    ]);
    expect(prompt).toContain('UNTRUSTED');
    expect(prompt).toContain('HANDLING RANDOM, CASUAL');
    expect(prompt).toContain('wait while a real person / counselor');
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
    vi.spyOn(SpamRuleConfig, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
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
    vi.spyOn(SpamRuleConfig, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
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

  it('logs Human Follow-up lead for out-of-DB issues, extracts contact on paused follow-up, and falls back gracefully on final LLM error', async () => {
    const convId = new Types.ObjectId();

    // 1. Out-of-DB issue without explicit contact info -> still records Lead note + pauses for human
    vi.spyOn(Message, 'findOne').mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(null) } as never);
    vi.spyOn(Conversation, 'findOneAndUpdate').mockResolvedValueOnce({
      _id: convId,
      igScopedUserId: 'user_oob',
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
    const leadSpy = vi.spyOn(Lead, 'findOneAndUpdate').mockResolvedValue({} as never);
    vi.spyOn(Conversation, 'findById').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ _id: convId, botPaused: false }),
    } as never);
    vi.spyOn(Conversation, 'updateOne').mockResolvedValue({} as never);
    vi.spyOn(SpamRuleConfig, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
    const sendDmMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { message_id: 'out_oob' } });

    const resOob = await processDmJob(
      { mid: 'in_oob', senderId: 'user_oob', text: 'Do you have hostel mess refund rules?' },
      {
        getLlmProvider: () => ({
          name: 'mock',
          generateStructuredReply: vi.fn().mockResolvedValue({
            reply: 'Please wait — a real counselor will check hostel details and reply here shortly.',
            lead: {},
            needs_human: true,
          }),
        }),
        sendDm: sendDmMock,
      }
    );
    expect(resOob).toEqual({ created: true, replied: true, pausedReason: 'needs_human' });
    expect(leadSpy).toHaveBeenCalledWith(
      { conversationId: convId },
      expect.objectContaining({
        $set: { notes: 'Needs human reply: "Do you have hostel mess refund rules?"' },
      }),
      expect.any(Object)
    );

    // 2. While waiting for human (botPaused=needs_human), dropping a phone number saves Lead silently with no DM sent
    vi.spyOn(Message, 'findOne').mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(null) } as never);
    vi.spyOn(Conversation, 'findOneAndUpdate').mockResolvedValueOnce({
      _id: convId,
      igScopedUserId: 'user_oob',
      botPaused: true,
      pauseReason: 'needs_human',
      lastUserMessageAt: new Date(),
    } as never);
    const resFollowup = await processDmJob(
      { mid: 'in_oob_2', senderId: 'user_oob', text: 'Here is my number +91 9876543210' },
      { getLlmProvider: vi.fn(), sendDm: sendDmMock }
    );
    expect(resFollowup).toEqual({ created: true, replied: false, pausedReason: 'needs_human' });
    expect(sendDmMock).toHaveBeenCalledTimes(1);
    expect(leadSpy).toHaveBeenLastCalledWith(
      { conversationId: convId },
      expect.objectContaining({ $set: { phone: '+91 9876543210' } }),
      expect.any(Object)
    );

    // 3. Final LLM failure fallback sends polite wait-for-human message instead of staying silent
    vi.spyOn(Message, 'findOne').mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(null) } as never);
    vi.spyOn(Conversation, 'findOneAndUpdate').mockResolvedValueOnce({
      _id: convId,
      igScopedUserId: 'user_oob',
      botPaused: false,
      lastUserMessageAt: new Date(),
    } as never);
    const resFallback = await processDmJob(
      { mid: 'in_err', senderId: 'user_oob', text: 'My portal login broke' },
      {
        getLlmProvider: () => ({
          name: 'mock',
          generateStructuredReply: vi.fn().mockRejectedValue(new Error('LLM rate limit')),
        }),
        sendDm: sendDmMock,
      },
      { retriesRemaining: false }
    );
    expect(resFallback).toEqual({ created: true, replied: true, pausedReason: 'needs_human' });
    expect(sendDmMock).toHaveBeenLastCalledWith(
      'user_oob',
      expect.stringContaining('real counselor'),
      undefined,
      undefined
    );
  });

  it('asks non-followers to follow first before answering DMs, then unlocks once followed', async () => {
    const convId = new Types.ObjectId();

    // Turn 1: Non-follower asks a question -> gated without calling LLM
    vi.spyOn(Message, 'findOne').mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(null) } as never);
    vi.spyOn(Conversation, 'findOneAndUpdate').mockResolvedValueOnce({
      _id: convId,
      igScopedUserId: 'non_follower_1',
      botPaused: false,
      lastUserMessageAt: new Date(),
    } as never);
    vi.spyOn(Message, 'create').mockResolvedValue({ _id: new Types.ObjectId() } as never);
    vi.spyOn(Conversation, 'findById').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ _id: convId, botPaused: false }),
    } as never);
    vi.spyOn(Conversation, 'updateOne').mockResolvedValue({} as never);

    const llmSpy = vi.fn().mockResolvedValue({
      reply: 'Target Batch is ₹85,000/yr!',
      lead: {},
      needs_human: false,
    });
    const sendDmMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { message_id: 'out_fg_1' } });

    const resGate = await processDmJob(
      { mid: 'dm_nf_1', senderId: 'non_follower_1', text: 'What are the fees?' },
      {
        getLlmProvider: () => ({ name: 'mock', generateStructuredReply: llmSpy }),
        sendDm: sendDmMock,
        getFollowGate: async () => ({
          enabled: true,
          message: 'Please follow @apex_jee_academy first!',
        }),
        checkFollowStatus: async () => ({
          known: true,
          follows: false,
          username: 'student_a',
        }),
      }
    );

    expect(resGate).toEqual({ created: true, replied: true });
    expect(llmSpy).not.toHaveBeenCalled();
    expect(sendDmMock).toHaveBeenCalledWith(
      'non_follower_1',
      'Please follow @apex_jee_academy first!',
      undefined,
      [{ title: "I've Followed ✓", payload: "I've Followed" }]
    );

    // Turn 2: User follows and replies "I've Followed" -> checkFollowStatus returns true -> LLM unlocks answer
    vi.spyOn(Message, 'findOne').mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(null) } as never);
    vi.spyOn(Conversation, 'findOneAndUpdate').mockResolvedValueOnce({
      _id: convId,
      igScopedUserId: 'non_follower_1',
      botPaused: false,
      pendingUnlockText: 'Unlocked rule text: Fees ₹85,000/yr',
      lastUserMessageAt: new Date(),
    } as never);
    vi.spyOn(KnowledgeEntry, 'find').mockReturnValue({ lean: vi.fn().mockResolvedValue([]) } as never);
    vi.spyOn(Message, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
      }),
    } as never);

    const resUnlocked = await processDmJob(
      { mid: 'dm_nf_2', senderId: 'non_follower_1', text: "I've Followed" },
      {
        getLlmProvider: () => ({ name: 'mock', generateStructuredReply: llmSpy }),
        sendDm: sendDmMock,
        getFollowGate: async () => ({
          enabled: true,
          message: 'Please follow @apex_jee_academy first!',
        }),
        checkFollowStatus: async () => ({
          known: true,
          follows: true,
          username: 'student_a',
        }),
      }
    );

    expect(resUnlocked).toEqual({ created: true, replied: true });
    expect(llmSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userMessage: expect.stringContaining('Unlocked rule text: Fees ₹85,000/yr'),
      })
    );
  });

  it('automatically falls back to the configured LLM provider key when primary key is missing', () => {
    const prevProvider = process.env.LLM_PROVIDER;
    const prevGem = process.env.GEMINI_API_KEY;
    const prevGroq = process.env.GROQ_API_KEY;

    process.env.LLM_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = '';
    process.env.GROQ_API_KEY = 'groq_test_key';
    expect(createLlmProvider().name).toBe('groq');

    process.env.LLM_PROVIDER = 'groq';
    process.env.GROQ_API_KEY = '';
    process.env.GEMINI_API_KEY = 'gem_test_key';
    expect(createLlmProvider().name).toBe('gemini');

    process.env.LLM_PROVIDER = prevProvider;
    process.env.GEMINI_API_KEY = prevGem;
    process.env.GROQ_API_KEY = prevGroq;
  });
});
