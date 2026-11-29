# Adversarial review of PR W0 (ec0debb vs c17d453), 24 Nov 2026

Three independent reviewers looked at the PR: security (attacker mindset, live probing on a local dev server), correctness and data (scratch tests against an in-memory store), and performance/cost (base and PR both built and measured). I verified the blockers myself in the code (B1, B2) and with GET requests against Netlify (B3).

**Verdict: do not merge as is.** W0 meets its core goal: on new deploys, an anonymous visitor can no longer fake-pay. It also introduces two workflow gaps that hurt real guests, and it leaves one platform gap open. All three are fixable in about half a day.

## Blockers

| # | Finding | Evidence | Fix |
|---|---|---|---|
| B1 | **A "payment not open" booking can't be confirmed by staff and holds no seats.** The guest is told "we'll confirm it by email". Staff "confirmed" is refused for unpaid bookings (`service.ts:552`, `PAID_ONLY_STATUSES`). The booking takes no capacity claim, so its departure can be sold again. Retention deletes it 30 days after the trip, because it was never paid. | Scratch test: staff confirm `written:false`; a second 10-seat booking on the same 14-seat departure is ACCEPTED. | Add an admin action **"Confirm, pay on the day / offline"** with provider `manual`. It takes a claim via `holdCapacity` (flagged if over capacity), never uses the real invoice counter, and counts as `takesSeats`. Or soften the guest copy. The action is needed either way. |
| B2 | **Demo and sample bookings block real inventory.** `takesSeats` (`capacity.ts:31`) counts every paid booking. The one-time backfill turns every paid booking already on production (all paid via the old open demo checkout) into a permanent claim. "Load demo data" puts paid sample charters and groups on today+2…+20 and re-runs the backfill (`sample-data.ts:279,295`). With `PRIVATE_BOATS_PER_DAY = 1`, one demo private booking blocks the day's only boat. | Scratch tests: an old paid private booking makes a real private booking that day get `boat`; after `loadSampleData` the same happens for 2027-06-09. | Exclude `sample: true` bookings and payment refs starting `DEMO-` from `takesSeats`. Turn off Load demo data and Delete everything when `CONTEXT=production` (Delete everything also deletes real unpaid bookings). Before the merge, list the paid bookings on production. |
| B3 | **Old deploys still run the ungated checkout against production data.** Netlify keeps every deploy at `<deploy-id>--hello-blue-cave.netlify.app`. Those URLs run that deploy's functions, with `CONTEXT=production` inlined, so they use the production stores. | Verified: `6af21694…--hello-blue-cave.netlify.app/admin` returns 303 from the middleware, so the function runs there. | (1) New code stamps `paidVia`/`gate: 2` on finalize. Admin "Needs attention" flags paid bookings without it, and capacity treats them as unverified. (2) Rotate `ADMIN_SESSION_SECRET` and `BOOKING_COOKIE_SECRET` at merge; old deploys keep the old env, so their sessions no longer match. (3) Never use "Publish deploy" to roll back to a deploy from before the gate. (4) Longer term: the real invoice counter for fiscalisation gets a new name in W3, so old deploys can't touch it. |
| B4 | **About 7 IPs (or one IPv6 /60) can lock staff out of admin.** The global cap is 200 failures/h, then every login is refused for everyone. Staff confirmation is now the only path for B1 bookings. Lost CAS races aren't counted, so parallel bursts leak past the cap. | Verified on dev: after 185 sequential failures from different IPs, the correct password from a fresh IP was refused. With parallel bursts the counter rose by only ~15 for 260 attempts. | Past the cap, still accept the correct password from a browser with a "known device" cookie (signed, set at the last successful login). Show Turnstile instead of a flat refusal once Turnstile keys exist. Count before comparing, and count a lost race as a hit. |

## Should fix in the same round

