import { Schema, model, type Document } from 'mongoose';

export const DEFAULT_FOLLOW_GATE_MESSAGE =
  "Hey! 👋 Thanks for reaching out to @apex_jee_academy. Please follow our Instagram page first to unlock batch fees, timings & AI counseling — then tap \"I've Followed ✓\" or message us again here!";

export interface ISpamRuleConfig extends Document {
  key: string;
  enabled: boolean;
  blockedTerms: string[];
  followGateEnabled: boolean;
  followGateMessage: string;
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
    followGateEnabled: { type: Boolean, default: true },
    followGateMessage: { type: String, default: DEFAULT_FOLLOW_GATE_MESSAGE },
  },
  { timestamps: true }
);

export const SpamRuleConfig = model<ISpamRuleConfig>('SpamRuleConfig', spamRuleConfigSchema);
