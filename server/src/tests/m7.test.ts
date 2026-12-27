import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommentEvent, Conversation, DeliveryLog, Lead, Message, ScheduledPost } from '../models/index.js';
import { processCommentJob } from '../processors/commentProcessor.js';
import { createAnalyticsRouter } from '../routes/analytics.js';
import { createCommentsRouter } from '../routes/comments.js';
import { extractInstagramWebhookEvents } from '../routes/webhooks.js';
import { MetaGraphClient } from '../services/meta/client.js';
import { sendInstagramDm } from '../services/meta/messaging.js';
import { setIceBreakers, setPersistentMenu } from '../services/meta/messengerProfile.js';

function invokeRouter(
  router: ReturnType<typeof createAnalyticsRouter> | ReturnType<typeof createCommentsRouter>,
  method: 'GET' | 'POST' | 'DELETE',
  urlPath: string,
  body: unknown = {}
) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const req = {
      method,
      url: urlPath,
      originalUrl: urlPath,
      query: {},
      headers: {},
      body,
    } as unknown as Request;

    let statusCode = 200;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        resolve({ status: statusCode, body: payload });
        return this;
      },
    } as unknown as Response;

    router(req, res, (err?: unknown) => {
      if (err) reject(err);
      else resolve({ status: 404, body: { error: 'Not Found' } });
    });
  });
}

describe('Instagram Extra Features: Ice Breakers, Menu, Story Replies, Spam Shield & Insights', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('extracts postbacks, quick replies, and story replies from webhook payloads', () => {
    const ownId = '17841425553705893';
    const events = extractInstagramWebhookEvents(
      {
        object: 'instagram',
        entry: [
          {
            id: ownId,
            messaging: [
              {
                sender: { id: 'u_1' },
                recipient: { id: ownId },
                timestamp: 1700000000,
                postback: { mid: 'pb_1', title: 'Batch Fees?', payload: 'ICE_FEES' },
              },
              {
                sender: { id: 'u_2' },
                recipient: { id: ownId },
                timestamp: 1700000001,
                message: {
                  mid: 'm_qr',
                  text: 'Target Fees',
                  quick_reply: { payload: 'QR_FEES' },
                },
              },
              {
                sender: { id: 'u_3' },
                recipient: { id: ownId },
                timestamp: 1700000002,
                message: {
                  mid: 'm_story',
                  text: 'Love this!',
                  reply_to: { story: { id: 'st_1', url: 'https://cdn/story.jpg' } },
                },
              },
            ],
          },
        ],
      },
      ownId
    );

    expect(events).toHaveLength(3);
    expect(events[0].payload).toMatchObject({ contextType: 'postback', text: 'Batch Fees?' });
    expect(events[1].payload).toMatchObject({ contextType: 'quick_reply', text: 'Target Fees' });
    expect(events[2].payload).toMatchObject({ contextType: 'story_reply', text: 'Love this!' });
  });

  it('auto-hides spam comments without sending public or private replies', async () => {
    vi.spyOn(CommentEvent, 'create').mockResolvedValueOnce({ _id: new Types.ObjectId() } as never);
    const updateSpy = vi.spyOn(CommentEvent, 'updateOne').mockResolvedValueOnce({} as never);

    const hideMock = vi.fn().mockResolvedValueOnce({ ok: true, status: 200, data: { success: true } });
    const publicMock = vi.fn();
    const privateMock = vi.fn();

    const res = await processCommentJob(
      {
        commentId: 'c_spam',
        mediaId: 'm_1',
        fromId: 'spammer',
        text: 'DM for promo and free crypto followers!',
        source: 'poll',
      },
      {
        findMatchingRule: vi.fn(),
        sendPublicCommentReply: publicMock,
        sendPrivateReplyForComment: privateMock,
        hideInstagramComment: hideMock,
        isSpamComment: vi.fn().mockResolvedValueOnce(true),
      }
    );

    expect(res).toEqual({ created: true, matched: false, spamHidden: true });
    expect(hideMock).toHaveBeenCalledWith('c_spam', true);
    expect(publicMock).not.toHaveBeenCalled();
    expect(privateMock).not.toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalledWith(
      expect.any(Object),
      {
        $set: expect.objectContaining({
          spamFlagged: true,
          moderationStatus: 'hidden',
          publicReplyStatus: 'skipped',
          privateReplyStatus: 'skipped',
        }),
      }
    );
  });

  it('sends quick replies in sendInstagramDm and configures Ice Breakers & Persistent Menu', async () => {
    process.env.META_IG_USER_ID = '17841425553705893';
    vi.spyOn(DeliveryLog, 'create').mockResolvedValue({} as never);

    const reqSpy = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { result: 'success' } });
    const mockClient = { request: reqSpy } as unknown as MetaGraphClient;

    await sendInstagramDm('igsid_1', 'Choose an option:', mockClient, [
      { title: 'Target Fees', payload: 'FEES' },
    ]);
    expect(reqSpy).toHaveBeenCalledWith(
      '17841425553705893/messages',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({
          message: {
            text: 'Choose an option:',
            quick_replies: [{ content_type: 'text', title: 'Target Fees', payload: 'FEES' }],
          },
        }),
      })
    );

    await setIceBreakers([{ question: 'Fees?', payload: 'ICE_FEES' }], mockClient);
    expect(reqSpy).toHaveBeenCalledWith(
      '17841425553705893/messenger_profile',
      expect.objectContaining({
        method: 'POST',
        query: { platform: 'instagram' },
      })
    );

    await setPersistentMenu([{ type: 'postback', title: 'Fees', payload: 'MENU_FEES' }], mockClient);
    expect(reqSpy).toHaveBeenCalledTimes(3);
  });

  it('moderates comments and serves analytics funnel + IG stats', async () => {
    vi.spyOn(CommentEvent, 'findOneAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({ commentId: 'c_1', moderationStatus: 'hidden' }),
    } as never);

    const commentsRouter = createCommentsRouter({
      hideComment: vi.fn().mockResolvedValueOnce({ ok: true, status: 200, data: { success: true } }),
      deleteComment: vi.fn(),
      replyComment: vi.fn(),
      syncComments: vi.fn(),
    });
    const modRes = await invokeRouter(commentsRouter, 'POST', '/comments/c_1/hide', { hide: true });
    expect(modRes.status).toBe(200);
    expect((modRes.body as { comment: { moderationStatus: string } }).comment.moderationStatus).toBe(
      'hidden'
    );

    vi.spyOn(CommentEvent, 'countDocuments').mockResolvedValue(5 as never);
    vi.spyOn(Conversation, 'countDocuments').mockResolvedValue(3 as never);
    vi.spyOn(Message, 'countDocuments').mockResolvedValue(8 as never);
    vi.spyOn(Lead, 'countDocuments').mockResolvedValue(2 as never);
    vi.spyOn(ScheduledPost, 'countDocuments').mockResolvedValue(1 as never);

    const analyticsRouter = createAnalyticsRouter({
      getIgOverview: vi.fn().mockResolvedValueOnce({
        profile: { id: 'ig_1', username: 'apex_jee_academy', followers_count: 10, media_count: 2 },
        media: [],
        stories: [],
        tags: [],
        accountInsights: null,
        insightsError: null,
      }),
    });
    const aRes = await invokeRouter(analyticsRouter, 'GET', '/analytics');
    expect(aRes.status).toBe(200);
    expect((aRes.body as { funnel: { leadsTotal: number } }).funnel.leadsTotal).toBe(2);
  });
});
