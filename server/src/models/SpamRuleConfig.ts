import { Schema, model, type Document } from 'mongoose';

export interface ISpamRuleConfig extends Document {
  key: string;
  enabled: boolean;
  blockedTerms: string[];
  updatedAt: Date;
}

const spamRuleConfigSchema = new Schema<ISpamRuleConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    enabled: { type: Boolean, default: true },
    blockedTerms: {
      type: [String],
      default: ['crypto', 'forex', 'bitcoin', 'whatsapp me', 'dm for promo', 'free followers', 'earn money fast'],
    },
  },
  { timestamps: true }
);

export const SpamRuleConfig = model<ISpamRuleConfig>('SpamRuleConfig', spamRuleConfigSchema);
