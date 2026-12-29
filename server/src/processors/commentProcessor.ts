import { CommentEvent, Conversation, Message, SpamRuleConfig } from '../models/index.js';
import {
  hideInstagramComment,
  sendPrivateReplyForComment,
  sendPublicCommentReply,
} from '../services/meta/comments.js';
import {
  checkUserFollowsBusiness,
  getFollowGateConfig,
} from '../services/meta/messaging.js';
import { findMatchingRule, pickPublicReplyTemplate } from '../services/ruleMatcher.js';

export interface CommentJobPayload {
  commentId: string;
  mediaId: string;
  parentId?: string;
  fromId: string;
  fromUsername?: string;
  text: string;
  source: 'webhook' | 'poll';
  commentCreatedAt?: string;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function isWithinSevenDays(createdAt?: Date | string, now = new Date()): boolean {
  if (!createdAt) return true;
  const ts = createdAt instanceof Date ? createdAt.getTime() : Date.parse(createdAt);
  if (Number.isNaN(ts)) return true;
  return now.getTime() - ts <= SEVEN_DAYS_MS;
}

export async function isSpamComment(text: string): Promise<boolean> {
  const cfg = await SpamRuleConfig.findOne({ key: 'default' }).lean();
  if (!cfg || !cfg.enabled || cfg.blockedTerms.length === 0) return false;
  const lower = text.toLowerCase();
  return cfg.blockedTerms.some((term) => {
    const clean = term.trim().toLowerCase();
    return clean.length > 0 && lower.includes(clean);
  });
}

export interface CommentProcessorDeps {
  findMatchingRule: typeof findMatchingRule;
  sendPublicCommentReply: typeof sendPublicCommentReply;
  sendPrivateReplyForComment: typeof sendPrivateReplyForComment;
  hideInstagramComment: typeof hideInstagramComment;
  isSpamComment: typeof isSpamComment;
  getFollowGate: typeof getFollowGateConfig;
  checkFollowStatus: typeof checkUserFollowsBusiness;
}

const defaultCommentDeps: CommentProcessorDeps = {
  findMatchingRule,
  sendPublicCommentReply,
  sendPrivateReplyForComment,
  hideInstagramComment,
  isSpamComment,
  getFollowGate: getFollowGateConfig,
  checkFollowStatus: checkUserFollowsBusiness,
};

export async function processCommentJob(
  payload: CommentJobPayload,
  deps: Partial<CommentProcessorDeps> = {}
): Promise<{ created: boolean; matched: boolean; spamHidden?: boolean }> {
  const resolved = { ...defaultCommentDeps, ...deps };
  const commentDate = payload.commentCreatedAt ? new Date(payload.commentCreatedAt) : undefined;

  let eventDoc;
  try {
    eventDoc = await CommentEvent.create({
      commentId: payload.commentId,
      mediaId: payload.mediaId,
      parentId: payload.parentId,
      fromId: payload.fromId,
      fromUsername: payload.fromUsername,
      text: payload.text,
      source: payload.source,
      commentCreatedAt: commentDate,
      publicReplyStatus: 'pending',
      privateReplyStatus: 'pending',
    });
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      // Duplicate comment event — never send duplicate replies.
      return { created: false, matched: false };
    }
    throw err;
  }

  console.log(
    `[Comment Logged] commentId=${payload.commentId} source=${payload.source} from=${payload.fromUsername ?? payload.fromId} text=${JSON.stringify(payload.text)}`
  );

  // Auto-moderate spam comments before keyword matching
  if (await resolved.isSpamComment(payload.text)) {
    const hideRes = await resolved.hideInstagramComment(payload.commentId, true);
    await CommentEvent.updateOne(
      { _id: eventDoc._id },
      {
        $set: {
          spamFlagged: true,
          moderationStatus: hideRes.ok ? 'hidden' : 'visible',
          publicReplyStatus: 'skipped',
          privateReplyStatus: 'skipped',
        },
      }
    );
    return { created: true, matched: false, spamHidden: hideRes.ok };
  }

  // Ignore replies to comments if parentId is present and non-zero
  if (payload.parentId && payload.parentId !== '0') {
    await CommentEvent.updateOne(
      { _id: eventDoc._id },
      { $set: { publicReplyStatus: 'skipped', privateReplyStatus: 'skipped' } }
    );
    return { created: true, matched: false };
  }

  const rule = await resolved.findMatchingRule(payload.text, payload.mediaId);
  if (!rule) {
    await CommentEvent.updateOne(
      { _id: eventDoc._id },
      { $set: { publicReplyStatus: 'skipped', privateReplyStatus: 'skipped' } }
    );
    return { created: true, matched: false };
  }

  const publicReplyText = pickPublicReplyTemplate(rule);
  const publicRes = await resolved.sendPublicCommentReply(payload.commentId, publicReplyText);
  const publicStatus = publicRes.ok ? 'sent' : 'failed';

  let privateStatus: 'sent' | 'skipped' | 'failed' = 'skipped';
  if (isWithinSevenDays(commentDate)) {
    const [followGate, followStatus] = await Promise.all([
      resolved.getFollowGate(),
      resolved.checkFollowStatus(payload.fromId),
    ]);
    const shouldGateComment =
      followGate.enabled && (!followStatus.known || followStatus.follows === false);

    const dmText = shouldGateComment
      ? `Hey! 👋 Thanks for commenting on @apex_jee_academy! Please follow our Instagram account first, then reply "Followed" right here in DM to unlock "${rule.name}".`
      : rule.privateReplyText;

    const privateRes = await resolved.sendPrivateReplyForComment(payload.commentId, dmText);
    privateStatus = privateRes.ok ? 'sent' : 'failed';

    if (privateRes.ok && privateRes.data?.recipient_id) {
      const conv = await Conversation.findOneAndUpdate(
        { igScopedUserId: privateRes.data.recipient_id },
        {
          $set: {
            ...(payload.fromUsername ? { username: payload.fromUsername } : {}),
            lastMessagePreview: dmText.slice(0, 120),
            ...(shouldGateComment ? { pendingUnlockText: rule.privateReplyText } : {}),
          },
          $setOnInsert: {
            igScopedUserId: privateRes.data.recipient_id,
            botPaused: false,
          },
        },
        { upsert: true, new: true }
      );

      await Message.create({
        conversationId: conv._id,
        ...(privateRes.data.message_id ? { mid: privateRes.data.message_id } : {}),
        direction: 'outbound',
        senderType: 'bot',
        text: dmText,
        replyToCommentId: payload.commentId,
        status: 'sent',
      });
    }
  }

  await CommentEvent.updateOne(
    { _id: eventDoc._id },
    {
      $set: {
        matchedRuleId: rule._id,
        publicReplyStatus: publicStatus,
        privateReplyStatus: privateStatus,
      },
    }
  );

  return { created: true, matched: true };
}
