# Progress Tracker

| Milestone | Scope | Status | Notes |
|---|---|---|---|
| **M0** | Repo setup, architecture, data models, `AGENTS.md`, `SETUP.md` | Done | Mongoose schemas & Express/Vite skeletons verified with schema unit tests (no live DB/Meta yet). |
| **M1** | Token check, webhook verification, `cloudflared`, log 1 real comment & 1 real DM | Done | `GET /{ig-user-id}` (`200`) and Meta Dashboard webhook delivery (`Test` event via `cloudflared`) verified live. |
| **M2** | Keyword rules, public reply, 1-time private reply, polling fallback | Done (Code) | Rule matcher, Apex JEE seed rules, idempotent public+private reply processor, `DeliveryLog`, and `CommentPoller` fallback implemented & unit-tested (12/12, mocked Meta API). Pending live test on real comment. |
| **M3** | LLM (`GeminiProvider` / `GroqProvider`), JEE KB, lead capture, handoff | Pending | |
| **M4** | Dashboard auth, Chats, Leads, Pause/Resume, Manual reply | Pending | |
| **M5** | Cloudinary media, Publishing (Image/Carousel/Reel/Story) & Scheduler | Pending | |
| **M6** | Tests, Delivery Logs UI, error handling, deployment, README, diagram, demo | Pending | |
