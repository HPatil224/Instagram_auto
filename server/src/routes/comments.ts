import { Router } from 'express';
import { z } from 'zod';
import { CommentEvent } from '../models/index.js';
import { CommentPoller } from '../services/meta/commentPoller.js';
import {
  deleteInstagramComment,
  hideInstagramComment,
  sendPublicCommentReply,
} from '../services/meta/comments.js';

const hideSchema = z.object({ hide: z.boolean() });
const replySchema = z.object({ message: z.string().trim().min(1).max(1000) });

export interface CommentsRouterDeps {
  hideComment: typeof hideInstagramComment;
  deleteComment: typeof deleteInstagramComment;
  replyComment: typeof sendPublicCommentReply;
  syncComments: () => Promise<number>;
}

const defaultDeps: CommentsRouterDeps = {
  hideComment: hideInstagramComment,
  deleteComment: deleteInstagramComment,
  replyComment: sendPublicCommentReply,
  syncComments: () => new CommentPoller().pollOnce(),
};

export function createCommentsRouter(deps: CommentsRouterDeps = defaultDeps) {
  const router = Router();

  router.get('/comments', async (req, res) => {
    const filterParam = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const filter: Record<string, unknown> = {};
    if (filterParam === 'matched') filter.matchedRuleId = { $exists: true, $ne: null };
    if (filterParam === 'spam') filter.spamFlagged = true;
    if (filterParam === 'hidden') filter.moderationStatus = 'hidden';

    const comments = await CommentEvent.find(filter)
      .sort({ createdAt: -1 })
      .limit(150)
      .populate('matchedRuleId', 'name')
      .lean();

    res.json({ comments });
  });

  router.post('/comments/sync', async (_req, res) => {
    const enqueued = await deps.syncComments();
    res.json({ synced: true, enqueued });
  });

  router.post('/comments/:commentId/hide', async (req, res) => {
    const parsed = hideSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Boolean `hide` field is required.' });
      return;
    }

    const result = await deps.hideComment(req.params.commentId, parsed.data.hide);
    if (!result.ok) {
      res.status(502).json({ error: result.error ?? 'Failed to moderate comment on Meta' });
      return;
    }

    const updated = await CommentEvent.findOneAndUpdate(
      { commentId: req.params.commentId },
      { $set: { moderationStatus: parsed.data.hide ? 'hidden' : 'visible' } },
      { new: true }
    ).lean();

    res.json({ ok: true, comment: updated });
  });

  router.delete('/comments/:commentId', async (req, res) => {
    const result = await deps.deleteComment(req.params.commentId);
    if (!result.ok) {
      res.status(502).json({ error: result.error ?? 'Failed to delete comment on Meta' });
      return;
    }

    const updated = await CommentEvent.findOneAndUpdate(
      { commentId: req.params.commentId },
      { $set: { moderationStatus: 'deleted' } },
      { new: true }
    ).lean();

    res.json({ ok: true, comment: updated });
  });

  router.post('/comments/:commentId/reply', async (req, res) => {
    const parsed = replySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Reply message is required.' });
      return;
    }

    const result = await deps.replyComment(req.params.commentId, parsed.data.message);
    if (!result.ok) {
      res.status(502).json({ error: result.error ?? 'Failed to reply to comment' });
      return;
    }

    await CommentEvent.updateOne(
      { commentId: req.params.commentId },
      { $set: { publicReplyStatus: 'sent' } }
    );

    res.json({ ok: true, replyId: result.data?.id });
  });

  return router;
}
