import { Schema, model, type Document } from 'mongoose';

export interface IKeywordRule extends Document {
  name: string;
  keywords: string[];
  matchType: 'exact' | 'contains';
  mediaId?: string;
  publicReplyTemplates: string[];
  privateReplyText: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const keywordRuleSchema = new Schema<IKeywordRule>(
  {
    name: { type: String, required: true, trim: true },
    keywords: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => arr.length > 0,
        message: 'At least one keyword is required.',
      },
    },
    matchType: { type: String, enum: ['exact', 'contains'], default: 'contains' },
    mediaId: { type: String, trim: true },
    publicReplyTemplates: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => arr.length > 0,
        message: 'At least one public reply template is required.',
      },
    },
    privateReplyText: { type: String, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const KeywordRule = model<IKeywordRule>('KeywordRule', keywordRuleSchema);
