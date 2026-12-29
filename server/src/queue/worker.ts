import { Job, type IJob } from '../models/index.js';
import { processCommentJob, type CommentJobPayload } from '../processors/commentProcessor.js';
import { processDmJob, type DmJobPayload } from '../processors/dmProcessor.js';
import { processPublishPostJob, type PublishPostJobPayload } from '../processors/publishProcessor.js';

export async function dispatchJob(job: IJob): Promise<void> {
  switch (job.type) {
    case 'PROCESS_COMMENT':
      await processCommentJob(job.payload as unknown as CommentJobPayload);
      return;
    case 'PROCESS_DM':
      await processDmJob(job.payload as unknown as DmJobPayload, undefined, {
        retriesRemaining: job.attempts < job.maxAttempts,
      });
      return;
    case 'PUBLISH_POST':
      await processPublishPostJob(job.payload as unknown as PublishPostJobPayload, undefined, {
        retriesRemaining: job.attempts < job.maxAttempts,
      });
      return;
    default:
      throw new Error(`Unhandled job type: ${job.type}`);
  }
}

export class JobWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private inFlight = false;

  start(intervalMs = 1500) {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => {
      void this.tick();
    }, intervalMs);
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async tick(): Promise<boolean> {
    if (!this.running || this.inFlight) return false;
    this.inFlight = true;
    try {
      const now = new Date();
      const job = await Job.findOneAndUpdate(
        { status: 'pending', runAt: { $lte: now } },
        { $set: { status: 'processing', lockedAt: now }, $inc: { attempts: 1 } },
        { sort: { runAt: 1, createdAt: 1 }, new: true }
      );

      if (!job) return false;

      try {
        await dispatchJob(job);
        await Job.updateOne({ _id: job._id }, { $set: { status: 'completed' } });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        const exhausted = job.attempts >= job.maxAttempts;
        const retryAt = new Date(Date.now() + job.attempts * 5000);
        await Job.updateOne(
          { _id: job._id },
          {
            $set: {
              status: exhausted ? 'failed' : 'pending',
              lastError: msg,
              ...(exhausted ? {} : { runAt: retryAt }),
            },
          }
        );
      }
      return true;
    } finally {
      this.inFlight = false;
    }
  }
}
