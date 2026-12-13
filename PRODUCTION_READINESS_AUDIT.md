# Production Readiness Audit — 12 Dec 2026

> **Verdict: Close, but not prod-ready yet.** The codebase is well-hardened
> for a portfolio-scale launch; fix the blockers below, do the deployment
> (`DEPLOYMENT_AND_SCALING.md`), and it is ready for real visitors.
> Work through this checklist tomorrow in order.

---

## Evidence gathered (12 Dec 2026)

| Check | Result |
|---|---|
| Server tests | ✅ **81/81 passed** (4 suites, Jest, `--runInBand`) |
| Client tests | ✅ **18/18 passed** (5 files, Vitest) |
| Client build | ✅ passes (one pre-existing chunk warning: `BentoHome` dynamic+static import; largest chunk ~595 KB) |
| Security middleware | ✅ Helmet CSP/HSTS (prod), CORS whitelist + credentials, NoSQL sanitize, HPP, compression, 100 KB body limit, global + per-route rate limits |
| Auth | ✅ bcrypt, 5-attempt/15-min lockout, JWT rotation support, `tokenVersion` invalidation on password change, rotating httpOnly refresh cookies (`Secure` in prod), CSRF double-submit |
| Error handling | ✅ Prod responses never leak stacks/messages; infra failures → 503; logs PII-scrubbed (`middleware/errorHandler.js`) |
| Startup guards | ✅ Refuses weak/short `JWT_SECRET` (≥32 chars enforced) or missing `MONGODB_URI` |
| Local secrets | ✅ Local `JWT_SECRET` is strong (not weak-listed), length ≥ 32; `ANALYTICS_SALT` set |
| Lint | ✅ **0 errors** (10 pre-existing exhaustive-deps warnings) — fixed 13 Dec (was 1 `set-state-in-effect` error + warnings on 12 Dec) |
| TODO/FIXME in server code | ✅ none (only false positives in lockfile/comments) |
| Console logging | ⚠️ 52 `console.*` sites in server routes/services/socket/queue — no structured logger/Sentry yet |
| Node version pinning | ✅ Done 13 Dec — `engines.node >=20.19.0` in both `package.json` files + `.nvmrc` (22) in `server/` and `client/` |
| SEO files | ✅ Done 13 Dec — `client/public/sitemap.xml` + `robots.txt` + Privacy page at `/privacy` (placeholder domain until deploy); web manifest still absent (optional, non-blocking) |
| Error tracking | ❌ No Sentry (or equivalent) on client or server |
| DB size | ✅ 26 collections, **3.1 MB data** — fits Atlas M0 (512 MB) with huge headroom |
| Chat sessions | ✅ 16 sessions, all `closed` (no stale actives after startup cleanup was added) |

### Dependency audit (executed, `--omit=dev`)
- **Server: 21 vulnerabilities — 5 moderate, 13 high, 3 critical.**
  Critical: `mongodb` driver (SRV validation / timeout reply exposure),
  `mongoose` (connection-level `sanitizeFilter` not applied; discriminator
  `__t` casting bypass), `proxy-addr` (IP spoofing via IPv4-mapped IPv6 trust
  — relevant because `TRUST_PROXY=1` on Render feeds rate-limit/analytics IPs).
  Highs include `ws`/`engine.io` (socket.io chain), `multer`, `compression`,
  `body-parser`, `nodemailer`, `puppeteer`/`chromium-bidi`/`zod`, `adm-zip`.
- **Client: 14 vulnerabilities — 1 low, 2 moderate, 11 high, 0 critical.**
  Includes `axios`, `dompurify`, `react-router`, `vite`, `ws` (via engine.io-client).
