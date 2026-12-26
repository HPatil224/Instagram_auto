import { CommentEvent, Conversation, Message } from '../models/index.js';
import { sendPrivateReplyForComment, sendPublicCommentReply } from '../services/meta/comments.js';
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

export async function processCommentJob(
  payload: CommentJobPayload,
  deps = {
    findMatchingRule,
    sendPublicCommentReply,
    sendPrivateReplyForComment,
  }
): Promise<{ created: boolean; matched: boolean }> {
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

  // Ignore replies to comments if parentId is present and non-zero
  if (payload.parentId && payload.parentId !== '0') {
    await CommentEvent.updateOne(
      { _id: eventDoc._id },
      { $set: { publicReplyStatus: 'skipped', privateReplyStatus: 'skipped' } }
    );
    return { created: true, matched: false };
  }

  const rule = await deps.findMatchingRule(payload.text, payload.mediaId);
  if (!rule) {
    await CommentEvent.updateOne(
      { _id: eventDoc._id },
      { $set: { publicReplyStatus: 'skipped', privateReplyStatus: 'skipped' } }
    );
    return { created: true, matched: false };
  }

  const publicReplyText = pickPublicReplyTemplate(rule);
  const publicRes = await deps.sendPublicCommentReply(payload.commentId, publicReplyText);
  const publicStatus = publicRes.ok ? 'sent' : 'failed';

  let privateStatus: 'sent' | 'skipped' | 'failed' = 'skipped';
  if (isWithinSevenDays(commentDate)) {
    const privateRes = await deps.sendPrivateReplyForComment(payload.commentId, rule.privateReplyText);
    privateStatus = privateRes.ok ? 'sent' : 'failed';

    if (privateRes.ok && privateRes.data?.recipient_id) {
      const conv = await Conversation.findOneAndUpdate(
        { igScopedUserId: privateRes.data.recipient_id },
        {
          $set: {
            ...(payload.fromUsername ? { username: payload.fromUsername } : {}),
            lastMessagePreview: rule.privateReplyText.slice(0, 120),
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
        text: rule.privateReplyText,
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
