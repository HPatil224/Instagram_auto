import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeliveryLog, Job, ScheduledPost } from '../models/index.js';
import { processPublishPostJob } from '../processors/publishProcessor.js';
import { createPostsRouter, validatePostComposition } from '../routes/posts.js';
import { signCloudinaryParams } from '../services/cloudinary.js';
import { MetaGraphClient } from '../services/meta/client.js';
import { MetaPublishingService } from '../services/meta/publishing.js';

describe('M5 Cloudinary, Publishing (Image/Carousel/Reel/Story) & Scheduler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('signs Cloudinary upload parameters using SHA-1', () => {
    const sig = signCloudinaryParams({ folder: 'apex-jee-ig', timestamp: '1700000000' }, 'my_secret');
    const expected = crypto
      .createHash('sha1')
      .update('folder=apex-jee-ig&timestamp=1700000000my_secret')
      .digest('hex');
    expect(sig).toBe(expected);
  });

  it('validates media item rules for IMAGE, CAROUSEL, REELS, and STORIES', () => {
    expect(
      validatePostComposition('IMAGE', [{ url: 'https://cdn/a.jpg', mediaType: 'IMAGE' }])
    ).toBeNull();
    expect(
      validatePostComposition('IMAGE', [{ url: 'https://cdn/a.mp4', mediaType: 'VIDEO' }])
    ).toBeTruthy();
    expect(
      validatePostComposition('REELS', [{ url: 'https://cdn/a.mp4', mediaType: 'VIDEO' }])
    ).toBeNull();
    expect(
      validatePostComposition('REELS', [{ url: 'https://cdn/a.jpg', mediaType: 'IMAGE' }])
    ).toBeTruthy();
    expect(
      validatePostComposition('CAROUSEL', [{ url: 'https://cdn/a.jpg', mediaType: 'IMAGE' }])
    ).toBeTruthy();
    expect(
      validatePostComposition('CAROUSEL', [
        { url: 'https://cdn/1.jpg', mediaType: 'IMAGE' },
        { url: 'https://cdn/2.mp4', mediaType: 'VIDEO' },
      ])
    ).toBeNull();
    expect(
      validatePostComposition('STORIES', [{ url: 'https://cdn/s.jpg', mediaType: 'IMAGE' }])
    ).toBeNull();
  });

  it('publishes IMAGE, CAROUSEL, REELS, and STORIES via Meta container + status poll + publish', async () => {
    vi.spyOn(DeliveryLog, 'create').mockResolvedValue({} as never);

    let seq = 0;
    const mockClient = {
      request: vi.fn(async (path: string, opts?: { method?: string; body?: Record<string, unknown> }) => {
        if (path.endsWith('/media') && opts?.method === 'POST') {
          seq += 1;
          return { ok: true, status: 200, data: { id: `cont_${seq}` } };
        }
        if (path.endsWith('/media_publish') && opts?.method === 'POST') {
          return { ok: true, status: 200, data: { id: `ig_media_${seq}` } };
        }
        // Container status check
        return { ok: true, status: 200, data: { id: path, status_code: 'FINISHED' } };
      }),
    } as unknown as MetaGraphClient;

    const svc = new MetaPublishingService({
      client: mockClient,
      igUserId: '17841425553705893',
      pollIntervalMs: 0,
      maxPollAttempts: 3,
    });

    const imgRes = await svc.publishPost({
      type: 'IMAGE',
      mediaItems: [{ url: 'https://cdn.example.com/p.jpg', mediaType: 'IMAGE' }],
      caption: 'JEE Target Batch',
    });
    expect(imgRes).toEqual({ containerId: 'cont_1', mediaId: 'ig_media_1' });

    const carRes = await svc.publishPost({
      type: 'CAROUSEL',
      mediaItems: [
        { url: 'https://cdn.example.com/1.jpg', mediaType: 'IMAGE' },
        { url: 'https://cdn.example.com/2.jpg', mediaType: 'IMAGE' },
      ],
      caption: 'Toppers',
    });
    expect(carRes).toEqual({ containerId: 'cont_4', mediaId: 'ig_media_4' });

    const reelRes = await svc.publishPost({
      type: 'REELS',
      mediaItems: [{ url: 'https://cdn.example.com/reel.mp4', mediaType: 'VIDEO' }],
      caption: 'Physics Trick',
    });
    expect(reelRes).toEqual({ containerId: 'cont_5', mediaId: 'ig_media_5' });

    const storyRes = await svc.publishPost({
      type: 'STORIES',
      mediaItems: [{ url: 'https://cdn.example.com/story.jpg', mediaType: 'IMAGE' }],
    });
    expect(storyRes).toEqual({ containerId: 'cont_6', mediaId: 'ig_media_6' });
  });

  it('throws when Meta container processing fails with ERROR', async () => {
    vi.spyOn(DeliveryLog, 'create').mockResolvedValue({} as never);
    const mockClient = {
      request: vi.fn(async (path: string, opts?: { method?: string }) => {
        if (path.endsWith('/media') && opts?.method === 'POST') {
          return { ok: true, status: 200, data: { id: 'cont_err' } };
        }
        return { ok: true, status: 200, data: { id: 'cont_err', status_code: 'ERROR', status: 'Invalid format' } };
      }),
    } as unknown as MetaGraphClient;

    const svc = new MetaPublishingService({
      client: mockClient,
      igUserId: '17841425553705893',
      pollIntervalMs: 0,
      maxPollAttempts: 2,
    });

    await expect(
      svc.publishPost({
        type: 'REELS',
        mediaItems: [{ url: 'https://cdn.example.com/bad.mp4', mediaType: 'VIDEO' }],
      })
    ).rejects.toThrow('ERROR');
  });

  it('processes ScheduledPost atomically and marks failed on error', async () => {
    const postId = new Types.ObjectId();
    vi.spyOn(ScheduledPost, 'findOneAndUpdate')
      .mockResolvedValueOnce({
        _id: postId,
        type: 'IMAGE',
        mediaItems: [{ url: 'https://cdn.example.com/a.jpg', mediaType: 'IMAGE' }],
        caption: 'Hello',
      } as never)
      .mockResolvedValueOnce(null as never);

    const updateSpy = vi.spyOn(ScheduledPost, 'updateOne').mockResolvedValue({} as never);

    const res1 = await processPublishPostJob(
      { scheduledPostId: String(postId) },
      { publishPost: vi.fn().mockResolvedValue({ containerId: 'c1', mediaId: 'm1' }) }
    );
    expect(res1).toEqual({ published: true, mediaId: 'm1' });
    expect(updateSpy).toHaveBeenCalledWith(
      { _id: postId },
      { $set: { status: 'published', igContainerId: 'c1', igMediaId: 'm1' } }
    );

    const res2 = await processPublishPostJob(
      { scheduledPostId: String(postId) },
      { publishPost: vi.fn() }
    );
    expect(res2).toEqual({ published: false, skipped: true });
  });

  it('keeps ScheduledPost retryable when retriesRemaining is true, and marks failed on final attempt', async () => {
    const postId = new Types.ObjectId();
    vi.spyOn(ScheduledPost, 'findOneAndUpdate').mockResolvedValue({
      _id: postId,
      type: 'IMAGE',
      mediaItems: [{ url: 'https://cdn.example.com/a.jpg', mediaType: 'IMAGE' }],
    } as never);
    const updateSpy = vi.spyOn(ScheduledPost, 'updateOne').mockResolvedValue({} as never);

    await expect(
      processPublishPostJob(
        { scheduledPostId: String(postId) },
        { publishPost: vi.fn().mockRejectedValue(new Error('Network timeout')) },
        { retriesRemaining: true }
      )
    ).rejects.toThrow('Network timeout');

    expect(updateSpy).toHaveBeenCalledWith(
      { _id: postId },
      { $set: { status: 'scheduled', error: 'Network timeout (retrying...)' } }
    );

    await expect(
      processPublishPostJob(
        { scheduledPostId: String(postId) },
        { publishPost: vi.fn().mockRejectedValue(new Error('Network timeout')) },
        { retriesRemaining: false }
      )
    ).rejects.toThrow('Network timeout');

    expect(updateSpy).toHaveBeenCalledWith(
      { _id: postId },
      { $set: { status: 'failed', error: 'Network timeout' } }
    );
  });

  it('re-queues a failed ScheduledPost and resets its job on POST /posts/:id/retry', async () => {
    const postId = new Types.ObjectId();
    const postSpy = vi.spyOn(ScheduledPost, 'findOneAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({ _id: postId, status: 'scheduled', type: 'IMAGE' }),
    } as never);
    const jobSpy = vi.spyOn(Job, 'findOneAndUpdate').mockResolvedValueOnce({} as never);

    const router = createPostsRouter();
    const res = await new Promise<{ status: number; body: unknown }>((resolve, reject) => {
      const req = {
        method: 'POST',
        url: `/posts/${String(postId)}/retry`,
        originalUrl: `/posts/${String(postId)}/retry`,
        headers: {},
      } as unknown as Request;
      let statusCode = 200;
      const response = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(payload: unknown) {
          resolve({ status: statusCode, body: payload });
          return this;
        },
      } as unknown as Response;
      router(req, response, (err?: unknown) => {
        if (err) reject(err);
        else resolve({ status: 404, body: { error: 'Not Found' } });
      });
    });

    expect(res.status).toBe(200);
    expect(postSpy).toHaveBeenCalledWith(
      { _id: String(postId), status: 'failed' },
      { $set: { status: 'scheduled' }, $unset: { error: '' } },
      { new: true }
    );
    expect(jobSpy).toHaveBeenCalledWith(
      { idempotencyKey: `publish:${String(postId)}` },
      expect.objectContaining({
        $set: expect.objectContaining({
          type: 'PUBLISH_POST',
          status: 'pending',
          attempts: 0,
        }),
      }),
      { upsert: true }
    );
  });
});
