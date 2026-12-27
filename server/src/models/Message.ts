import { Schema, model, type Document, type Types } from 'mongoose';

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  mid?: string;
  direction: 'inbound' | 'outbound';
  senderType: 'user' | 'bot' | 'human';
  text: string;
  replyToCommentId?: string;
  contextType?: 'dm' | 'story_reply' | 'postback' | 'quick_reply';
  status: 'pending' | 'sent' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    mid: { type: String, unique: true, sparse: true },
    direction: { type: String, enum: ['inbound', 'outbound'], required: true },
    senderType: { type: String, enum: ['user', 'bot', 'human'], required: true },
    text: { type: String, required: true },
    replyToCommentId: { type: String },
    contextType: {
      type: String,
      enum: ['dm', 'story_reply', 'postback', 'quick_reply'],
      default: 'dm',
    },
    status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
  },
  { timestamps: true }
);

export const Message = model<IMessage>('Message', messageSchema);
