# Apex JEE Academy — Official Instagram Automation & Studio

Full-stack Instagram automation platform built exclusively on the **official Meta Instagram Graph API (`graph.facebook.com`)** using Unified Login. Designed around a sample JEE coaching institute (**Apex JEE Academy**, fictional course & pricing data) on 100% free-tier infrastructure.

---

## Features
1. **Comment-to-DM Automation:** Detects keyword comments on posts & Reels (via signed webhooks + `CommentPoller` fallback), posts **1 public reply**, and sends **1 private reply DM** within Meta's 7-day window.
2. **Multi-Turn AI DM Assistant & Lead Capture:** Swappable `LlmProvider` (`GroqProvider` / `GeminiProvider`) strictly grounded in the `KnowledgeEntry` database, returning Zod-validated `{ reply, lead, needs_human }`, enforcing Meta's 24-hour window, and saving leads (`name`, `phone`, `email`, `interest`).
3. **Human Takeover & Apex Studio Dashboard:** JWT-protected React + Tailwind workspace (**Inbox**, **Leads**, **Comments**, **Analytics**, **Studio**, **Playbook**, **Logs**) with live pause/resume per conversation and manual DM replies that automatically pause the bot.
4. **Content Publishing & Scheduler:** Upload images/videos to Cloudinary (`apex-jee-ig` folder) or paste public HTTPS URLs to publish **Images**, **Carousels**, **Reels**, and **Stories** immediately or on a schedule via Meta's container → status poll → `media_publish` workflow.
5. **Instagram-Native Growth & Moderation Extras:**
   * **DM Ice Breakers & Persistent Menu:** Sync up to 4 clickable DM starter questions and persistent thread menus via `/{ig-user-id}/messenger_profile?platform=instagram`, plus interactive **Quick Reply** chips on bot DMs.
   * **Comment Moderation & AI Spam Shield:** Auto-hide spam comments on Instagram (`POST /{comment-id}?hide=true`) and moderate manually (Hide / Unhide / Delete / Public Reply) in the **Comments** tab.
   * **Story Replies & Tagged Mentions:** Context-aware AI responses to Story replies (`reply_to.story`) and live monitoring of active Stories & tagged posts.
   * **Analytics & Conversion Funnel:** Live Instagram profile/media metrics paired with Comments → Triggers → DMs → Leads → Enrolled funnel bars.
6. **Observability & Resilience:** `DeliveryLog` records every outbound Meta API call (`PUBLIC_REPLY`, `PRIVATE_REPLY`, `SEND_DM`, `CREATE_CONTAINER`, `PUBLISH_MEDIA`, `HIDE_COMMENT`, `DELETE_COMMENT`, `SET_MESSENGER_PROFILE`) with HTTP status and Meta's response payload, plus a failed-job retry queue.

---

## Architecture Diagram

```mermaid
flowchart LR
    IG["Instagram Users & Professional Account"] -->|Webhooks POST + X-Hub-Signature-256| CF["cloudflared / HTTPS"]
    CF --> WH["Express /webhooks/instagram"]
    IG -->|Dev-Mode Polling Fallback| POLLER["CommentPoller & DmPoller"]
    WH -->|Idempotent Enqueue| Q[("MongoDB Job Queue")]
    POLLER -->|Same Idempotency Key| Q
    SCHED["PostScheduler"] -->|Scheduled Posts Due| Q

    Q --> WORKER["JobWorker"]
    WORKER --> CP["commentProcessor"]
    WORKER --> DP["dmProcessor"]
    WORKER --> PP["publishProcessor"]

    CP --> MATCH["KeywordRule Matcher"]
    DP --> KB[("KnowledgeEntry + History")]
    KB --> LLM["LlmProvider (Groq / Gemini) + Zod"]
    DP -->|Upsert| LEADS[("Leads & Conversations")]

    CP & DP & PP --> META["Meta Graph API (graph.facebook.com)"]
    PP --> CLD["Cloudinary Media CDN"]
    META --> LOGS[("DeliveryLog")]

    ADMIN["Admin Operator"] -->|JWT Auth| UI["React + Vite Studio (Inbox / Leads / Studio / Playbook / Logs)"]
    UI --> API["Express /api/*"]
    API --> LEADS
    API --> META
    API --> LOGS
```

---

## Tech Stack (Free Tiers)
* **Backend:** Node.js 22, TypeScript, Express, Mongoose, Zod
* **Frontend:** React 19, Vite, Tailwind CSS
* **Database & Queue:** MongoDB Atlas M0 Free Cluster
* **LLM:** `LlmProvider` interface (`GroqProvider` with `openai/gpt-oss-20b` or `GeminiProvider` with `gemini-2.5-flash`)
* **Media:** Cloudinary Free Tier
* **Tunneling:** `cloudflared` (local HTTPS webhook forwarding on Windows PowerShell)

