# Progress Tracker

| Milestone | Scope | Status | Notes |
|---|---|---|---|
| **M0** | Repo setup, architecture, data models, `AGENTS.md`, `SETUP.md` | Done | Mongoose schemas & Express/Vite skeletons verified with schema unit tests (no live DB/Meta yet). |
| **M1** | Token check, webhook verification, `cloudflared`, log 1 real comment & 1 real DM | Done | `GET /{ig-user-id}` (`200`) and Meta Dashboard webhook delivery (`Test` event via `cloudflared`) verified live. |
| **M2** | Keyword rules, public reply, 1-time private reply, polling fallback | Done | Verified live: comment `"Details"` triggered 1 public reply + 1 private DM via `CommentPoller`. Unit tests 12/12 passed. |
| **M3** | LLM (`GeminiProvider` / `GroqProvider`), JEE KB, lead capture, handoff | Done (Code) | `LlmProvider` (`GeminiProvider` + `GroqProvider`), Apex JEE KB seeder, Zod structured output, 24h window guard, Lead upsert, and `botPaused` re-check implemented & unit-tested (17/17, mocked LLM/Meta). Pending live DM conversation test. |
| **M4** | Dashboard auth, Chats, Leads, Pause/Resume, Manual reply | Pending | |
| **M5** | Cloudinary media, Publishing (Image/Carousel/Reel/Story) & Scheduler | Pending | |
| **M6** | Tests, Delivery Logs UI, error handling, deployment, README, diagram, demo | Pending | |
