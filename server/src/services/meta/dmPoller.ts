import { loadEnv } from '../../config/env.js';
import { enqueueIdempotentJob } from '../../queue/enqueue.js';
import { fetchInstagramConversations } from './messaging.js';

export class DmPoller {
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
    if (!env.META_PAGE_ID || !env.META_IG_USER_ID || !env.META_ACCESS_TOKEN) return 0;

    this.inFlight = true;
    let enqueued = 0;
    try {
      const res = await fetchInstagramConversations(env.META_PAGE_ID);
      if (!res.ok || !res.data?.data) {
        console.warn('[DmPoller] Failed to fetch conversations:', res.error);
        return 0;
      }

      for (const conv of res.data.data) {
        const messages = conv.messages?.data ?? [];
        // Only inspect the latest message from each conversation so we don't reply to old turns
        const latest = messages[0];
        if (!latest?.id || typeof latest.message !== 'string' || !latest.message.trim()) continue;
        if (!latest.from?.id || latest.from.id === env.META_IG_USER_ID) continue;

        const ts = latest.created_time ? Date.parse(latest.created_time) : Date.now();
        const added = await enqueueIdempotentJob('PROCESS_DM', `dm:${latest.id}`, {
          mid: latest.id,
          senderId: latest.from.id,
          senderUsername: latest.from.username,
          text: latest.message,
          timestamp: Number.isNaN(ts) ? Date.now() : ts,
        });
        if (added) enqueued += 1;
      }

      if (enqueued > 0) {
        console.log(`[DmPoller] Enqueued ${enqueued} new DM(s).`);
      }
      return enqueued;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[DmPoller] Poll error:', msg);
      return 0;
    } finally {
      this.inFlight = false;
    }
  }
}
