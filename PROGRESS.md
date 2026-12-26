# Progress Tracker

| Milestone | Scope | Status | Notes |
|---|---|---|---|
| **M0** | Repo setup, architecture, data models, `AGENTS.md`, `SETUP.md` | Done | Mongoose schemas & Express/Vite skeletons verified with schema unit tests (no live DB/Meta yet). |
| **M1** | Token check, webhook verification, `cloudflared`, log 1 real comment & 1 real DM | Done (Code) | Token check (`GET /{ig-user-id}`) verified `200` (`apex_jee_academy`). Webhook HMAC, GET/POST routes, and JobWorker implemented & unit-tested (8/8). Pending user's Page token update + live `cloudflared` webhook test for 1 real comment & DM. |
| **M2** | Keyword rules, public reply, 1-time private reply, polling fallback | Pending | |
| **M3** | LLM (`GeminiProvider` / `GroqProvider`), JEE KB, lead capture, handoff | Pending | |
| **M4** | Dashboard auth, Chats, Leads, Pause/Resume, Manual reply | Pending | |
| **M5** | Cloudinary media, Publishing (Image/Carousel/Reel/Story) & Scheduler | Pending | |
| **M6** | Tests, Delivery Logs UI, error handling, deployment, README, diagram, demo | Pending | |
