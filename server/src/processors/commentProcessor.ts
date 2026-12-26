import { CommentEvent } from '../models/index.js';

export interface CommentJobPayload {
  commentId: string;
  mediaId: string;
  parentId?: string;
  fromId: string;
  fromUsername?: string;
  text: string;
  source: 'webhook' | 'poll';
}

export async function processCommentJob(payload: CommentJobPayload): Promise<{ created: boolean }> {
  try {
    await CommentEvent.create({
      commentId: payload.commentId,
      mediaId: payload.mediaId,
      parentId: payload.parentId,
      fromId: payload.fromId,
      fromUsername: payload.fromUsername,
      text: payload.text,
      source: payload.source,
      publicReplyStatus: 'pending',
      privateReplyStatus: 'pending',
    });

    console.log(
      `[M1 Comment Logged] commentId=${payload.commentId} mediaId=${payload.mediaId} from=${payload.fromUsername ?? payload.fromId} text=${JSON.stringify(payload.text)}`
    );
    return { created: true };
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      return { created: false };
    }
    throw err;
  }
}
