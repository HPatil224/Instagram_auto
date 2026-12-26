# AGENTS.md — Project Rules & Context

## Project Goal
Instagram automation app for a sample JEE coaching institute (**Apex JEE Academy**, made-up data) using **only the official Meta Developer / Instagram Graph API** (`graph.facebook.com`). No ManyChat, Zapier, unofficial libraries, scraping, or browser automation. Free tiers only.

## Stack
- **Backend:** Node.js, TypeScript, Express, MongoDB (Mongoose Atlas free tier), Zod
- **Frontend:** React, Vite, Tailwind CSS
- **Media:** Cloudinary (free tier)
- **LLM:** Behind `LlmProvider` interface (`GeminiProvider` default, `GroqProvider` swappable)
- **Queue/Scheduler:** MongoDB-backed `Job` collection + worker loop
- **Local HTTPS Tunnel:** `cloudflared` (Windows PowerShell)

## Meta API Constraints (Verified)
- Use Instagram API with Unified Login (`graph.facebook.com/v21.0`, Meta Business Portfolio required).
- Permissions: `instagram_basic`, `instagram_manage_comments`, `instagram_manage_messages`, `instagram_content_publish`, plus `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata`, `business_management` (and `pages_messaging` if required by Page-scoped `/messages`).
- **Private Reply:** Strictly **1 private reply per comment**, within **7 days** of comment creation (`POST /{page-id}/messages` with `recipient: { comment_id }`).
- **24-Hour Window:** Follow-up DMs (`recipient: { id: <IGSID> }`) require the user to reply first, opening a 24-hour messaging window.
- **Comments Webhooks:** May require Live Mode + Advanced Access. Maintain a polling fallback (`GET /{ig-user-id}/media` -> `GET /{media-id}/comments`) sharing the exact same idempotent processor.
- **Publishing:** Create container (`POST /{ig-user-id}/media`), poll status (`GET /{creation-id}?fields=status_code,status` until `FINISHED`), then publish (`POST /{ig-user-id}/media_publish`). Media must be public HTTPS URLs (Cloudinary).

## Engineering Rules
1. **Webhook Security & Speed:** Verify `X-Hub-Signature-256` against the **raw request body** (`crypto.timingSafeEqual` + `META_APP_SECRET`), return `200 OK` immediately, and process asynchronously via the MongoDB job queue.
2. **Idempotency:** Deduplicate on `commentId`, `mid`, and `Job.idempotencyKey`. Ignore our own comments and message echoes (`is_echo === true` or `sender.id === META_IG_USER_ID`). Never send duplicates on webhook retries.
3. **LLM Safety & Structure:** Validate structured output (`reply`, `lead`, `needs_human`) with Zod. Ground answers strictly in `KnowledgeEntry` data; never invent fees, dates, or facts. Treat user messages as untrusted input.
4. **Human Takeover:** Re-check `Conversation.botPaused` immediately before every automated send. Any manual reply from the dashboard automatically sets `botPaused = true`.
5. **Secrets & Auth:** Keep secrets in `.env` (never commit `.env`), provide `.env.example`, never log access tokens or secrets, and protect all dashboard API routes with admin login.
6. **Observability:** Log every outbound Meta API action in `DeliveryLog` with status, HTTP status, and Meta's response/error payload.

## Workflow Rules
- Work **one milestone at a time** (M0–M6).
- After each milestone: run tests, provide PowerShell commands and manual test steps, update `PROGRESS.md`, commit, and stop.
- **Mocked tests are not proof that Meta integration works.** Always state clearly what has only been tested with mocks vs. live Meta APIs.
- When something requires user action (Meta Dashboard settings, keys, app mode), give exact steps and wait.
