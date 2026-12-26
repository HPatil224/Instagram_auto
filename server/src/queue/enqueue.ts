import { Job, type JobType } from '../models/index.js';

export async function enqueueIdempotentJob(
  type: JobType,
  idempotencyKey: string,
  payload: Record<string, unknown>,
  runAt: Date = new Date()
): Promise<boolean> {
  try {
    await Job.create({
      type,
      idempotencyKey,
      payload,
      status: 'pending',
      runAt,
    });
    return true;
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      return false;
    }
    throw err;
  }
}
