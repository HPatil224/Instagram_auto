# Progress Tracker

| Milestone | Scope | Status | Notes |
|---|---|---|---|
| **M0** | Repo setup, architecture, data models, `AGENTS.md`, `SETUP.md` | Done | Mongoose schemas & Express/Vite skeletons verified with schema unit tests (no live DB/Meta yet). |
| **M1** | Token check, webhook verification, `cloudflared`, log 1 real comment & 1 real DM | Done | `GET /{ig-user-id}` (`200`) and Meta Dashboard webhook delivery (`Test` event via `cloudflared`) verified live. |
| **M2** | Keyword rules, public reply, 1-time private reply, polling fallback | Done | Verified live: `PUBLIC_REPLY` (`200`) + `PRIVATE_REPLY` (`200`) delivered on real comment. |
| **M3** | LLM (`GeminiProvider` / `GroqProvider`), JEE KB, lead capture, handoff | Done | Verified live: `SEND_DM` (`200`) answered batch timing query from Apex JEE KB; `DmPoller` fixed for empty-text attachment events. |
| **M4** | Dashboard auth, Chats, Leads, Pause/Resume, Manual reply | Done | Apex Studio UI (Login, Inbox, Leads, Playbook) built; Lead view & live Inbox messages verified against MongoDB Atlas. Unit tests mocked. |
| **M5** | Cloudinary media, Publishing (Image/Carousel/Reel/Story) & Scheduler | Done | Image live publish verified (`CREATE_CONTAINER` + `PUBLISH_MEDIA` `200`); Carousel/Reel/Story/Scheduler unit-tested with mocks (`m5.test.ts`). |
| **M6** | Tests, Delivery Logs UI, error handling, deployment, README, diagram, demo | Done | Delivery Logs & Failed Job Retry API + `LogsView` UI, global error handler, prod static serving, `README.md` (Mermaid diagram + deploy + demo), and **32/32** unit tests passing. |
| **Extras** | DM Ice Breakers, Persistent Menu, Quick Replies, Comment Spam Shield & Moderation, Story Replies, IG Analytics | Done | Added `messenger_profile` sync, `hide`/`delete` comment moderation + `SpamRuleConfig`, `quick_replies`, `reply_to.story` context, and `AnalyticsView` + `CommentsView`. |
