import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Conversation, Lead, Message } from '../models/index.js';
import {
  requireAuth,
  signAuthToken,
  verifyAuthToken,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import { createAuthRouter } from '../routes/auth.js';
import { createChatsRouter } from '../routes/chats.js';
import { createLeadsRouter } from '../routes/leads.js';

function invokeRouter(
  router: ReturnType<typeof createAuthRouter> | ReturnType<typeof createChatsRouter> | ReturnType<typeof createLeadsRouter>,
  method: 'GET' | 'POST' | 'PATCH',
  urlPath: string,
  options: { headers?: Record<string, string>; body?: unknown } = {}
) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const headers = Object.fromEntries(
      Object.entries(options.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v])
    );
    const req = {
      method,
      url: urlPath,
      originalUrl: urlPath,
      headers,
      body: options.body ?? {},
      query: {},
      header(name: string) {
        return headers[name.toLowerCase()];
      },
    } as unknown as Request;

    let statusCode = 200;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        resolve({ status: statusCode, body: payload });
        return this;
      },
      send(payload: unknown) {
        resolve({ status: statusCode, body: payload });
        return this;
      },
    } as unknown as Response;

    router(req, res, (err?: unknown) => {
      if (err) reject(err);
      else resolve({ status: 404, body: { error: 'Not Found' } });
    });
  });
}

describe('M4 Dashboard Auth, Chats, Pause/Resume, Manual Reply & Leads', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('signs, verifies, and enforces JWT authentication in requireAuth', () => {
    const secret = 'super_secret_test_key_32_characters';
    process.env.JWT_SECRET = secret;
    const token = signAuthToken('admin', secret, 3600);
    expect(verifyAuthToken(token, secret)?.sub).toBe('admin');
    expect(verifyAuthToken(token + 'x', secret)).toBeNull();

    const next = vi.fn();
    let statusCode = 200;
    const res = {
      status(c: number) {
        statusCode = c;
        return this;
      },
      json: vi.fn(),
    } as unknown as Response;

    const reqNoAuth = { header: () => undefined } as unknown as AuthenticatedRequest;
    requireAuth(reqNoAuth, res, next);
    expect(statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();

    const reqWithAuth = { header: () => `Bearer ${token}` } as unknown as AuthenticatedRequest;
    requireAuth(reqWithAuth, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(reqWithAuth.adminUser).toBe('admin');
  });

  it('validates login credentials on POST /api/auth/login', async () => {
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'secret_password';
    process.env.JWT_SECRET = 'jwt_secret_for_testing_only_12345';

    const router = createAuthRouter();
    const bad = await invokeRouter(router, 'POST', '/login', {
      body: { username: 'admin', password: 'wrong' },
    });
    expect(bad.status).toBe(401);

    const ok = await invokeRouter(router, 'POST', '/login', {
      body: { username: 'admin', password: 'secret_password' },
    });
    expect(ok.status).toBe(200);
    expect((ok.body as { token?: string }).token).toBeTruthy();
  });

  it('toggles botPaused on PATCH /api/chats/:id/pause', async () => {
    const convId = new Types.ObjectId().toString();
    const updateSpy = vi.spyOn(Conversation, 'findByIdAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({
        _id: convId,
        igScopedUserId: 'u_1',
        botPaused: true,
        pauseReason: 'operator',
      }),
    } as never);

    const router = createChatsRouter({ sendDm: vi.fn() });
    const res = await invokeRouter(router, 'PATCH', `/${convId}/pause`, {
      body: { paused: true },
    });

    expect(res.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledWith(
      convId,
      { $set: { botPaused: true, pauseReason: 'operator' } },
      { new: true }
    );
  });

  it('auto-pauses bot and delivers manual reply on POST /api/chats/:id/reply', async () => {
    const convId = new Types.ObjectId().toString();
    const updateSpy = vi.spyOn(Conversation, 'findByIdAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({
        _id: convId,
        igScopedUserId: 'igsid_99',
        botPaused: true,
        pauseReason: 'manual_reply',
      }),
    } as never);
    const msgSpy = vi.spyOn(Message, 'create').mockResolvedValueOnce({
      _id: new Types.ObjectId(),
      senderType: 'human',
      text: 'Counselor here!',
      status: 'sent',
    } as never);

    const sendDmMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, data: { message_id: 'mid_human_1' } });

    const router = createChatsRouter({ sendDm: sendDmMock });
    const res = await invokeRouter(router, 'POST', `/${convId}/reply`, {
      body: { text: 'Counselor here!' },
    });

    expect(res.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledWith(
      convId,
      expect.objectContaining({
        $set: expect.objectContaining({ botPaused: true, pauseReason: 'manual_reply' }),
      }),
      { new: true }
    );
    expect(sendDmMock).toHaveBeenCalledWith('igsid_99', 'Counselor here!');
    expect(msgSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        direction: 'outbound',
        senderType: 'human',
        text: 'Counselor here!',
        status: 'sent',
      })
    );
  });

  it('updates lead status and notes on PATCH /api/leads/:id', async () => {
    const leadId = new Types.ObjectId().toString();
    vi.spyOn(Lead, 'findByIdAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({
        _id: leadId,
        status: 'enrolled',
        notes: 'Joined Target Batch',
      }),
    } as never);

    const router = createLeadsRouter();
    const res = await invokeRouter(router, 'PATCH', `/${leadId}`, {
      body: { status: 'enrolled', notes: 'Joined Target Batch' },
    });

    expect(res.status).toBe(200);
    expect((res.body as { lead: { status: string } }).lead.status).toBe('enrolled');
  });
});
