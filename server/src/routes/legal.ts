import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { loadEnv } from '../config/env.js';
import { CommentEvent, Conversation, Lead, Message } from '../models/index.js';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLegalPage(title: string, badge: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — Apex JEE Academy</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #09090b;
      color: #fafafa;
      line-height: 1.65;
    }
    .wrap { max-width: 780px; margin: 0 auto; padding: 48px 20px 72px; }
    .badge {
      display: inline-block;
      font-size: 11px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #f59e0b;
      border: 1px solid rgba(240, 100, 62, 0.35);
      border-radius: 999px;
      padding: 4px 12px;
      margin-bottom: 16px;
    }
    h1 { font-size: 2.1rem; margin: 0 0 8px; line-height: 1.15; }
    .sub { color: #a1a1aa; font-size: 0.92rem; margin: 0 0 32px; }
    .card {
      background: linear-gradient(180deg, #18181d 0%, #0f0f13 100%);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 18px;
      padding: 28px;
    }
    h2 { font-size: 1.1rem; color: #fafafa; margin: 24px 0 8px; }
    h2:first-child { margin-top: 0; }
    p, li { color: #d4d4d8; font-size: 0.95rem; }
    ul { padding-left: 20px; }
    code {
      background: #09090b;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      padding: 2px 6px;
      font-size: 0.85em;
      color: #f59e0b;
    }
    a { color: #f0643e; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .footer { margin-top: 28px; font-size: 0.82rem; color: #71717a; display: flex; gap: 18px; flex-wrap: wrap; }
  </style>
</head>
<body>
  <main class="wrap">
    <span class="badge">${escapeHtml(badge)}</span>
    <h1>${escapeHtml(title)}</h1>
    <p class="sub">Apex JEE Academy (@apex_jee_academy) &bull; Last updated December 2026</p>
    <div class="card">${bodyHtml}</div>
    <nav class="footer">
      <a href="/privacy">Privacy Policy</a>
      <a href="/terms">Terms of Service</a>
      <a href="/data-deletion">Data Deletion</a>
    </nav>
  </main>
</body>
</html>`;
}

export function parseMetaSignedRequest(
  signedRequest: string,
  appSecret: string
): { userId: string } | null {
  if (!signedRequest || !appSecret) return null;
  const parts = signedRequest.split('.');
  if (parts.length !== 2) return null;

  const [encodedSig, payload] = parts;
  if (!encodedSig || !payload) return null;

  try {
    const sig = Buffer.from(encodedSig, 'base64url');
    const expectedSig = crypto.createHmac('sha256', appSecret).update(payload).digest();
    if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(sig, expectedSig)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      algorithm?: string;
      user_id?: unknown;
    };
    if (decoded.algorithm && decoded.algorithm.toUpperCase() !== 'HMAC-SHA256') {
      return null;
    }
    if (typeof decoded.user_id !== 'string' || !decoded.user_id.trim()) {
      return null;
    }
    return { userId: decoded.user_id.trim() };
  } catch {
    return null;
  }
}

function getBaseUrl(req: Request): string {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof forwardedProto === 'string' && forwardedProto.length > 0
      ? forwardedProto.split(',')[0].trim()
      : req.protocol || 'https';
  const host = req.get('host') || 'localhost:4000';
  return `${proto}://${host}`;
}

export async function purgeUserDataByIgId(userId: string): Promise<void> {
  const conversations = await Conversation.find({ igScopedUserId: userId }).select('_id').lean();
  const convIds = conversations.map((c) => c._id);

  await Promise.all([
    ...(convIds.length > 0
      ? [
          Message.deleteMany({ conversationId: { $in: convIds } }),
          Lead.deleteMany({ conversationId: { $in: convIds } }),
          Conversation.deleteMany({ _id: { $in: convIds } }),
        ]
      : []),
    CommentEvent.deleteMany({ fromId: userId }),
  ]);
}

export function createLegalRouter() {
  const router = Router();

  router.get('/privacy', (_req, res) => {
    const html = renderLegalPage(
      'Privacy Policy',
      'Meta App Compliance',
      `<h2>1. Overview</h2>
      <p>Apex JEE Academy operates an official Instagram Business automation service connected through the Meta Instagram Graph API to answer student inquiries about JEE coaching batches, schedules, and scholarships.</p>

      <h2>2. Information We Process</h2>
      <ul>
        <li><strong>Instagram Identifiers &amp; Profile Metadata:</strong> Instagram-scoped user IDs (IGSID) and public usernames when a user comments on our posts or sends us a direct message or story reply.</li>
        <li><strong>Message &amp; Comment Content:</strong> Text of comments and direct messages sent to <code>@apex_jee_academy</code> so we can respond accurately.</li>
        <li><strong>Voluntary Inquiry Details:</strong> Name, phone number, email address, and course interest only when voluntarily shared by a student for counselor follow-up.</li>
      </ul>

      <h2>3. How Information Is Used</h2>
      <ul>
        <li>Sending comment replies, private replies, and AI-assisted or human-agent DM responses within Meta's messaging windows.</li>
        <li>Storing conversation history, lead status, and delivery audit logs in MongoDB Atlas.</li>
        <li>Generating grounded coaching responses via configured LLM providers (Gemini / Groq) without selling or sharing data with advertisers.</li>
      </ul>

      <h2>4. Data Retention &amp; Deletion</h2>
      <p>We retain conversation and inquiry records only as long as needed to support student counseling and audit logs. You may request deletion at any time using our <a href="/data-deletion">Data Deletion Instructions</a>.</p>`
    );
    res.status(200).type('html').send(html);
  });

  router.get('/terms', (_req, res) => {
    const html = renderLegalPage(
      'Terms of Service',
      'Service Terms',
      `<h2>1. Acceptance of Terms</h2>
      <p>By interacting with <code>@apex_jee_academy</code> on Instagram or using the Apex JEE Academy automation service, you agree to these Terms of Service and Meta's Platform Terms.</p>

      <h2>2. Permitted Use</h2>
      <p>This service provides automated responses to Instagram comments and direct messages regarding Apex JEE Academy coaching programs, schedules, and admissions.</p>

      <h2>3. Accuracy &amp; Human Support</h2>
      <p>Automated replies are generated from institute knowledge entries. For official enrollment, fee confirmation, or academic counseling, users may request transfer to a human counselor in chat at any time.</p>

      <h2>4. Changes &amp; Termination</h2>
      <p>We may update these terms or pause automated messaging features as required for compliance with Instagram Platform policies.</p>`
    );
    res.status(200).type('html').send(html);
    return;
  });

  router.get('/data-deletion', (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const statusBanner = code
      ? `<p><strong>Deletion Request Status:</strong> Completed for confirmation code <code>${escapeHtml(code)}</code>. Associated Instagram conversation history, lead records, and comment records have been erased.</p>`
      : '';

    const html = renderLegalPage(
      'User Data Deletion',
      'Data Privacy',
      `${statusBanner}
      <h2>How to Delete Your Data</h2>
      <p>If you interacted with <code>@apex_jee_academy</code> on Instagram and wish to remove your conversation history, lead record, and comment logs:</p>
      <ol>
        <li>Open your <strong>Instagram App</strong> and go to <strong>Settings and activity &rarr; Website permissions / Apps and websites</strong>.</li>
        <li>Select the <strong>Apex</strong> app and tap <strong>Remove</strong>.</li>
        <li>Or message <code>@apex_jee_academy</code> with <em>"Delete my data"</em> so an administrator can immediately erase your chat and lead records.</li>
      </ol>
      <p>When triggered via Meta's automated callback, all matching conversation, message, lead, and comment records are deleted immediately and a confirmation code is returned.</p>`
    );
    res.status(200).type('html').send(html);
  });

  router.post('/data-deletion/callback', async (req, res) => {
    const env = loadEnv();
    const signedRequest =
      typeof (req.body as { signed_request?: unknown })?.signed_request === 'string'
        ? (req.body as { signed_request: string }).signed_request
        : '';

    if (!env.META_APP_SECRET) {
      res.status(500).json({ error: 'META_APP_SECRET is not configured.' });
      return;
    }

    const parsed = parseMetaSignedRequest(signedRequest, env.META_APP_SECRET);
    if (!parsed) {
      res.status(400).json({ error: 'Invalid signed_request.' });
      return;
    }

    await purgeUserDataByIgId(parsed.userId);
    const confirmationCode = crypto.randomBytes(8).toString('hex');
    const statusUrl = `${getBaseUrl(req)}/data-deletion?code=${confirmationCode}`;

    res.status(200).json({
      url: statusUrl,
      confirmation_code: confirmationCode,
    });
  });

  return router;
}
