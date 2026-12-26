import { Schema, model, type Document, type Types } from 'mongoose';

export interface ILead extends Document {
  conversationId: Types.ObjectId;
  igScopedUserId: string;
  name?: string;
  phone?: string;
  email?: string;
  interest?: string;
  status: 'new' | 'contacted' | 'enrolled';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const leadSchema = new Schema<ILead>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, unique: true },
    igScopedUserId: { type: String, required: true, index: true },
    name: { type: String, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    interest: { type: String, trim: true },
    status: { type: String, enum: ['new', 'contacted', 'enrolled'], default: 'new', index: true },
    notes: { type: String },
  },
  { timestamps: true }
);

export const Lead = model<ILead>('Lead', leadSchema);
