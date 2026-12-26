import { Schema, model, type Document } from 'mongoose';

export interface IKnowledgeEntry extends Document {
  category: string;
  title: string;
  content: string;
  keywords: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const knowledgeEntrySchema = new Schema<IKnowledgeEntry>(
  {
    category: { type: String, required: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    keywords: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const KnowledgeEntry = model<IKnowledgeEntry>('KnowledgeEntry', knowledgeEntrySchema);
