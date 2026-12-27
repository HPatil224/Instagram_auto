import { Schema, model, type Document, type Types } from 'mongoose';

export type ReplySendStatus = 'pending' | 'sent' | 'skipped' | 'failed';

export interface ICommentEvent extends Document {
  commentId: string;
  mediaId: string;
  parentId?: string;
  fromId: string;
  fromUsername?: string;
  text: string;
  source: 'webhook' | 'poll';
  matchedRuleId?: Types.ObjectId;
  publicReplyStatus: ReplySendStatus;
  privateReplyStatus: ReplySendStatus;
  moderationStatus: 'visible' | 'hidden' | 'deleted';
  spamFlagged: boolean;
  commentCreatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const commentEventSchema = new Schema<ICommentEvent>(
  {
    commentId: { type: String, required: true, unique: true, index: true },
    mediaId: { type: String, required: true, index: true },
    parentId: { type: String },
    fromId: { type: String, required: true },
    fromUsername: { type: String },
    text: { type: String, required: true },
    source: { type: String, enum: ['webhook', 'poll'], required: true },
    matchedRuleId: { type: Schema.Types.ObjectId, ref: 'KeywordRule' },
    publicReplyStatus: {
      type: String,
      enum: ['pending', 'sent', 'skipped', 'failed'],
      default: 'pending',
    },
    privateReplyStatus: {
      type: String,
      enum: ['pending', 'sent', 'skipped', 'failed'],
      default: 'pending',
    },
    moderationStatus: {
      type: String,
      enum: ['visible', 'hidden', 'deleted'],
      default: 'visible',
      index: true,
    },
    spamFlagged: { type: Boolean, default: false, index: true },
    commentCreatedAt: { type: Date },
  },
  { timestamps: true }
);

export const CommentEvent = model<ICommentEvent>('CommentEvent', commentEventSchema);
