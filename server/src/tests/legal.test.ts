import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommentEvent, Conversation, Lead, Message } from '../models/index.js';
import { createLegalRouter, parseMetaSignedRequest } from '../routes/legal.js';

function makeSignedRequest(payloadObj: Record<string, unknown>, secret: string): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${sig}.${payload}`;
}

function invokeLegalRouter(
  router: ReturnType<typeof createLegalRouter>,
  method: 'GET' | 'POST',
  urlPath: string,
  options: { body?: Record<string, unknown>; query?: Record<string, string> } = {}
) {
  return new Promise<{ status: number; body: unknown; type?: string }>((resolve, reject) => {
    const req = {
      method,
      url: urlPath,
      originalUrl: urlPath,
      body: options.body ?? {},
      query: options.query ?? {},
      headers: { host: 'apex.onrender.com', 'x-forwarded-proto': 'https' },
      protocol: 'http',
      get(name: string) {
        return name.toLowerCase() === 'host' ? 'apex.onrender.com' : undefined;
      },
    } as unknown as Request;

    let statusCode = 200;
    let contentType: string | undefined;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      type(t: string) {
        contentType = t;
        return this;
      },
      send(payload: unknown) {
        resolve({ status: statusCode, body: payload, type: contentType });
        return this;
      },
      json(payload: unknown) {
        resolve({ status: statusCode, body: payload, type: 'json' });
        return this;
      },
    } as unknown as Response;

    router(req, res, (err?: unknown) => {
      if (err) reject(err);
      else resolve({ status: 404, body: { error: 'Not Found' } });
    });
  });
}

describe('Legal & Meta Compliance Routes (/privacy, /terms, /data-deletion)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('serves HTML pages for /privacy, /terms, and /data-deletion', async () => {
    const router = createLegalRouter();

    const priv = await invokeLegalRouter(router, 'GET', '/privacy');
    expect(priv.status).toBe(200);
    expect(String(priv.body)).toContain('Apex JEE Academy');
    expect(String(priv.body)).toContain('Privacy Policy');

    const terms = await invokeLegalRouter(router, 'GET', '/terms');
    expect(terms.status).toBe(200);
    expect(String(terms.body)).toContain('Terms of Service');

    const del = await invokeLegalRouter(router, 'GET', '/data-deletion', {
      query: { code: 'abc123' },
    });
    expect(del.status).toBe(200);
    expect(String(del.body)).toContain('abc123');
  });

  it('parses valid Meta signed_request and rejects tampered signatures', () => {
    const secret = 'test_meta_secret';
    const valid = makeSignedRequest({ algorithm: 'HMAC-SHA256', user_id: 'ig_user_42' }, secret);

    expect(parseMetaSignedRequest(valid, secret)).toEqual({ userId: 'ig_user_42' });
    expect(parseMetaSignedRequest(valid, 'wrong_secret')).toBeNull();
    expect(parseMetaSignedRequest('bad.payload', secret)).toBeNull();
  });

  it('purges user records and returns Meta confirmation JSON on POST /data-deletion/callback', async () => {
    const prevSecret = process.env.META_APP_SECRET;
    process.env.META_APP_SECRET = 'meta_secret_123';

    vi.spyOn(Conversation, 'find').mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValueOnce([{ _id: 'conv_1' }]),
      }),
    } as never);
    const msgDel = vi.spyOn(Message, 'deleteMany').mockResolvedValueOnce({} as never);
    const leadDel = vi.spyOn(Lead, 'deleteMany').mockResolvedValueOnce({} as never);
    const convDel = vi.spyOn(Conversation, 'deleteMany').mockResolvedValueOnce({} as never);
    const commentDel = vi.spyOn(CommentEvent, 'deleteMany').mockResolvedValueOnce({} as never);

    const router = createLegalRouter();
    const signedRequest = makeSignedRequest(
      { algorithm: 'HMAC-SHA256', user_id: 'igsid_99' },
      'meta_secret_123'
    );

    const res = await invokeLegalRouter(router, 'POST', '/data-deletion/callback', {
      body: { signed_request: signedRequest },
    });

    process.env.META_APP_SECRET = prevSecret;

    expect(res.status).toBe(200);
    const json = res.body as { url: string; confirmation_code: string };
    expect(json.confirmation_code).toMatch(/^[a-f0-9]{16}$/);
    expect(json.url).toBe(`https://apex.onrender.com/data-deletion?code=${json.confirmation_code}`);
    expect(msgDel).toHaveBeenCalledWith({ conversationId: { $in: ['conv_1'] } });
    expect(leadDel).toHaveBeenCalledWith({ conversationId: { $in: ['conv_1'] } });
    expect(convDel).toHaveBeenCalledWith({ _id: { $in: ['conv_1'] } });
    expect(commentDel).toHaveBeenCalledWith({ fromId: 'igsid_99' });
  });
});
