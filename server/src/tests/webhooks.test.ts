import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { metaSignatureMiddleware, verifyMetaSignature, type RequestWithRawBody } from '../middleware/verifyMetaSignature.js';
import { createWebhookRouter, extractInstagramWebhookEvents } from '../routes/webhooks.js';
import * as enqueueModule from '../queue/enqueue.js';

function signPayload(raw: string, secret: string): string {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
}

function invokeRouter(
  router: ReturnType<typeof createWebhookRouter>,
  method: 'GET' | 'POST',
  urlPath: string,
  options: {
    query?: Record<string, string>;
    headers?: Record<string, string>;
    body?: unknown;
    rawBody?: Buffer;
  } = {}
) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const headers = Object.fromEntries(
      Object.entries(options.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v])
    );
    const req = {
      method,
      url: urlPath,
      originalUrl: urlPath,
      query: options.query ?? {},
      headers,
      body: options.body,
      rawBody: options.rawBody,
      header(name: string) {
        return headers[name.toLowerCase()];
      },
    } as unknown as RequestWithRawBody;

    let statusCode = 200;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      send(payload: unknown) {
        resolve({ status: statusCode, body: payload });
        return this;
      },
      json(payload: unknown) {
        resolve({ status: statusCode, body: payload });
        return this;
      },
    } as unknown as Response;

    router(req as Request, res, (err?: unknown) => {
      if (err) reject(err);
      else resolve({ status: 404, body: 'Not Found' });
    });
  });
}

describe('M1 Webhook Signature & Event Parsing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifies valid X-Hub-Signature-256 and rejects tampered payloads', () => {
    const secret = 'test_app_secret';
    const raw = Buffer.from('{"object":"instagram"}', 'utf8');
    const validSig = signPayload(raw.toString('utf8'), secret);

    expect(verifyMetaSignature(raw, validSig, secret)).toBe(true);
    expect(verifyMetaSignature(Buffer.from('{"object":"tampered"}'), validSig, secret)).toBe(false);
    expect(verifyMetaSignature(raw, undefined, secret)).toBe(false);
    expect(verifyMetaSignature(raw, 'sha256=badhex', secret)).toBe(false);
  });

  it('extracts DM and comment events while ignoring echoes and own account', () => {
    const ownId = '17841425553705893';
    const payload = {
      object: 'instagram',
      entry: [
        {
          id: ownId,
          messaging: [
            {
              sender: { id: 'cust_1' },
              recipient: { id: ownId },
              timestamp: 1700000000,
              message: { mid: 'm_1', text: 'JEE fee structure?' },
            },
            {
              sender: { id: ownId },
              recipient: { id: 'cust_1' },
              timestamp: 1700000001,
              message: { mid: 'm_echo', text: 'Echo', is_echo: true },
            },
          ],
          changes: [
            {
              field: 'comments',
              value: {
                id: 'c_1',
                text: 'DETAILS',
                from: { id: 'cust_2', username: 'aspirant_01' },
                media: { id: 'media_1' },
              },
            },
            {
              field: 'comments',
              value: {
                id: 'c_own',
                text: 'Our own reply',
                from: { id: ownId, username: 'apex_jee_academy' },
                media: { id: 'media_1' },
              },
            },
          ],
        },
      ],
    };

    const events = extractInstagramWebhookEvents(payload, ownId);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      kind: 'dm',
      idempotencyKey: 'dm:m_1',
      payload: { mid: 'm_1', senderId: 'cust_1', text: 'JEE fee structure?' },
    });
    expect(events[1]).toMatchObject({
      kind: 'comment',
      idempotencyKey: 'comment:c_1',
      payload: { commentId: 'c_1', mediaId: 'media_1', fromId: 'cust_2', text: 'DETAILS' },
    });
  });

  it('handles GET verification and POST signature check on /webhooks/instagram', async () => {
    process.env.META_VERIFY_TOKEN = 'verify_tok_123';
    process.env.META_APP_SECRET = 'secret_abc';
    process.env.META_IG_USER_ID = '17841425553705893';

    const enqueueSpy = vi.spyOn(enqueueModule, 'enqueueIdempotentJob').mockResolvedValue(true);
    const router = createWebhookRouter();

    const okChallenge = await invokeRouter(router, 'GET', '/instagram', {
      query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'verify_tok_123', 'hub.challenge': '998877' },
    });
    expect(okChallenge).toEqual({ status: 200, body: '998877' });

    const badChallenge = await invokeRouter(router, 'GET', '/instagram', {
      query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '998877' },
    });
    expect(badChallenge.status).toBe(403);

    const bodyObj = {
      object: 'instagram',
      entry: [
        {
          messaging: [
            {
              sender: { id: 'user_99' },
              recipient: { id: '17841425553705893' },
              message: { mid: 'mid_99', text: 'Hello' },
            },
          ],
        },
      ],
    };
    const bodyStr = JSON.stringify(bodyObj);
    const rawBody = Buffer.from(bodyStr, 'utf8');

    const badSigRes = await invokeRouter(router, 'POST', '/instagram', {
      headers: { 'x-hub-signature-256': 'sha256=' + '0'.repeat(64) },
      body: bodyObj,
      rawBody,
    });
    expect(badSigRes.status).toBe(401);

    const validSigRes = await invokeRouter(router, 'POST', '/instagram', {
      headers: { 'x-hub-signature-256': signPayload(bodyStr, 'secret_abc') },
      body: bodyObj,
      rawBody,
    });
    expect(validSigRes).toEqual({ status: 200, body: { received: true, queued: 1 } });
    expect(enqueueSpy).toHaveBeenCalledWith('PROCESS_DM', 'dm:mid_99', expect.any(Object));
    expect(typeof metaSignatureMiddleware).toBe('function');
  });
});
