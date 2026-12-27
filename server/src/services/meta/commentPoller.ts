import { loadEnv } from '../../config/env.js';
import { enqueueIdempotentJob } from '../../queue/enqueue.js';
import { fetchRecentMediaComments } from './comments.js';

export class CommentPoller {
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;

  start(intervalMinutes: number) {
    if (intervalMinutes <= 0 || this.timer) return;
    const ms = Math.max(5000, Math.round(intervalMinutes * 60 * 1000));
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, ms);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async pollOnce(): Promise<number> {
    if (this.inFlight) return 0;
    const env = loadEnv();
    if (!env.META_IG_USER_ID || !env.META_ACCESS_TOKEN) return 0;

    this.inFlight = true;
    let enqueued = 0;
    try {
      const res = await fetchRecentMediaComments(env.META_IG_USER_ID);
      if (!res.ok || !res.data?.data) {
        console.warn('[CommentPoller] Failed to fetch media comments:', res.error);
        return 0;
      }

      for (const media of res.data.data) {
        const comments = media.comments?.data ?? [];
        for (const comment of comments) {
          if (!comment.id || typeof comment.text !== 'string') continue;
          if (comment.from?.id && comment.from.id === env.META_IG_USER_ID) continue;

          const added = await enqueueIdempotentJob('PROCESS_COMMENT', `comment:${comment.id}`, {
            commentId: comment.id,
            mediaId: media.id,
            fromId: comment.from?.id ?? 'unknown',
            fromUsername: comment.from?.username,
            text: comment.text,
            source: 'poll',
            commentCreatedAt: comment.timestamp,
          });
          if (added) enqueued += 1;
        }
      }

      if (enqueued > 0) {
        console.log(`[CommentPoller] Enqueued ${enqueued} new comment(s).`);
      }
      return enqueued;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[CommentPoller] Poll error:', msg);
      return 0;
    } finally {
      this.inFlight = false;
    }
  }
}