| # | Finding | Fix |
|---|---|---|
| S1 | Anyone can silence the "payment not open" admin emails for the day: 40 gated pay-page views use up the cap (verified with 42 bookings). | Hourly digest email instead of one per booking, plus a dashboard banner "N bookings waiting for confirmation". |
| S2 | The "booking" notify bucket can be used up by quoting your own ref (verified). | Use the booking bucket only if the sender's email matches the booking. Cap per ref per day. |
| S3 | Deploy previews have the demo checkout open. If Resend is on for previews, anyone can burn the shared 100/day quota. | `[context.deploy-preview.environment] EMAIL_SENDING = ""`, or scope `RESEND_API_KEY` to production only. |
| S4 | The nightly backup reads every record twice and stores outbox HTML ×14. Estimated at peak: ~80 MB/snapshot, ~1.1 GB held, ~25k Blobs ops/night, plus an unbounded `Promise.all`. | Leave outbox bodies out of the snapshot (−93% bytes), drop `booking-refs` from it, reuse the sweep's lists, limit concurrency to 16–32, keep 7 copies. |
| S5 | After a rollback or overlapping deploys, the ledgers drift. The backfill runs once and is never reconciled. | Admin button "Rebuild capacity from bookings" (recompute, don't merge). Mention it in the runbook. |
| S6 | Ledger CAS loop untested: the capacity tests run on the in-memory branch serialised by `withLock`. | Test with a mocked Blobs store and two interleaved writers, plus a test that the loop throws when it runs out of attempts. |
| S7 | The demo cookie isn't bound to its context or the admin. A preview cookie works on production, and it survives logout and password changes for 30 days. | Put CONTEXT and the password fingerprint into the HMAC input. Set the TTL to 7 days. |
| S8 | `import.meta.env` is undefined in the nightly bundle (`store.ts:245`, `:286`). Errors get masked as TypeError. | Use `import.meta.env?.X`. |
| S9 | Pay-page first view sends the admin email inside the guest's request (+9 ops and a synchronous Resend call), and calls the notifier again on every reload. | Skip the call when `paymentNotOpenNotifiedAt` is set. Send through `waitUntil`. |
| S10 | The backfill marker is read on every capacity check, and payment reads the ledger 4 times. | Remember the marker per instance. Pass the etag into `updateLedger`. |

## Nits / later

- **Plan deviation, needs your sign-off:** private boats are counted per date across all private tours, not per tour/time. The pay-page re-check fails open (finalize is the backstop).
- `VideoPreview` CSS (~3.4 KB) now ships in the render-blocking homepage CSS even though `HOME_VIDEO` is null (an Astro 7 change). Drop the import until the video exists.
- Middleware now loads `@netlify/blobs` on every cold start through `auth.ts`. Split it into `auth-limits.ts`.
- Rate-limit retries are 6 with jitter. Reduce to 4.
- `_startedAt` is trivial to forge. Turnstile keys are the real gate and must be set before go-live.
- Ledgers are never pruned. Have the nightly drop claims on past dates.
- The Privacy page doesn't mention 14-day backups (legal decision).
- `toml` override `>=5.0.1` clears the 4 remaining high audit findings (build tooling only).
- Logout only deletes the cookie; the token stays valid up to 12 h. A session version would fix it.
- The "Move the guest" wording has no move action behind it.

## Verified sound

- Path tricks and CSRF on admin.
- Confirm-page escaping.
- The 404 reflects nothing and sends CSP/XFO.
- X-Forwarded-Host is ignored.
- Production builds compile out the dev test header, even with `DEMO_CHECKOUT=open` set.
- Live mode never allows the demo checkout.
- `bookableUntil` boundaries.
- Capacity double-click idempotency.
- `notifyPaymentNotOpen` is idempotent under concurrency.
- Every rate-limit call site maps correctly to fail-open/closed.
- Unicode survives the confirm step.
- No new install scripts.

## Performance and cost

- No performance regression:
  - HTML and JS are about the same.
  - CSS is +442 B brotli on `/` (the VideoPreview nit).
  - The function is 0.2 MB smaller.
  - Lighthouse is within noise.
- The 404 adds about 0.2 ms warm and 13 ms cold per request, with no extra invocations.
- The new cost is in Blobs operations:
  - booking create goes from 1 to 4 ops
  - payment from 15 to 24
  - first view of the gated pay page from 1 to 10
- The nightly backup is the item to fix (S4).

---

## Resolution (24 Nov 2026): fixes committed as f0fdc79 on top of ec0debb, pushed

- **Fixed:**
  - B1–B4.
  - S1–S10.
  - Round-2 findings N1 (demo wording in offline emails), N2 (overbooking flags follow the ledger), N3 (hourly digest), N4 (flaky test), N5 (rebuild bounded).
  - Nits: one deployContext helper, dead code removed, untrusted ledger seed, toml override, VideoPreview CSS.
- **Checks:**
  - 686 unit tests.
  - e2e 413 passed, 0 failed, 7 skipped (video).
  - axe passes; build clean.
  - Audit: 2 moderate (Netlify tooling).
  - Mutation spot checks: reverting each fix fails at least one test.
- **Changed behaviour:** "Load demo data" no longer shows the planted overbooked boat, because demo data never holds seats.

**Merge checklist (Netlify, Production):**
1. Set `DEMO_ACCESS_SECRET` (`openssl rand -base64 32`).
2. Rotate `ADMIN_SESSION_SECRET` and `BOOKING_COOKIE_SECRET`. Old deploys then lose their sessions, and everyone is signed out once.
3. Set `GATE_CUTOVER` (`src/lib/bookings/capacity.ts`) to the merge date if it is later than 24 Nov.
4. After the deploy, use "Run now" on the `nightly` function. Check that `hourly` is listed as scheduled.
5. Click **Rebuild capacity** in /admin/tools once.
6. Never use "Publish deploy" to roll back to a deploy from before c17d453's successor.

**Open, decided by others:**
- Terms §(terms.astro:63), "confirmed only after full payment", vs offline confirmation: Mare or the lawyer.
- Whether the Privacy page should mention backups (7 days).
- PRIVATE_BOATS_PER_DAY = 1 per date across all private tours (Q15).
