# Deployment & Scaling Guide — Portfolio (Mohammad Khalid)

> **Status:** Preparation done, deployment scheduled. This document is the
> runbook + the architecture/scaling story (for interviews, reviewers, and
> future-you). Read the *Why* sections to explain every choice.
>
> Free-tier targets: **Vercel** (frontend) · **Render** (backend) ·
> **MongoDB Atlas M0** (database) · **Upstash** (Redis)

---

## 1. Architecture at a glance

```
                         ┌──────────────────────────────┐
   Browser / visitors ──▶│  VERCEL (Hobby, free)        │
                         │  React SPA on CDN            │
                         │  + /uploads/* static files   │
                         └──────┬───────────────┬───────┘
                     / , assets │               │ /api/* , /socket.io/*
                                │ (same-origin rewrites in client/vercel.json)
                                ▼               ▼
                         ┌──────────────────────────────┐
                         │  RENDER (Free web service)   │
                         │  ONE Node process:           │
                         │   • Express REST API           │
                         │   • Socket.io (live chat)      │
                         │   • Bull worker (job apply)    │
                         │   • Node-cron scheduler        │
                         └──┬───────────────┬───────────┘
                            │               │
                ┌───────────▼──┐   ┌────────▼───────────┐
                │ MongoDB      │   │ Upstash Redis      │
                │ Atlas M0     │   │ Bull queues        │
                │ (free, 512MB)│   │                    │
                └──────────────┘   └────────────────────┘
   External: Groq/OpenAI (chat + ATS + job matching) · job-site adapters
             via Puppeteer (disabled/limited on free tier — see §4)
```

### Why this split? (the decision, in one paragraph)
Vercel is excellent — and free — at serving static frontends from a CDN, but
it is **serverless**: functions are short-lived, have no persistent
WebSocket server, no background worker, and no writable disk. This app
needs all three (Socket.io live chat, a Bull job-application worker +
Puppeteer, and file uploads). So the frontend goes to Vercel where it
shines, and the long-lived Node backend goes to Render's free web service,
which is a real always-running process. MongoDB and Redis are managed
free tiers (Atlas/Upstash) so there is no server to babysit. The browser
talks only to the Vercel origin; `vercel.json` rewrites proxy `/api/*`
and `/socket.io/*` to Render — which also means **no CORS or cross-site
cookie changes were needed** (auth uses an httpOnly refresh cookie +
CSRF double-submit, both designed same-origin).

---

## 2. What's in the system (so you can talk about it)

| Layer | Tech | Notes |
|---|---|---|
| Frontend | React 19 + Vite + Tailwind 4, lazy routes | Two home layouts (Classic/Bento) chosen by `Profile.useBentoTheme`; SPA routing needs the `/(.*) → /index.html` rewrite |
| API client | Axios with JWT access token + silent refresh (401 → refresh cookie → retry queue) + CSRF header injection. `VITE_API_URL` supported for split deploys — unused in the proxy setup | `client/src/lib/api.js` |
| Backend | Express 5, one process serves REST + Socket.io + worker + scheduler (`server/server.js`) | In production it *can* also serve `client/dist` itself — on Render we run it API-only and let Vercel serve the SPA |
| Realtime | Socket.io: visitor↔admin live chat (max 3 active, queue, per-tab visitor identity, display name + short code, typing, unread badges) | Single-instance only (see §6) |
| Jobs | Bull (Redis) apply pipeline: fetch → JD → tailored resume → field resolution → Puppeteer submit | Heavy: **kept effectively dormant on free tier** (see §4) |
| Database | MongoDB Atlas, currently **26 collections, ~3.1 MB of data** | Largest: `generatedresumes` (144 docs, ~2.8 MB), `aiusages` (892), `jobs` |
| Queue/cache | Upstash Redis (Bull queues). Falls back to an in-memory queue if `REDIS_URL` is empty | |
| Files | Avatar/resumes currently served as static files from `client/public/uploads/` (Vercel CDN). *New* admin uploads still write to backend disk — Phase 2 moves them to Vercel Blob | |
| AI | Groq (free Llama) or OpenAI key, chosen by `Profile.aiProvider` | Chat assistant, ATS scorer, job matching |

