import { Schema, model, type Document } from 'mongoose';

export interface IConversation extends Document {
  igScopedUserId: string;
  username?: string;
  botPaused: boolean;
  pauseReason?: 'manual_reply' | 'needs_human' | 'operator';
  lastUserMessageAt?: Date;
  lastMessagePreview?: string;
  pendingUnlockText?: string;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    igScopedUserId: { type: String, required: true, unique: true, index: true },
    username: { type: String },
    botPaused: { type: Boolean, default: false, index: true },
    pauseReason: { type: String, enum: ['manual_reply', 'needs_human', 'operator'] },
    lastUserMessageAt: { type: Date },
    lastMessagePreview: { type: String },
    pendingUnlockText: { type: String },
  },
  { timestamps: true }
);

export const Conversation = model<IConversation>('Conversation', conversationSchema);