---

## Local Development (Windows PowerShell)
1. Install dependencies & configure `.env`:
   ```powershell
   npm install
   Copy-Item .env.example .env
   ```
   Follow [SETUP.md](file:///c:/Users/LENOVO/Downloads/New%20folder/SETUP.md) to fill `MONGODB_URI`, `META_*`, `ADMIN_PASSWORD`, `JWT_SECRET`, `GROQ_API_KEY` / `GEMINI_API_KEY`, and `CLOUDINARY_*`.
2. Run unit & integration tests:
   ```powershell
   npm test
   ```
3. Start server + React dashboard:
   ```powershell
   npm run dev
   ```
4. *(Optional for live webhooks)* In a second PowerShell window:
   ```powershell
   cloudflared tunnel --url http://localhost:4000
   ```
   Open **`http://localhost:5173`** and sign in with `ADMIN_USERNAME` / `ADMIN_PASSWORD`.

---

## Free-Tier Deployment Guide (Render / Railway / Fly.io)
In production (`NODE_ENV=production`), the Express server serves the built `client/dist` bundle directly from the same port—no separate static host required.

1. Push the repository to GitHub (`.env` is gitignored).
2. Create a **Web Service** on **Render** (Free tier) or **Railway**:
   * **Build Command:** `npm install && npm run build`
   * **Start Command:** `npm start`
3. Configure all environment variables from `.env.example` (set `NODE_ENV=production`).
4. Update the Meta App Dashboard **Webhook Callback URL** to `https://<your-deployed-domain>/webhooks/instagram` using the same `META_VERIFY_TOKEN`.
5. *(For public users outside your Tester roles)* Complete Meta **Business Verification**, add a Privacy Policy URL, submit **App Review** for Advanced Access (`instagram_basic`, `instagram_manage_comments`, `instagram_manage_messages`, `instagram_content_publish`), and switch the Meta App to **Live**.

---

## Verification & Acceptance Status

| Acceptance Check | Automated Unit/Mock Test | Live Meta Verification |
|---|---|---|
| One keyword comment → 1 public reply + 1 DM | Passed (`m2.test.ts`, mocked Meta/DB) | Verified live (`PUBLIC_REPLY` 200 + `PRIVATE_REPLY` 200) |
| Replayed webhook sends nothing new | Passed (`m2.test.ts`, `webhooks.test.ts`) | Verified via `comment:<id>` / `dm:<mid>` idempotency |
| Follow-up questions keep context | Passed (`m3.test.ts`, mocked LLM/DB) | Verified live (`SEND_DM` 200 from Apex JEE KB) |
| Shared contact details appear as Lead | Passed (`m3.test.ts`) | Verified live (`Rohan Kulkarni` saved in MongoDB) |
| Paused chat skips bot; manual reply pauses & sends | Passed (`m3.test.ts`, `m4.test.ts`) | Run via Studio Inbox tab (manual DM + Pause toggle) |
| Image, Carousel, Reel, Story publish | Passed (`m5.test.ts`, mocked Meta) | Image live publish verified (`CREATE_CONTAINER` + `PUBLISH_MEDIA` 200); Carousel/Reel/Story ready to test in Studio tab |

---

## Live Demo Script (5 Minutes)
1. **Login & Playbook:** Open `http://localhost:5173`, sign in, open **Playbook** to show the seeded **Apex JEE Academy** keyword triggers and grounded KB facts.
2. **Comment-to-DM:** From a tester Instagram account, comment `DETAILS` on an `@apex_jee_academy` post → show the public reply + private DM arrive on Instagram and appear in **Logs** (`PUBLIC_REPLY` & `PRIVATE_REPLY` `200 OK`).
3. **AI Multi-Turn + Lead Capture:** Reply in DM asking *"What are the timings and fees for the Target batch?"*, then follow up with *"My name is Rohan Kulkarni, phone 9876501234, email rohan@example.com, interested in Target morning batch"* → open **Leads** tab to show the extracted student card and **Inbox** tab for full history.
4. **Human Takeover:** Click **Pause Bot · Take Over** (or send a manual counselor DM from **Inbox**) → send another DM from Instagram and show the bot stays silent while the counselor reply delivers.
5. **Publishing & Scheduling:** Open **Studio**, upload an image (or Reel/Carousel/Story) to Cloudinary, inspect the **Live Instagram Preview**, publish immediately (or schedule +1 min), and show `PUBLISH_MEDIA` `200 OK` in **Logs**.