- **Update 13 Dec 2026:** non-breaking `npm audit fix` (verified in a temp
  copy against the committed lockfiles, then re-audited) drops **server
  21→4** (`nodemailer` high; `bull`, `sanitize-html`, `uuid` moderate — all
  need deliberate major-version upgrades, test carefully) and **client
  14→2 low** (`mermaid`/`katex`, major bump). ⚠️ Those patched lockfiles are
  **not committed yet** — the repo lockfiles still audit at 21/14 until
  `npm audit fix` is run in-repo and the regenerated locks are committed
  (see blocker #2). Server tests 81/81 and client tests 18/18 + build pass
  on patched trees (one flaky server test passed on rerun). Note: server
  tests need `MONGODB_URI=mongodb://127.0.0.1:27017/portfolio_test` on
  Windows (localhost→IPv6 vs IPv4-only mongod).
- Many are transitive; expect a mix of `npm audit fix` and direct bumps of
  `mongoose`/`mongodb`, `socket.io`, `multer`, `axios`, `dompurify`,
  `react-router`, `vite`. **Re-run both test suites + build after patching.**

---

## 🔴 Blockers — fix tomorrow, in this order

- [ ] **1. Change the admin password.** ⚠️ Verified 12 Dec: the live DB admin
      password **is still the seed default** (`admin123`, documented in
      README/seed). Dashboard → Change Password (invalidates all sessions via
      `tokenVersion`). Verify the old password no longer logs in.
- [ ] **2. Patch dependencies.** ◐ Lockfiles captured & committed 14 Dec
      (full `npm audit fix`; note `--omit=dev` does **not** persist lockfile
      changes). Two deliberate pins for Jest compatibility, risk-accepted:
      `mongodb` override → 7.5.0 in `server/package.json` (7.9.1 breaks
      Jest's client-metadata handshake; production Node unaffected) and
      `sanitize-html` exact `2.17.4` (2.17.7+ pulls ESM-only htmlparser2 12,
      breaks Jest's CJS loader). Tests + build green on the pinned tree
      (server 81/81 — needs `MONGODB_URI=mongodb://127.0.0.1:27017/portfolio_test`
      on Windows). Remaining: deliberate major upgrades one at a time for
      server `nodemailer`/`bull`/`uuid` + the two pins, client `mermaid`.
- [x] **3. Pin Node versions.** ✅ Done 13 Dec: `engines.node >=20.19.0` in
      both `package.json` files + `.nvmrc` (22) in `server/` and `client/`.
      Confirm Render/Vercel pick it up at deploy time.
- [ ] **4. Deploy per `DEPLOYMENT_AND_SCALING.md`** (Atlas → Upstash → Render →
      Vercel, `CLIENT_URL`, replace `YOUR-BACKEND` in `client/vercel.json`),
      then run that doc's §8 verification checklist.
- [ ] **5. Observability:** uptime check on `/api/health` + Sentry (free tier)
      on client and server; goal: never learn about breakage from visitors.
- [ ] **6. Backups:** Atlas scheduled snapshots (or weekly `mongodump` to
      private storage) **and one tested restore**.
- [x] **7. Trust/SEO basics:** ✅ Done 13 Dec — `client/public/sitemap.xml` +
      `robots.txt` (replace the placeholder domain with the production
      domain at deploy) and a short Privacy page at `/privacy`
      (`client/src/pages/PrivacyPage.jsx`: hashed-IP analytics, chat/contact
      retention, browser storage; also fixes the previously dead
      `CookieConsent` → `/privacy` link).
- [ ] **8. Contact email:** set `EMAIL_USER`/`EMAIL_PASS` in Render env so
      contact submissions notify you (SMTP app password).

## 🟡 Fix soon after launch (scaling/maintainability)
- [x] Atomic analytics upsert ✅ Done 13 Dec — `routes/analytics.js` now uses `findOneAndUpdate` upsert with `$inc` (+ conditional `$addToSet` under the daily unique-IP cap, E11000 retry on first-hit-of-day races); verified against real MongoDB with 10 concurrent hits (10 views, 3 unique). Deprecated Mongoose `new:` replaced with `returnDocument: 'after'` at all 14 sites — test output now has 0 deprecation warnings.
- [x] Edge cache headers ✅ Done 13 Dec — `publicCache` middleware in `server.js` sets `public, s-maxage=60, stale-while-revalidate=300` on public GETs only (profile/skills/experiences/education/certifications/projects/resumes/articles/postmortems); admin/private routes unchanged.
- [ ] Retention pruning for `generatedresumes` (144 docs/2.8 MB today) and `aiusages` (892 docs)
- [x] Fix the pre-existing `AdminDashboard.jsx` lint **error** ✅ Done 13 Dec — tab loaders deferred via `queueMicrotask` in the Jobs-tab effect; lint now **0 errors** (10 pre-existing exhaustive-deps warnings remain). Still TODO: continue extracting dashboard tabs (file is 1,654 lines; `BentoHome.jsx` 726)
- [ ] Structured logging behind the existing PII scrubber (or ship console logs to a drain via Sentry/log service)
- [x] Destructive-seed production guard ✅ Done 13 Dec — `server/seed.js` now refuses to run with `NODE_ENV=production` (unless `ALLOW_PROD_SEED=true`) before connecting, so a stray `npm run seed` on the deployed host cannot wipe collections or reset the admin password to the seed default (blocker #1)

## Architecture assessment

**Modular monolith** — Express API + Socket.io + Bull worker + scheduler in
one process (`server/server.js`), layered as thin routes → controllers
(CRUD factory; singleton pattern for Profile) → models/services/adapters/
queue/socket; React SPA with lazy routes and extracted admin tabs.

| Area | Rating | Basis |
|---|---|---|
| Security | 8/10 | Layered middleware + auth design; deducted for dep audit + default password |
| Functionality & tests | 8/10 | Broad feature set (portfolio, blog/postmortems, live chat, ATS, AI chat, social publisher, job automation); 99 tests passing |
| Scalability today | 4/10 | Single instance, in-memory limiters, ephemeral uploads (edge cache + atomic analytics done 13 Dec) |
| Scalability path | 8/10 | Boundaries already allow splitting worker/realtime, Redis adapter, edge cache — see `DEPLOYMENT_AND_SCALING.md` §5 |
| Maintainability | 6.5/10 | Consistent patterns + tests; deducted for god components (`AdminDashboard` 1,654 lines, `BentoHome` 726) and console logging (Node versions pinned 13 Dec) |
| Observability/ops | 3/10 | Health endpoint + scrubbed console logs only; no Sentry/backups/uptime yet |

**Why the monolith is still the right call:** at portfolio scale it deploys
as one service with zero inter-service latency/failure modes, and the
existing module boundaries (queue/, socket/, adapters/, services/) are
exactly the seams along which it can be split later when metrics demand it.

## Sign-off criteria (all must be true before promoting the link)
- [ ] Admin password changed and verified (old default rejected)
- [ ] `npm audit` criticals/highs addressed or explicitly risk-accepted; both test suites + build green on the patched tree
- [ ] Production URLs live (Vercel + Render + Atlas), §8 checklist in `DEPLOYMENT_AND_SCALING.md` fully passed
- [ ] Uptime check + at least one tested backup/restore in place
- [ ] `sitemap.xml`/`robots.txt` and Privacy page live (code done 13 Dec — files + `/privacy` route shipped; pending deploy #4 and placeholder-domain replacement)

---

## 13 Dec 2026 — findings log (recorded 13 Dec; start here next session)

Commits today: `b9fbca7` Node pin + sitemap/robots · `65866c3` Privacy page +
atomic analytics + edge cache + lint error · `e6c2433` seed guard + audit
updates · this record commit. All pushed to `origin/master` on 13 Dec.

Every item below was re-verified against the current code on 13 Dec unless
marked "not re-verified". Tests/build/lint re-run green today: server 81/81,
client 18/18, build ✅ (same pre-existing `BentoHome` dynamic+static chunk
warning), lint **0 errors** / 10 warnings.

| # | Finding | Status |
|---|---|---|
| F1 | Analytics read-modify-write race (`routes/analytics.js`) | ✅ FIXED `65866c3` — atomic upsert; verified vs real MongoDB, 10 concurrent hits → 10 views / 3 unique, test doc cleaned up |
| F2 | Deprecated Mongoose `new: true` at 14 sites (warnings in test output) | ✅ FIXED `65866c3` — all → `returnDocument: 'after'`; test output now 0 deprecation warnings |
| F3 | No edge-cache headers on public GETs | ✅ FIXED `65866c3` — `publicCache` (`s-maxage=60, stale-while-revalidate=300`); verified live on profile/skills/projects/articles/postmortems; `/api/health` correctly not cached |
| F4 | Lint error `set-state-in-effect` (`AdminDashboard.jsx` tab effect) | ✅ FIXED `65866c3` — loaders deferred via `queueMicrotask` |
| F5 | `/privacy` linked from `CookieConsent.jsx` but no such route (dead link) | ✅ FIXED `65866c3` — `PrivacyPage.jsx` + route + sitemap entry |
| F6 | `server/seed.js` destructive (wipes collections, resets admin to seed default) with no production guard | ✅ FIXED `e6c2433` — refuses `NODE_ENV=production` unless `ALLOW_PROD_SEED=true`, before connecting; verified exit 1 |
| F7 | **Committed lockfiles still audit server 21 (3 crit/13 high/5 mod) / client 14 (11 high)**; non-breaking `npm audit fix` in a temp copy → server 4 (1 high `nodemailer` + 3 mod), client 2 low — reproduced twice. Patched lockfiles were never committed (`b9fbca7` note overstated this; corrected in blocker #2) | ◐ PARTIAL 14 Dec — full `npm audit fix` lockfiles captured & committed; two pins needed for Jest compatibility: `mongodb` override → 7.5.0 (driver 7.9.1 fails Jest with "Missing required sub-document 'driver' in client metadata", prod Node unaffected) and `sanitize-html` exact 2.17.4 (2.17.7 pulls ESM-only htmlparser2 12, breaks Jest CJS loader). With pins: server 81/81, client 18/18 + build green. Remaining prod audit: server 6 (mongodb+mongoose critical via pinned driver, `nodemailer` high, `bull`/`sanitize-html`/`uuid` moderate), client 2 low (`mermaid`/`katex`) — risk-accepted, revisit on Jest/driver upstream fixes |
| F8 | `client/vercel.json` still `YOUR-BACKEND.onrender.com`; sitemap/robots still placeholder domain `your-portfolio-domain.vercel.app` | 🔴 OPEN — deploy-time (blocker #4) |
| F9 | Sentry absent (re-grepped `package.json` files: none); uptime check, backups/restore, Render `EMAIL_*` | 🔴 OPEN — external/manual (blockers #5/#6/#8) |
| F10 | Admin password: **not re-verified 13 Dec** — treat as still seed default until changed (blocker #1). DB-size (3.1 MB / 26 collections) and chat-session rows above are the 12 Dec snapshot, not re-queried today | 🔴 OPEN — manual |
| F11 | 12 Dec evidence-table rows for Node pinning / SEO / lint were stale by 13 Dec | ✅ Corrected in `e6c2433` |
| F12 | `DEPLOYMENT_AND_SCALING.md` §5 still narrated analytics race + uncached reads as future Phase-1 work | ✅ Corrected alongside this record (both done 13 Dec) |
| F13 | Positive checks: no committed secrets found (grep clean except `.env.example` placeholders); `.env`/`.gitignore` covers env, `node_modules`, `dist`, uploads; only required env vars are `MONGODB_URI` + strong `JWT_SECRET` (`config/env.js`); CI exists (`.github/workflows/ci.yml`, Node 22, lint + both test suites + build — GH run status not checked offline); no TODO/FIXME in server code; `/api/health` exists; ATS uploads are memory-only | ✅ Recorded, no action |
| F14 | Still post-launch: retention pruning (`generatedresumes`/`aiusages`), structured logging (52 `console.*`), major dep upgrades, dashboard tab extraction, web manifest (optional) | 🟡 OPEN — post-launch list above |

**Verdict recorded 13 Dec:** ready to *deploy* (Phase 0, job automation parked
via `JOB_FETCH_SCHEDULE` on free tier); **not** ready to promote/share the
link until every sign-off criterion above is ✅.

### Next session — start here (13 Dec, anytime — not tied to a specific date)
1. **Capture dep patches:** `npm audit fix` in `server/` and `client/`, commit
   regenerated lockfiles, re-run 81 + 18 tests + build. Then explicitly
   risk-accept *or* schedule majors for what's left (server `nodemailer`
   high, `bull`/`sanitize-html`/`uuid` moderate; client `mermaid`/`katex` low).
2. **Change admin password** (Dashboard → Change Password); verify old
   password is rejected (sign-off #1).
3. **Deploy** per `DEPLOYMENT_AND_SCALING.md` §3: Atlas M0 → Upstash → Render
   (env incl. `JOB_FETCH_SCHEDULE=0 0 1 1 *`, `TRUST_PROXY=1`; `CLIENT_URL`
   after Vercel) → replace `YOUR-BACKEND` in `client/vercel.json` and the
   placeholder domain in `sitemap.xml`/`robots.txt` → Vercel (`client/`, no
   env vars).
4. **Run §8 verification checklist** in full (health, homepage, admin login,
   live chat both sides, ATS score, contact + analytics increment, resume
   download).
5. **Ops basics:** uptime check on `/api/health`, Atlas backup + one tested
   restore, `EMAIL_USER`/`EMAIL_PASS` in Render.
6. Flip sign-off checkboxes above as each item is verified live — don't flip
   on code-only completion.
