import { KeywordRule, SpamRuleConfig } from '../models/index.js';

export const DEFAULT_APEX_JEE_RULES = [
  {
    name: 'JEE Batch Details & Fees',
    keywords: ['details', 'fees', 'fee', 'batch', 'admission', 'jee'],
    matchType: 'contains' as const,
    publicReplyTemplates: [
      'Sent you the complete JEE batch details & fee structure in your DM!',
      'Check your DM — just shared our Apex JEE Academy batch timings and fee details!',
    ],
    privateReplyText:
      'Hi! Thanks for commenting on Apex JEE Academy. We offer:\n' +
      '• JEE Target Batch (Class 12 & Droppers) — ₹85,000/yr\n' +
      '• 2-Year Foundation Batch (Class 11) — ₹1,45,000 total\n' +
      '• All-India JEE Test Series — ₹4,500\n\n' +
      'Reply here with your current class (11th / 12th / Dropper) or any question, and I can help you pick the right batch!',
    isActive: true,
  },
  {
    name: 'JEE Scholarship Test',
    keywords: ['scholarship', 'discount', 'test'],
    matchType: 'contains' as const,
    publicReplyTemplates: [
      'Shared the Apex Scholarship Test details in your DM!',
    ],
    privateReplyText:
      'Hi! Our Apex JEE Scholarship Test (ASAT) offers up to 90% tuition fee waiver for JEE Main & Advanced batches. Reply to this message with your name and class to get the next test date!',
    isActive: true,
  },
];

export async function ensureDefaultRules(): Promise<number> {
  let created = 0;
  for (const rule of DEFAULT_APEX_JEE_RULES) {
    const existing = await KeywordRule.findOne({ name: rule.name });
    if (!existing) {
      await KeywordRule.create(rule);
      created += 1;
    }
  }
  const spamCfg = await SpamRuleConfig.findOne({ key: 'default' });
  if (!spamCfg) {
    await SpamRuleConfig.create({ key: 'default' });
  }
  return created;
}