### Key request flows
1. **Homepage:** browser → Vercel CDN (static) → parallel `GET /api/profile|skills|experiences|education|certifications|projects|resumes|articles` (proxied to Render → Atlas). A `POST /api/analytics/track` fires once per visit (fire-and-forget, admin excluded).
2. **Admin login:** password → short-lived JWT (localStorage) + 30-day httpOnly refresh cookie + CSRF cookie/header pair on mutations. Login is rate-limited and locks after repeated failures.
3. **Live chat:** visitor enters a name (per-tab identity) → joins queue or active set (max 3) → Socket.io messages routed by `sessionId`; admin replies are delivered to the socket bound to that session's `visitorId`.
4. **ATS checker:** PDF uploaded in-memory (10 MB cap) → AI scores vs job description. (Works on free tier as long as an AI key is set.)
5. **Job automation:** fetch (adapters) → AI match scoring → Bull queue → worker steps (`fetch_jd`, `generate_resume`, `prepare_application`, `submit` via Puppeteer). **This is the part free tiers can't support well** — RAM + Chromium + long tasks.

---

## 3. Free-tier deployment runbook (tomorrow's checklist)

Prep already in the repo:
- [x] `client/vercel.json` — API/socket proxy rewrites + SPA fallback (**contains `YOUR-BACKEND.onrender.com` placeholder — replace in Step 3.1**)
- [x] `client/public/uploads/` — current avatar + both resumes (served by Vercel; DB paths already point at `/uploads/...`)
- [x] DB is only ~3.1 MB → fits Atlas M0 (512 MB) with huge headroom

### Step 1 — MongoDB Atlas (database)
- [ ] Create M0 (free) cluster, region Mumbai (`ap-south-1`) or Singapore
- [ ] *Database Access:* create DB user (strong password, save it)
- [ ] *Network Access:* allow `0.0.0.0/0` (Render IPs are dynamic)
- [ ] Copy the `mongodb+srv://<user>:<pass>@.../portfolio` URI → this is `MONGODB_URI`
- [ ] Migrate local data (install MongoDB Database Tools first):
  ```powershell
  mongodump --uri="mongodb://localhost:27017/portfolio" --out=dump
  mongorestore --uri="<ATLAS_URI>" --db portfolio --drop dump\portfolio
  ```

### Step 2 — Upstash Redis
- [ ] Create a free database → copy the `rediss://...` URL → `REDIS_URL`

