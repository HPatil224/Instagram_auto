import { afterEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { CommentEvent, KeywordRule, SpamRuleConfig, type IKeywordRule } from '../models/index.js';
import { isWithinSevenDays, processCommentJob } from '../processors/commentProcessor.js';
import { matchKeywordRule } from '../services/ruleMatcher.js';

function makeRule(overrides: Partial<IKeywordRule> = {}): IKeywordRule {
  return new KeywordRule({
    name: 'Test Rule',
    keywords: ['details', 'fees'],
    matchType: 'contains',
    publicReplyTemplates: ['Sent DM!'],
    privateReplyText: 'Here are the JEE details.',
    isActive: true,
    ...overrides,
  });
}

describe('M2 Keyword Rules, Public/Private Reply & Idempotency', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('matches contains and exact rules case-insensitively and prefers media-specific rules', () => {
    const globalRule = makeRule({ name: 'Global', keywords: ['details'] });
    const mediaRule = makeRule({ name: 'Reel Specific', keywords: ['details'], mediaId: 'reel_1' });

    expect(matchKeywordRule('Please send DETAILS!', 'post_99', [globalRule, mediaRule])?.name).toBe('Global');
    expect(matchKeywordRule('DETAILS', 'reel_1', [globalRule, mediaRule])?.name).toBe('Reel Specific');

    const exactRule = makeRule({ keywords: ['fee'], matchType: 'exact' });
    expect(matchKeywordRule('fee', 'm1', [exactRule])).not.toBeNull();
    expect(matchKeywordRule('what is the fee', 'm1', [exactRule])).toBeNull();
  });

  it('enforces the 7-day private reply window', () => {
    const now = new Date('2026-12-26T12:00:00Z');
    expect(isWithinSevenDays('2026-12-25T12:00:00Z', now)).toBe(true);
    expect(isWithinSevenDays('2026-12-18T11:59:59Z', now)).toBe(false);
  });

  it('sends exactly 1 public reply and 1 private reply, and sends nothing on replay', async () => {
    const rule = makeRule({ _id: new Types.ObjectId() });
    vi.spyOn(SpamRuleConfig, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
    const createSpy = vi
      .spyOn(CommentEvent, 'create')
      .mockResolvedValueOnce({ _id: new Types.ObjectId() } as never)
      .mockRejectedValueOnce({ code: 11000 });
    vi.spyOn(CommentEvent, 'updateOne').mockResolvedValue({} as never);

    const publicMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { id: 'rep_1' } });
    const privateMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { message_id: 'dm_1' } });

    const deps = {
      findMatchingRule: vi.fn().mockResolvedValue(rule),
      sendPublicCommentReply: publicMock,
      sendPrivateReplyForComment: privateMock,
    };

    const first = await processCommentJob(
      {
        commentId: 'c_100',
        mediaId: 'm_1',
        fromId: 'u_1',
        text: 'DETAILS',
        source: 'webhook',
      },
      deps
    );
    expect(first).toEqual({ created: true, matched: true });
    expect(publicMock).toHaveBeenCalledTimes(1);
    expect(privateMock).toHaveBeenCalledTimes(1);

    const replay = await processCommentJob(
      {
        commentId: 'c_100',
        mediaId: 'm_1',
        fromId: 'u_1',
        text: 'DETAILS',
        source: 'poll',
      },
      deps
    );
    expect(replay).toEqual({ created: false, matched: false });
    expect(createSpy).toHaveBeenCalledTimes(2);
    expect(publicMock).toHaveBeenCalledTimes(1);
    expect(privateMock).toHaveBeenCalledTimes(1);
  });

  it('skips private reply when comment is older than 7 days', async () => {
    const rule = makeRule({ _id: new Types.ObjectId() });
    vi.spyOn(SpamRuleConfig, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
    vi.spyOn(CommentEvent, 'create').mockResolvedValueOnce({ _id: new Types.ObjectId() } as never);
    const updateSpy = vi.spyOn(CommentEvent, 'updateOne').mockResolvedValue({} as never);

    const publicMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { id: 'rep_2' } });
    const privateMock = vi.fn();

    const oldDate = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    await processCommentJob(
      {
        commentId: 'c_old',
        mediaId: 'm_1',
        fromId: 'u_1',
        text: 'details',
        source: 'poll',
        commentCreatedAt: oldDate,
      },
      {
        findMatchingRule: vi.fn().mockResolvedValue(rule),
        sendPublicCommentReply: publicMock,
        sendPrivateReplyForComment: privateMock,
      }
    );

    expect(publicMock).toHaveBeenCalledTimes(1);
    expect(privateMock).not.toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        $set: expect.objectContaining({ privateReplyStatus: 'skipped' }),
      })
    );
  });

  it('sends Follow Gate unlock reply for non-following commenter when enabled, and full rule text for verified follower', async () => {
    const rule = makeRule({ _id: new Types.ObjectId(), name: 'JEE Batch Details & Fees' });
    vi.spyOn(SpamRuleConfig, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
    vi.spyOn(CommentEvent, 'create').mockResolvedValue({ _id: new Types.ObjectId() } as never);
    vi.spyOn(CommentEvent, 'updateOne').mockResolvedValue({} as never);

    const publicMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { id: 'rep_fg' } });
    const privateMock = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { message_id: 'dm_fg' } });

    await processCommentJob(
      { commentId: 'c_nf', mediaId: 'm_1', fromId: 'u_nf', text: 'DETAILS', source: 'webhook' },
      {
        findMatchingRule: vi.fn().mockResolvedValue(rule),
        sendPublicCommentReply: publicMock,
        sendPrivateReplyForComment: privateMock,
        getFollowGate: async () => ({ enabled: true, message: 'Follow first!' }),
        checkFollowStatus: async () => ({ known: true, follows: false }),
      }
    );
    expect(privateMock).toHaveBeenCalledWith('c_nf', expect.stringContaining('Please follow our Instagram account first'));

    await processCommentJob(
      { commentId: 'c_f', mediaId: 'm_1', fromId: 'u_f', text: 'DETAILS', source: 'webhook' },
      {
        findMatchingRule: vi.fn().mockResolvedValue(rule),
        sendPublicCommentReply: publicMock,
        sendPrivateReplyForComment: privateMock,
        getFollowGate: async () => ({ enabled: true, message: 'Follow first!' }),
        checkFollowStatus: async () => ({ known: true, follows: true }),
      }
    );
    expect(privateMock).toHaveBeenLastCalledWith('c_f', 'Here are the JEE details.');
  });
});
