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
    if (!env.META_IG_USER_ID || !env.META_ACCESS_TOKEN) return 0;

    this.inFlight = true;
    let enqueued = 0;
    try {
      const res = await fetchInstagramConversations(env.META_IG_USER_ID);
      if (!res.ok || !res.data?.data) {
        console.warn('[DmPoller] Failed to fetch conversations:', res.error);
        return 0;
      }

      for (const conv of res.data.data) {
        const messages = conv.messages?.data ?? [];
        // Meta returns newest-first; collect unread/unreplied inbound text messages until we hit our own reply.
        // Skip empty-text events (e.g. link previews/attachments) so they don't shadow a real text DM.
        const pendingInbound: typeof messages = [];
        for (const msg of messages) {
          if (msg.from?.id === env.META_IG_USER_ID) break;
          if (!msg.id || !msg.from?.id) continue;
          if (typeof msg.message !== 'string' || !msg.message.trim()) continue;
          pendingInbound.push(msg);
        }

        // Enqueue oldest-first so multi-part messages keep natural order
        for (const msg of pendingInbound.reverse()) {
          const ts = msg.created_time ? Date.parse(msg.created_time) : Date.now();
          if (!Number.isNaN(ts) && Date.now() - ts > 24 * 60 * 60 * 1000) continue;

          const added = await enqueueIdempotentJob('PROCESS_DM', `dm:${msg.id}`, {
            mid: msg.id,
            senderId: msg.from!.id!,
            senderUsername: msg.from!.username,
            text: msg.message!,
            timestamp: Number.isNaN(ts) ? Date.now() : ts,
          });
          if (added) enqueued += 1;
        }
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
