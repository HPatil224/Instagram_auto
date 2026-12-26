import { KeywordRule, type IKeywordRule } from '../models/index.js';

export function matchKeywordRule(
  text: string,
  mediaId: string,
  rules: IKeywordRule[]
): IKeywordRule | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  // Prefer media-specific rules over global rules
  const sorted = [...rules].sort((a, b) => {
    const aSpec = a.mediaId ? 1 : 0;
    const bSpec = b.mediaId ? 1 : 0;
    return bSpec - aSpec;
  });

  for (const rule of sorted) {
    if (!rule.isActive) continue;
    if (rule.mediaId && rule.mediaId !== mediaId) continue;

    const matched = rule.keywords.some((kw) => {
      const target = kw.trim().toLowerCase();
      if (!target) return false;
      if (rule.matchType === 'exact') {
        return normalized === target;
      }
      return normalized.includes(target);
    });

    if (matched) return rule;
  }

  return null;
}

export function pickPublicReplyTemplate(rule: IKeywordRule, seed = Date.now()): string {
  const templates = rule.publicReplyTemplates;
  if (templates.length === 0) return 'Check your DMs!';
  return templates[Math.abs(seed) % templates.length];
}

export async function findMatchingRule(text: string, mediaId: string): Promise<IKeywordRule | null> {
  const rules = await KeywordRule.find({ isActive: true });
  return matchKeywordRule(text, mediaId, rules);
}
