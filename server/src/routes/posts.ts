import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { Job, ScheduledPost } from '../models/index.js';
import { resetScheduledPostForRetry } from '../processors/publishProcessor.js';
import { enqueueIdempotentJob } from '../queue/enqueue.js';
import { uploadToCloudinary } from '../services/cloudinary.js';
import { MetaPublishingService } from '../services/meta/publishing.js';

const mediaItemSchema = z.object({
  url: z.string().url().refine((u) => u.startsWith('https://'), {
    message: 'Media URL must be a public HTTPS URL.',
  }),
  mediaType: z.enum(['IMAGE', 'VIDEO']),
});

const createPostSchema = z.object({
  type: z.enum(['IMAGE', 'CAROUSEL', 'REELS', 'STORIES']),
  mediaItems: z.array(mediaItemSchema).min(1).max(10),
  caption: z.string().max(2200).optional(),
  publishNow: z.boolean().default(false),
  scheduledFor: z.string().optional(),
});

const uploadMediaSchema = z.object({
  filename: z.string().trim().min(1),
  mimeType: z.string().trim().refine((m) => m.startsWith('image/') || m.startsWith('video/'), {
    message: 'Only image/* and video/* files are allowed.',
  }),
  base64: z.string().min(1),
});

export function validatePostComposition(
  type: 'IMAGE' | 'CAROUSEL' | 'REELS' | 'STORIES',
  items: Array<{ url: string; mediaType: 'IMAGE' | 'VIDEO' }>
): string | null {
  if (type === 'IMAGE' && (items.length !== 1 || items[0].mediaType !== 'IMAGE')) {
    return 'IMAGE posts require exactly 1 IMAGE item.';
  }
  if (type === 'REELS' && (items.length !== 1 || items[0].mediaType !== 'VIDEO')) {
    return 'REELS posts require exactly 1 VIDEO item.';
  }
  if (type === 'STORIES' && items.length !== 1) {
    return 'STORIES posts require exactly 1 IMAGE or VIDEO item.';
  }
  if (type === 'CAROUSEL' && (items.length < 2 || items.length > 10)) {
    return 'CAROUSEL posts require between 2 and 10 media items.';
  }
  return null;
}

export interface PostsRouterDeps {
  uploadMedia: typeof uploadToCloudinary;
  getQuota: () => ReturnType<MetaPublishingService['getPublishingLimit']>;
}

const defaultDeps: PostsRouterDeps = {
  uploadMedia: uploadToCloudinary,
  getQuota: () => new MetaPublishingService().getPublishingLimit(),
};

export function createPostsRouter(deps: PostsRouterDeps = defaultDeps) {
  const router = Router();

  router.get('/posts', async (_req, res) => {
    const posts = await ScheduledPost.find().sort({ scheduledFor: -1, createdAt: -1 }).limit(100).lean();
    res.json({ posts });
  });

  router.get('/posts/quota', async (_req, res) => {
    const quotaRes = await deps.getQuota();
    if (!quotaRes.ok) {
      res.status(502).json({ error: quotaRes.error ?? 'Failed to fetch publishing quota' });
      return;
    }
    const entry = quotaRes.data?.data?.[0];
    res.json({
      quotaUsage: entry?.quota_usage ?? 0,
      quotaTotal: entry?.config?.quota_total ?? 50,
    });
  });

  router.post('/media/upload', async (req, res) => {
    const parsed = uploadMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid upload payload.' });
      return;
    }

    const rawBase64 = parsed.data.base64.includes(',')
      ? parsed.data.base64.split(',')[1]
      : parsed.data.base64;
    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0) {
      res.status(400).json({ error: 'Uploaded file is empty.' });
      return;
    }

    try {
      const uploaded = await deps.uploadMedia({
        buffer,
        filename: parsed.data.filename,
        mimeType: parsed.data.mimeType,
      });
      res.status(201).json({
        url: uploaded.secureUrl,
        publicId: uploaded.publicId,
        mediaType: uploaded.resourceType === 'video' ? 'VIDEO' : 'IMAGE',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      res.status(500).json({ error: message });
    }
  });

  router.post('/posts', async (req, res) => {
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid post payload.' });
      return;
    }

    const compError = validatePostComposition(parsed.data.type, parsed.data.mediaItems);
    if (compError) {
      res.status(400).json({ error: compError });
      return;
    }

    const scheduledFor = parsed.data.publishNow
      ? new Date()
      : parsed.data.scheduledFor
        ? new Date(parsed.data.scheduledFor)
        : new Date();

    if (Number.isNaN(scheduledFor.getTime())) {
      res.status(400).json({ error: 'Invalid scheduledFor date.' });
      return;
    }

    const post = await ScheduledPost.create({
      type: parsed.data.type,
      mediaItems: parsed.data.mediaItems,
      caption: parsed.data.caption?.trim() || undefined,
      scheduledFor,
      status: 'scheduled',
    });

    if (parsed.data.publishNow || scheduledFor.getTime() <= Date.now()) {
      const postId = String(post._id);
      await enqueueIdempotentJob('PUBLISH_POST', `publish:${postId}`, {
        scheduledPostId: postId,
      });
    }

    res.status(201).json({ post });
  });

  router.post('/posts/:id/retry', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid post id' });
      return;
    }

    const post = await resetScheduledPostForRetry(req.params.id);
    if (!post) {
      const existing = await ScheduledPost.findById(req.params.id).select('status').lean();
      if (!existing) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      res.status(400).json({ error: `Cannot retry a post with status "${existing.status}".` });
      return;
    }

    const postId = String(post._id);
    await Job.findOneAndUpdate(
      { idempotencyKey: `publish:${postId}` },
      {
        $set: {
          type: 'PUBLISH_POST',
          payload: { scheduledPostId: postId },
          status: 'pending',
          runAt: new Date(),
          attempts: 0,
        },
        $unset: { lockedAt: '', lastError: '' },
      },
      { upsert: true }
    );

    res.json({ post });
  });

  router.delete('/posts/:id', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid post id' });
      return;
    }

    const post = await ScheduledPost.findById(req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    if (post.status === 'processing' || post.status === 'published') {
      res.status(400).json({ error: `Cannot delete a post with status "${post.status}".` });
      return;
    }

    await ScheduledPost.deleteOne({ _id: post._id });
    res.json({ deleted: true });
  });

  return router;
}