### Step 3 — Render backend
- [ ] New Web Service from the GitHub repo: Root Directory `server`, Runtime Node, Build `npm install`, Start `npm start`, **Free** instance, Singapore
- [ ] Environment variables:
  | Key | Value |
  |---|---|
  | `NODE_ENV` | `production` |
  | `MONGODB_URI` | Atlas URI from Step 1 |
  | `JWT_SECRET` | generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
  | `ANALYTICS_SALT` | generate another the same way |
  | `REDIS_URL` | Upstash URL from Step 2 |
  | `CLIENT_URL` | *(set in Step 4.3 after Vercel deploy)* |
  | `GROQ_API_KEY` | free Groq key (chat/ATS) — or `OPENAI_API_KEY` |
  | `JOB_FETCH_SCHEDULE` | `0 0 1 1 *` — effectively disables the daily job-fetch cron on free RAM (Puppeteer+512 MB don't mix) |
  | `TRUST_PROXY` | `1` (Render is 1 hop) |
  | *(later, optional)* | `EMAIL_*`, `JOB_CREDENTIALS_KEY`, `SOCIAL_CREDENTIALS_KEY`, `LINKEDIN_*`/`X_*` — only if using those features |
- [ ] Create service → logs should show `MongoDB connected` + `Server running on port …`
- [ ] Smoke test: `https://<backend>.onrender.com/api/health` → `{"ok":true}`; `/api/profile` returns your profile
  *(Free services spin down after idle — first hit can take 30–60 s. That's the known free-tier trade-off.)*

### Step 3.1 — Point Vercel at the backend
- [ ] Edit `client/vercel.json`: replace `YOUR-BACKEND.onrender.com` with the exact Render hostname → commit + push

### Step 4 — Vercel frontend
- [ ] Vercel → Add New Project → import the same GitHub repo
- [ ] **Root Directory: `client`** · Framework: Vite (auto-detected) · **No env vars** (proxy approach — do *not* set `VITE_API_URL`)
- [ ] Deploy → copy the `xxx.vercel.app` domain
- [ ] Render → set `CLIENT_URL=https://xxx.vercel.app` → Manual Deploy → Deploy latest commit
- [ ] Full test (see §8)

---

## 4. Known free-tier limitations (accepted, documented)

| Limitation | Impact | Mitigation now → later |
|---|---|---|
| Render free spins down (~15 min idle) | First visitor after idle waits 30–60 s | Optional: ping `/api/health` every ~10 min from a free uptime service — or upgrade (Phase 1) |
| Render free 512 MB RAM, single instance | Puppeteer job automation can OOM; no horizontal scaling | Scheduler cron parked (`JOB_FETCH_SCHEDULE`); core site unaffected |
| Ephemeral backend disk | New admin uploads (avatar/resume files) can vanish on redeploy | Existing files are static via Vercel; Phase 2 → Vercel Blob |
| Socket.io via Vercel rewrite proxy | WebSocket upgrade may fall back to long-polling transport | Chat still works; direct `api.` subdomain (Phase 2) removes the proxy |
| Vercel Hobby bandwidth (~100 GB/mo — verify in dashboard) | Very high traffic exhausts it | Assets are small + CDN-cached; upgrade/custom domain later |
| Atlas M0 shared CPU, 512 MB | Fine at current 3.1 MB; slow under heavy write joins | Prune `generatedresumes`/`aiusages`; Phase 2 → M10 |

---

## 5. Scaling analysis — where it breaks first, and the fix order

Ranked by "what hurts first as visitors grow":

1. **Backend availability (cold starts)** — free Render spin-down is the #1 user-visible issue. → **Phase 1: Render Starter (~$7/mo, always-on).**
2. **Analytics write contention** — `/api/analytics/track` does findOne → increment → save per visit. Concurrent hits on today's document can overwrite each other (lost counts) and serialize. → Atomic upsert: `findOneAndUpdate({date},{$inc:{pageViews:1},$addToSet:{uniqueIPs:hash}}, {upsert:true})`.
3. **Uncached public reads** — every homepage hit runs ~8 Mongo queries (profile is a 2 KB doc; this is fine until it isn't). → `Cache-Control: s-maxage=60, stale-while-revalidate=300` on public GETs; Vercel edge serves most hits; admin edits appear ≤60 s later.
4. **In-memory rate limiters** — `express-rate-limit` stores are per-process memory. Correct on 1 instance, meaningless across replicas. → Redis-backed store (Upstash) when multi-instance.
5. **Socket.io single instance** — no Redis adapter: a second backend instance can't see the first's sockets. → `@socket.io/redis-adapter` + sticky sessions, *or* keep 1 instance (live chat is capped at 3 concurrent by design — the human is the bottleneck, not the infra).
6. **Worker in the API process** — CPU/RAM contention with web traffic; Puppeteer is the heavy part. → Separate worker service (own machine/container with Chrome) when job automation goes live.
7. **Data growth** — `generatedresumes` (PDF buffers) and `aiusages` grow unboundedly. → Retention/TTL pruning jobs; Atlas M10 when >400 MB.
8. **Uploaded files** — see §4. → Vercel Blob (works from any host via SDK + token), DB stores the returned URL.

**What already scales well:** static frontend on CDN (Vercel), lazy-loaded routes, Mongo indexes on hot paths (`Activity.createdAt`, `{status, createdAt}` for chat queue), connection pooling (`maxPoolSize: 10`), short public docs, rate limiting on abuse-prone endpoints.

### Phased roadmap
- **Phase 0 — Free launch (this doc):** Vercel + Render Free + Atlas M0 + Upstash. Portfolio, blog, ATS, chat all functional; job automation dormant.
- **Phase 1 — First paid tier:** Render Starter (always-on) + custom domain (`app.` on Vercel, `api.` on Render — then optionally drop rewrites and use `VITE_API_URL` direct; same registrable domain keeps cookies simple) + edge cache headers + atomic analytics.
- **Phase 2 — Durability:** Atlas M10 when needed, Vercel Blob for uploads, retention pruning for `generatedresumes`/`aiusages`, Redis-backed rate limits.
- **Phase 3 — Real scale-out:** separate worker service for Puppeteer pipeline, Socket.io Redis adapter + 2 backend instances behind a load balancer, read-through Redis cache for profile endpoints, observability (Sentry + log drains + uptime checks), load-test before launches.

---

## 6. Interview / stakeholder talking points ("why did I choose this?")

- *"Why not deploy everything to Vercel?"* — Serverless functions are ephemeral and time-boxed; this app's realtime chat, background job worker and Puppeteer automation need a long-lived process. Split deploy: CDN where it shines, a real server where it must live.
- *"Why Render for the backend?"* — Cheapest always-available Node host that supports WebSockets and cron/worker processes in one service; free tier MVP, $7 to remove spin-down. Alternatives considered: Fly.io (great, but needs Docker/ops comfort), Railway (trial credits), a VPS (cheapest at scale, most toil).
- *"Why Atlas + Upstash free tiers?"* — Zero-ops managed Mongo/Redis; current data is ~3 MB so M0 is genuinely sufficient; both upgrade in-place without migration pain.
- *"How does auth work cross-domain?"* — It doesn't need to: same-origin via rewrites. JWT access token + httpOnly refresh cookie + CSRF double-submit; passwords hashed, login lockout, rate limits.
- *"What breaks first under traffic, and what's the plan?"* — Cold starts (paid instance), analytics write race (atomic upsert), uncached reads (edge cache), then instance count (Redis adapter, split worker). Phased, measured by Render/Atlas metrics — see §5.
- *"Security posture in production?"* — `NODE_ENV=production` enables CSP/HSTS via Helmet, strict CORS to `CLIENT_URL`, secrets only in host env vars (JWT ≥32 chars enforced at startup), Atlas network/password controls, rate limiting everywhere abuse-prone.

---

## 7. Environment variables (production)

Backend (Render): `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (≥32 chars, required — server refuses to boot without it), `ANALYTICS_SALT`, `REDIS_URL`, `CLIENT_URL` (Vercel domain, no trailing slash), `TRUST_PROXY=1`, `GROQ_API_KEY` and/or `OPENAI_API_KEY`, `JOB_FETCH_SCHEDULE=0 0 1 1 *` (parked cron). Optional feature flags only when used: `EMAIL_*`, `JOB_CREDENTIALS_KEY`, `SOCIAL_CREDENTIALS_KEY`, `LINKEDIN_*`, `X_*`, `CONTENT_AI_*`, `IMAGE_AI_*` — full annotated list in `server/.env.example`.

Frontend (Vercel): **none** for the proxy setup. (`VITE_API_URL` exists in code for a future direct-API setup with an `api.` subdomain.)

## 8. Post-deploy verification checklist
- [ ] `https://<backend>/api/health` → `{"ok":true}`
- [ ] Homepage loads with profile/skills/projects (wait out first cold start)
- [ ] `/admin` login works with your migrated admin account
- [ ] Live chat: incognito visitor (name + page recorded) ↔ admin reply arrives; second tab shows a *different* session/code
- [ ] ATS checker scores a small PDF
- [ ] Contact form delivers; Analytics tab increments after a visit
- [ ] Resume download link works (static `/uploads/...` via Vercel)

## 9. Rollback
Local development is unaffected (Vite proxy in `client/vite.config.js`). If a deploy misbehaves: Vercel → Deployments → previous deployment *Promote*; Render → revert env/deploy previous commit. Atlas data is untouched by frontend deploys (don't re-run `npm run seed` against production — it is destructive and resets the admin account).

---

## 10. From portfolio demo to real-user product

Deployment (above) makes it *reachable*; this section makes it *ready for
real users*, and is the order to harden things as traffic and features grow.

### 10.1 Production-readiness checklist (before sharing the link widely)
- [ ] **Custom domain** on Vercel + Render (`app.`/`api.` subdomains), HTTPS is automatic on both; redirect www → apex
- [ ] **Always-on backend** (Phase 1 paid instance) — no cold-start waits for first visitors
- [ ] **Admin account secured:** password changed from any seed default (`admin123`), strong unique password; secrets only in host env vars, never committed (server refuses weak/short `JWT_SECRET` at boot)
- [ ] **Backups:** Atlas scheduled snapshots (M10) or a weekly `mongodump` to private storage — and *test one restore* before you need it
- [ ] **Monitoring:** uptime check on `/api/health` (e.g. UptimeRobot free) with alerts; watch Render/Atlas/Vercel usage dashboards; add Sentry (free tier, frontend + backend — not yet installed) for error tracking
- [ ] **Email that actually arrives:** set `EMAIL_USER`/`EMAIL_PASS` (SMTP app password) so contact-form submissions notify you, not just sit in the dashboard
- [ ] **Privacy basics:** analytics already hashes IPs (`ANALYTICS_SALT`) and stores no raw IPs in analytics — publish a short Privacy page (what's stored: contact messages, chat transcripts, hashed analytics; retention: activity log prunes to 500, define retention for messages/leads/chats); only essential cookies are used (auth/CSRF)
- [ ] **SEO/discoverability:** add `client/public/sitemap.xml` + `robots.txt` (not yet present); OG/meta tags already exist via the SEO component
- [ ] **Data hygiene at launch:** test chats/activities already cleaned; prune `generatedresumes`/`aiusages` on a retention schedule; never run `npm run seed` in production
- [ ] **Abuse readiness:** rate limits exist on auth/contact/chat/tracking; add CAPTCHA only if spam actually appears (don't add friction preemptively)

### 10.2 Adding features going forward (follow the existing patterns)
The codebase is a **modular monolith** — new features slot into established
seams instead of bolting on new servers:

| You want to add… | Follow this existing pattern |
|---|---|
| A new content type (CRUD) | Model in `server/models/` → controller via the `createCrudController` factory (`server/controllers/shared`) → thin route wrapper in `server/routes/` → register in `server/server.js` (public GET only if intended; mutations = `auth` + `csrfProtection`) → Jest tests in `server/__tests__/` |
| A singleton/settings doc | The Profile pattern (`controllers/profile.js`): `findOne` upsert, explicit `ALLOWED_FIELDS` whitelist + sanitize/validate |
| An admin screen | Extracted tab: component in `client/src/features/admin/tabs/`, register in `tabs.js`, props pattern documented in that folder's `README.md`; data via `lib/api.js` |
| A visitor page | Lazy route in `client/src/App.jsx` (keeps the initial bundle small) |
| Realtime behaviour | Namespaced Socket.io events in `server/socket/index.js` (`visitor:*`, `chat:*`, `admin:*`) via `safeHandler`; dashboard handler + tab UI; always route by `sessionId`, never by "the connected user" |
| Background/long work | Bull queue job (`server/queue/`) executed by the worker — never in the request path; external integrations as adapters/services (`server/adapters/`, `server/services/`), like the job-site and social-publisher integrations |
| File uploads | Object storage (Vercel Blob, Phase 2), store only the URL in Mongo — never new disk-path uploads (ephemeral in production) |
| AI features | Provider selection via `Profile.aiProvider` / `getAIClient`; respect the `JOB_AI_*` / `AiUsage` budget caps |

**Per-feature checklist:** document new env vars in `server/.env.example` ·
server tests + client component tests · admin UI if content-managed ·
an `Activity` entry if the event is admin-notable · update README's feature
table (and this guide if architecture changes) · ship through the same
GitHub → Render/Vercel pipeline.

**When to split services (Phase 3 triggers):** extract the **worker** when
job-automation RAM/CPU contends with web traffic; extract/scale **realtime**
when a second backend instance is needed (Socket.io Redis adapter); extract
anything else only when metrics (p95 latency, memory, Atlas CPU) demand it.
The current boundaries (routes/controllers/services/queue/socket) are
already drawn so those extractions are moves, not rewrites.
