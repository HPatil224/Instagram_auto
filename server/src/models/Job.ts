import { Schema, model, type Document } from 'mongoose';

export type JobType = 'PROCESS_COMMENT' | 'PROCESS_DM' | 'PUBLISH_POST' | 'POLL_COMMENTS';

export interface IJob extends Document {
  type: JobType;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  runAt: Date;
  attempts: number;
  maxAttempts: number;
  lockedAt?: Date;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    type: {
      type: String,
      enum: ['PROCESS_COMMENT', 'PROCESS_DM', 'PUBLISH_POST', 'POLL_COMMENTS'],
      required: true,
    },
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    runAt: { type: Date, default: Date.now, index: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lockedAt: { type: Date },
    lastError: { type: String },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, runAt: 1 });

export const Job = model<IJob>('Job', jobSchema);
