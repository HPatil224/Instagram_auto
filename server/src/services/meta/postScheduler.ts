import { ScheduledPost } from '../../models/index.js';
import { enqueueIdempotentJob } from '../../queue/enqueue.js';

export class PostScheduler {
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;

  start(intervalMs = 15000) {
    if (this.timer) return;
    void this.scanDuePosts();
    this.timer = setInterval(() => {
      void this.scanDuePosts();
    }, intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async scanDuePosts(): Promise<number> {
    if (this.inFlight) return 0;
    this.inFlight = true;
    let enqueued = 0;

    try {
      const now = new Date();
      const duePosts = await ScheduledPost.find({
        status: 'scheduled',
        scheduledFor: { $lte: now },
      })
        .select('_id')
        .limit(20)
        .lean();

      for (const post of duePosts) {
        const postId = String(post._id);
        const added = await enqueueIdempotentJob('PUBLISH_POST', `publish:${postId}`, {
          scheduledPostId: postId,
        });
        if (added) enqueued += 1;
      }
      return enqueued;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[PostScheduler] Scan error:', msg);
      return 0;
    } finally {
      this.inFlight = false;
    }
  }
}
