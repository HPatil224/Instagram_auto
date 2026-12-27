import { Router } from 'express';
import { loadEnv } from '../config/env.js';
import { metaSignatureMiddleware } from '../middleware/verifyMetaSignature.js';
import { enqueueIdempotentJob } from '../queue/enqueue.js';

export interface ParsedWebhookEvent {
  kind: 'comment' | 'dm';
  idempotencyKey: string;
  payload: Record<string, unknown>;
}

export function extractInstagramWebhookEvents(
  body: Record<string, unknown>,
  ownIgUserId: string
): ParsedWebhookEvent[] {
  const events: ParsedWebhookEvent[] = [];
  if (body.object !== 'instagram' || !Array.isArray(body.entry)) {
    return events;
  }

  for (const entry of body.entry as Array<Record<string, unknown>>) {
    if (Array.isArray(entry.messaging)) {
      for (const msgEvent of entry.messaging as Array<Record<string, unknown>>) {
        const sender = msgEvent.sender as { id?: string } | undefined;
        const message = msgEvent.message as
          | {
              mid?: string;
              text?: string;
              is_echo?: boolean;
              quick_reply?: { payload?: string };
              reply_to?: { story?: { id?: string; url?: string } };
            }
          | undefined;
        const postback = msgEvent.postback as { mid?: string; title?: string; payload?: string } | undefined;

        if (!sender?.id || (ownIgUserId && sender.id === ownIgUserId)) continue;

        if (postback && (postback.title || postback.payload)) {
          const postbackText = (postback.title || postback.payload || '').trim();
          const pbId = postback.mid || `pb:${sender.id}:${String(msgEvent.timestamp ?? Date.now())}:${postback.payload ?? postbackText}`;
          events.push({
            kind: 'dm',
            idempotencyKey: `dm:${pbId}`,
            payload: {
              mid: pbId,
              senderId: sender.id,
              text: postbackText,
              contextType: 'postback',
              timestamp: msgEvent.timestamp ?? Date.now(),
            },
          });
          continue;
        }

        if (!message?.mid) continue;
        if (message.is_echo === true) continue;

        const isStory = Boolean(message.reply_to?.story);
        const textValue =
          typeof message.text === 'string' && message.text.trim()
            ? message.text
            : isStory
              ? '[Mentioned or reacted to your Instagram Story]'
              : '';
        if (!textValue) continue;

        const contextType = isStory
          ? 'story_reply'
          : message.quick_reply
            ? 'quick_reply'
            : 'dm';

        events.push({
          kind: 'dm',
          idempotencyKey: `dm:${message.mid}`,
          payload: {
            mid: message.mid,
            senderId: sender.id,
            text: textValue,
            contextType,
            timestamp: msgEvent.timestamp ?? Date.now(),
          },
        });
      }
    }

    if (Array.isArray(entry.changes)) {
      for (const change of entry.changes as Array<Record<string, unknown>>) {
        if (change.field !== 'comments' && change.field !== 'live_comments') continue;
        const value = change.value as
          | {
              id?: string;
              text?: string;
              from?: { id?: string; username?: string };
              media?: { id?: string };
              parent_id?: string;
            }
          | undefined;

        if (!value?.id || !value.from?.id || !value.media?.id) continue;
        if (ownIgUserId && value.from.id === ownIgUserId) continue;
        if (typeof value.text !== 'string') continue;

        events.push({
          kind: 'comment',
          idempotencyKey: `comment:${value.id}`,
          payload: {
            commentId: value.id,
            mediaId: value.media.id,
            parentId: value.parent_id,
            fromId: value.from.id,
            fromUsername: value.from.username,
            text: value.text,
            source: 'webhook',
          },
        });
      }
    }
  }

  return events;
}

export function createWebhookRouter() {
  const router = Router();

  router.get('/instagram', (req, res) => {
    const env = loadEnv();
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === env.META_VERIFY_TOKEN && typeof challenge === 'string') {
      res.status(200).send(challenge);
      return;
    }

    res.status(403).send('Verification failed');
  });

  router.post('/instagram', metaSignatureMiddleware, (req, res) => {
    const env = loadEnv();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const events = extractInstagramWebhookEvents(body, env.META_IG_USER_ID);
    console.log(`[Webhook POST] object=${String(body.object)} parsedEvents=${events.length}`);

    // Respond 200 immediately; enqueue asynchronously.
    res.status(200).json({ received: true, queued: events.length });

    void Promise.all(
      events.map((ev) =>
        enqueueIdempotentJob(
          ev.kind === 'comment' ? 'PROCESS_COMMENT' : 'PROCESS_DM',
          ev.idempotencyKey,
          ev.payload
        )
      )
    ).catch((err) => {
      console.error('Webhook enqueue error:', err);
    });
  });

  return router;
}
