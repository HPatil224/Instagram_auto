import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { globalErrorHandler, notFoundHandler } from '../middleware/errorHandler.js';
import { DeliveryLog, Job, ScheduledPost } from '../models/index.js';
import { createLogsRouter } from '../routes/logs.js';
import { MetaGraphClient } from '../services/meta/client.js';

function invokeLogsRouter(
  router: ReturnType<typeof createLogsRouter>,
  method: 'GET' | 'POST',
  urlPath: string,
  query: Record<string, string> = {}
) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const req = {
      method,
      url: urlPath,
      originalUrl: urlPath,
      query,
      headers: {},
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
    } as unknown as Response;

    router(req, res, (err?: unknown) => {
      if (err) reject(err);
      else resolve({ status: 404, body: { error: 'Not Found' } });
    });
  });
}

describe('M6 Delivery Logs, Job Retry, Error Handling & Resilience', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('filters DeliveryLogs and returns summary counts on GET /api/logs', async () => {
    vi.spyOn(DeliveryLog, 'find').mockReturnValueOnce({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValueOnce([
            { actionType: 'SEND_DM', status: 'success', httpStatus: 200, targetId: 'igsid_1' },
          ]),
        }),
      }),
    } as never);
    vi.spyOn(DeliveryLog, 'countDocuments')
      .mockResolvedValueOnce(10 as never)
      .mockResolvedValueOnce(8 as never)
      .mockResolvedValueOnce(2 as never);

    const router = createLogsRouter();
    const res = await invokeLogsRouter(router, 'GET', '/logs', {
      actionType: 'SEND_DM',
      status: 'success',
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      logs: [{ actionType: 'SEND_DM', status: 'success', httpStatus: 200, targetId: 'igsid_1' }],
      summary: { total: 10, success: 8, failed: 2 },
    });
  });

  it('re-queues a failed job on POST /api/jobs/:id/retry', async () => {
    const jobId = new Types.ObjectId().toString();
    const spy = vi.spyOn(Job, 'findOneAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({ _id: jobId, status: 'pending', attempts: 0 }),
    } as never);

    const router = createLogsRouter();
    const res = await invokeLogsRouter(router, 'POST', `/jobs/${jobId}/retry`);
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledWith(
      { _id: jobId, status: 'failed' },
      expect.objectContaining({ $set: expect.objectContaining({ status: 'pending', attempts: 0 }) }),
      { new: true }
    );
  });

  it('returns clean JSON from notFoundHandler and globalErrorHandler without leaking in prod', () => {
    const makeRes = () => {
      const state = { statusCode: 200, headersSent: false, payload: null as unknown };
      const res = {
        get headersSent() {
          return state.headersSent;
        },
        status(c: number) {
          state.statusCode = c;
          return res;
        },
        json(p: unknown) {
          state.payload = p;
          return res;
        },
      } as unknown as Response;
      return { res, state };
    };

    const r404 = makeRes();
    notFoundHandler({} as Request, r404.res);
    expect(r404.state.statusCode).toBe(404);
    expect(r404.state.payload).toEqual({ error: 'Route not found' });

    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const r500 = makeRes();

    globalErrorHandler(new Error('Sensitive DB URI detail'), {} as Request, r500.res, vi.fn());
    process.env.NODE_ENV = prevEnv;
    expect(r500.state.statusCode).toBe(500);
    expect(r500.state.payload).toEqual({ error: 'Internal server error' });
  });

  it('catches MetaGraphClient network timeouts cleanly with nested cause instead of throwing', async () => {
    const cause = Object.assign(new Error('Connect Timeout Error'), {
      code: 'UND_ERR_CONNECT_TIMEOUT',
    });
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(
      new TypeError('fetch failed', { cause })
    );
    const client = new MetaGraphClient('tok', 'v21.0');
    const res = await client.request('17841425553705893');
    expect(res.ok).toBe(false);
    expect(res.status).toBe(0);
    expect(res.error).toContain('UND_ERR_CONNECT_TIMEOUT');
    expect(res.error).toContain('Connect Timeout Error');
  });

  it('resets failed ScheduledPost when retrying a PUBLISH_POST job via POST /jobs/:id/retry', async () => {
    const jobId = new Types.ObjectId().toString();
    const postId = new Types.ObjectId().toString();
    vi.spyOn(Job, 'findOneAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({
        _id: jobId,
        type: 'PUBLISH_POST',
        payload: { scheduledPostId: postId },
        status: 'pending',
        attempts: 0,
      }),
    } as never);
    const postSpy = vi.spyOn(ScheduledPost, 'findOneAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce({ _id: postId, status: 'scheduled' }),
    } as never);

    const router = createLogsRouter();
    const res = await invokeLogsRouter(router, 'POST', `/jobs/${jobId}/retry`);
    expect(res.status).toBe(200);
    expect(postSpy).toHaveBeenCalledWith(
      { _id: postId, status: 'failed' },
      { $set: { status: 'scheduled' }, $unset: { error: '' } },
      { new: true }
    );
  });
});
