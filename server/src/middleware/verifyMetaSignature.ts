import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { loadEnv } from '../config/env.js';

export interface RequestWithRawBody extends Request {
  rawBody?: Buffer;
}

export function verifyMetaSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!rawBody || !signatureHeader || !appSecret) {
    return false;
  }

  const prefix = 'sha256=';
  if (!signatureHeader.startsWith(prefix)) {
    return false;
  }

  const providedHex = signatureHeader.slice(prefix.length).trim();
  if (!/^[0-9a-fA-F]{64}$/.test(providedHex)) {
    return false;
  }

  const expectedHex = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const providedBuf = Buffer.from(providedHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function metaSignatureMiddleware(req: RequestWithRawBody, res: Response, next: NextFunction) {
  const env = loadEnv();
  const sig = req.header('x-hub-signature-256');
  if (!verifyMetaSignature(req.rawBody, sig, env.META_APP_SECRET)) {
    console.warn('[Webhook 401] Signature verification failed. Header present:', Boolean(sig));
    res.status(401).json({ error: 'Invalid X-Hub-Signature-256' });
    return;
  }
  next();
}
