# Hello Blue Cave — status check and implementation plan (23 Nov 2026)

Sources: 5 audit agents run on 23 Nov 2026 (ClickUp board, live vs code, repo health, SEO/Lighthouse/a11y, decision ledger), plus spot checks of the key claims in code.
Supporting files are in `docs/status-2026-11-23/`:
- `decision-ledger.md`: 43 business facts, each with its sources and dates
- `redirects-draft._redirects`: about 70 WordPress 301 rules, 8 marked DECIDE
- `lighthouse-summary.md`
- `seo-lighthouse-report.md`

Nothing in this document is committed.

---

## 1. Summary

| Question | Answer (verified) |
|---|---|
| What is live? | **origin/main c17d453** (PR #29, merged and deployed 9 Nov 19:53 CET). Netlify deploy id `6af21694…` decodes to 18:53:08 UTC, 2 s after the merge. All markers from a9821ee, 3784395 and 52bb79f are on the live HTML. |
| Anything newer than live? | **No.** No commits since 9 Nov. The working branch `fix/clickup-2026-11-08-design` has the same tree as origin/main. Local `main` is stale (a35c0ed): run `git pull` before branching. |
| Has ClickUp changed since our last read? | **No.** All 56 tasks were checked (32 open, 24 done). The last activity is Mare's comments on 8 Nov at 15:33. Nobody has reacted to the 9 Nov deploy for two weeks. |
| Is the code healthy? | **Yes.** Every check passes: `pnpm check` (0 errors), 539/539 unit tests, build, e2e **395 passed / 0 failed / 7 skipped** (the skips are the video tests, which are gated on purpose), and axe. The old legal-TOC flake passed on all 3 browsers. |
| Is the live site healthy? | **Yes, for SEO and performance.** Lighthouse is 97–100 Perf, 100 A11y, 100 Best Practices and 100 SEO on every indexable page. axe found 0 violations on 17 pages. The crawl of 71 pages and 258 assets found no broken links or assets. |
| Biggest risks | (1) **The demo checkout is public on production.** Anyone can "pay" with a fake card and create confirmed bookings, which use up real invoice numbers and send admin emails. (2) **Nothing stops a private boat, or a group departure, being sold twice.** (3) **Astro 6.4.8 has a critical security advisory** (remote code execution through AVIF image optimization; 24 high advisories in prod deps). (4) **Placeholder business values are sold as real prices**: €1,200 boat, pick-up fees, €40 champagne. Legal §3 still describes a 30% deposit, but the site charges 100%. |
| What blocks go-live | Decisions from Mare and Vedro (section 4), the accountant (fiscal račun), the Teya e-commerce contract, and Alen (MX and DNS). The code can move ahead without any of them. |

**The truthful status of the ClickUp board:** of the 12 tasks in IN DEVELOPMENT assigned to Luka, **10 are built and live** but still sit in that column. Nobody moved them to testing, so Mare has had nothing to test. Of the other two, the video is waiting for a file and Terms & Privacy is waiting for Luka's reply. This is the cheapest thing to fix, and it unblocks the operator side.

---

## 2. Where everything stands

### 2.1 Git and deploys

| Ref | State | Value |
|---|---|---|
| `origin/main` c17d453 | **LIVE** (production) | Everything up to the 9 Nov review |
| `fix/clickup-2026-11-08-design` a9821ee | Same tree as main | Can be deleted |
| `chore/astro7-on-main` 7f46969 (local only, worktree `.claude/worktrees/agent-ae2c66533820b1947`) | 1 commit ahead and **14 behind** main | Astro 7.4.2, adapter 8.2.10, Vitest 5 and fixes. It needs a rebase, Node ≥ 22.23.4 locally (you have 22.22.1), and `NODE_VERSION` pinned in `netlify.toml` (it is `"22"` today). |
| stash `m0-m1-astro7` (base f6f9759, 20 behind) | Parked | Still useful: `PAYMENTS_MODE` (only the exact value `live` turns on real payments), a 403 on demo POST when payments are live, and "Load demo data" limited to demo mode. The Astro part is superseded by 7f46969. |
| `feat/payments-and-deploy` f5db877 (June) | Obsolete as code | Keep it only as a reference for the Teya/PayPal routes and webhook. Archive it. |
| Untracked docs | 6 plan docs + this one + `docs/status-2026-11-23/` | Decide whether to commit them (they hold the decision history). |

**Netlify credits:** about 255 credits were used in October (17 production deploys). November so far: 4 deploys, about 60 credits. Deploy previews are public and free; branch deploys are off. Actual usage and the billing date are only visible in the Netlify UI, so check them before the next deploy.

**HSTS:** the live `includeSubDomains; preload` comes from Netlify's own default on `*.netlify.app`, not from our code. Our `max-age=31536000` will only apply after the domain move, so check it then.

### 2.2 ClickUp ↔ code ↔ live

| ClickUp task (column) | Code / live | Action |
|---|---|---|
| Group booking review (IN DEV, 8 Nov) | Built to board 06a in 3784395. **Live.** | Move to In Testing and ask Mare to check |
| Booking confirmation screen (IN DEV, 8 Nov) | Built to board 07; arrive by 07:20 on Blue Cave only, 15 min before on other tours (`src/lib/arrival.ts`). **Live.** | Move to In Testing |
| Extras for private (IN DEV) | Stacked; SUP €35, Seabob €150, champagne €40. **Live.** | Move to In Testing, and ask about the champagne price (Q6) |
| Pick up point za private (IN DEV) | `<select id="private-pickup">` with 10 points and Ivan's fees. **Live.** | Move to In Testing, and ask Mare to confirm the fees (Q6) |
| Blue Lagoon vrijeme polaska (IN DEV) | One booking step with a Morning 09:30 / Afternoon 14:30 choice. **Live.** | Move to In Testing |
| Weather update (IN DEV) | `WEATHER_UPDATE_NOTE` is on the success page and in the email. **Live.** The day-before reminder emails 09f/09f-b are **not built**. | Move to In Testing, and open a separate task for the reminders (W2-E) |
| Tour description and Itinerary (IN DEV) | Matches all 5 AFTER boards (checked 7 Nov). **Live.** | Move to In Testing |
| Tour Review (IN DEV) | Same as the row above. | Move to In Testing |
| Mail potvrde gostu (IN DEV) | Arrival sentence on the confirmation email; Blue Cave exception included. **Live.** | Move to In Testing |
| Private experience booking ne radi (IN DEV) | Pay now on all 6 tours since 52bb79f. **Live.** | Move to In Testing |
| Terms & Privacy (IN DEV, reopened 6 Nov) | Only the cookies text differs, on purpose: no analytics and no banner. **The reply to Mare has not been sent.** | Post the reply (the draft is in `docs/clickup-2026-11-06-plan.md`) once you OK it |
| Sekcija za video (IN DEV) | Gated behind `HOME_VIDEO = null`, with tests ready. | Blocked on the file and poster from Ivan |
| FAQ general / FAQs update Issues / Destination Review / Private experience (IN DESIGN) | Not built, on purpose: they are with Ivan. Mare's answers (5–6 Nov) and the destination travel times (6 Nov) are known. | Build when they reach Dev (W2-C). The travel times could go in now (Q12). |
| Choose payment method (IN DESIGN) | The site has a Card/PayPal choice on the demo pay page. Ivan has no board for it and hasn't answered Mare. | Ivan to answer |
| TO DO: Limit gostiju, Kad starta sezona, Private latest departure / time change, Red Rocks?, Boat details, Sunset tura, Custom destinations, Popust KOD | Open operator questions, unchanged since 27–28 Oct | See section 4 |
| Booking logic (TO DO, 28 Oct) | Says "Blue Cave 1.500/2.000 €" and "pay on site". Superseded by Mare's 8 Nov "od €1,200 for now" and by online pay-now. | Ask Mare to close or update it, so nobody reads the old values as current |
| Kupit Font (TO DO, Ivan) | MyFonts link and licensee details are there; not bought | When it's bought, the Glorich swap is a one-file change (W3) |

---

## 3. Contradictions and what I recommend

The full evidence is in `docs/status-2026-11-23/decision-ledger.md`. "Live" means the contradiction is visible to guests today.

| # | Contradiction | Evidence (latest first) | Recommendation |
|---|---|---|---|
| C1 | **Private deposit vs full payment** (live) | The code charges 100%. Mare (5 Nov): 48h cancellation for private, same as group. Terms (19 Oct): full payment. Legal §3 `cancellation.astro:110` still shows a "Deposit (30%)" table. | Rewrite Legal §3 to "full payment at booking, free cancellation up to 48 h", which is what the site does and what Mare said. Ask Mare to confirm in one line; a lawyer reviews it before payments go live. |
| C2 | **Infant age 0–3 vs 0–2** (live) | `INFANT_MAX_AGE = 3`, labels "0–3". The tour FAQ says "Under-3s travel free". Mare (31 Oct) gave 0–3; you said (6 Nov) "under-3 = 0–2". | Ask Mare: "Does a 3-year-old pay the child price?" Until she answers, make the FAQ say "children up to 3" so it matches what we charge. |
| C3 | **Max guests 12 vs 14** | Done task (28 Oct) says "sad je svugdje 14". To Do "Limit gostiju" (27 Oct) is still open. Ivan's boards say 12. | Keep 14, the latest closed decision. Make the limit **per boat** in config so the "3 boats" answer becomes a config change. Ivan updates the boards. |
| C4 | **Private boat price** | Mare (8 Nov): "od €1,200" until Vedro's list. Booking logic (28 Oct): €1,500/€2,000. Ivan's board: €2,400. The code charges a flat €1,200. | The site charges €1,200 while Mare's "od" means a minimum. Either show "from €1,200" and **switch private pay-now to request/quote until Vedro's list arrives**, or charge €1,200 knowingly. I recommend quote mode until payments are real, because the checkout is a demo anyway. |
| C5 | **Pick-up fees and champagne €40** | The only source is Ivan's design, which he calls "placeholders until the PO confirms them". You OK'd them on 6 Nov; Mare never confirmed. | Ask Mare to confirm or edit the list in one reply. Until then, flag them as placeholders in config so they can't go to real payments by accident (W1-B). |
| C6 | **Blue Cave arrive-by vs Terms** | The site, the email and Mare (8 Nov) say 07:20 for Blue Cave, 15 min before for the rest. Terms and Legal (`terms.astro:99`, `cancellation.astro:95`) say 15 min before for all tours. | Add the Blue Cave exception to the Terms, with Mare's OK. |
| C7 | **Blue Lagoon photos** | The text says Drvenik (sheet, 4 Nov). The photos come from Vedran's "BUDIKOVAC" folder, and the alt text says Budikovac. | Ask Vedro or Mare what the photos show. Until they answer, use location-neutral alt text ("Turquoise lagoon water…"). |
| C8 | **Founding year 2015 vs 2016** | Code and About page: 2016. Ivan's handoff: 2015. | Ask Mare. Hide the year until she answers, or keep 2016 if that is the d.o.o. registration date. |
| C9 | **Season edges** | Code: 1 Mar–31 Oct. "Kad starta sezona" (01.03.?) is still open. The older note said "do 1.11 uključujući" (1 Nov included). | Keep 1 Mar–31 Oct and ask Mare once to confirm 1 Mar and 1 Nov. |
| C10 | **Weather wording** | Mare (5 Nov): "refunds within 30 days". The 6 Nov note drops the 30 days. The 4 h notice comes from no operator doc. | Keep the 6 Nov note on the success page and email, and keep "30 days" in Legal (Mare said it). Remove the 4 h figure unless Mare confirms it. |
| C11 | **Analytics and cookies** | The operator's Privacy text describes GA and ad cookies. The site has none, by your decision on 6 Nov. | Send the reply. If Mare wants GA later, that needs a consent banner and a CSP change; plan it as its own task. |
| C12 | **"Booking logic" pay on site** | 28 Oct: "pay on site, no form". Superseded by the 31 Oct–8 Nov tasks, which build online pay-now. | Ask Mare to close the task. |

---

## 4. Open questions by owner, each with a recommended answer

You can send each block as one message.

**Mare (owner)**
1. Q1 Legal §3: confirm "private = full payment at booking, 48 h free cancellation". *Recommended: yes.*
2. Q2 Does a 3-year-old pay? *Recommended: free 0–3, to match the 31 Oct table.*
3. Q3 Pick-up fees (10 points) and champagne €40: confirm or edit. *Recommended: confirm the list as is, or edit it in one reply.*
4. Q4 Should the Terms get the Blue Cave 07:20 exception? *Recommended: yes.*
5. Q5 Until Vedro's price list arrives, should private tours take payment at "from €1,200" or be a request? *Recommended: request until payments go live.*
6. Q6 Same-day private booking: how late can a guest book for the same day, especially with a Hvar or Milna pick-up? *Recommended: private needs booking by 18:00 the day before.*
7. Q7 Founding year (2015/2016), and the About timeline for 2019 and 2022.
8. Q8 Season start (1 Mar?) and 1 Nov (open or closed).
9. Q9 Move the 10 built tasks to In Testing and test them on live. Close or update "Booking logic".
10. Q10 Analytics: none (current) or GA with a consent banner? *Recommended: none until after go-live.*
11. Q11 Should `/private-charter/` be indexed by Google? *Recommended: yes. It is the main "private" CTA and is linked from 27 pages.*
12. Q12 Can the destination travel times you gave on 6 Nov go live now, ahead of Ivan's board? *Recommended: yes, it is factual operator data.*
13. Q13 The two old blog posts ("Blue Cave tickets 2026" and "Why Blue Cave is sometimes closed") are probably the only pages with organic traffic. Should their content move to the Blue Cave destination page or the FAQ?

**Vedro, through Mare**
14. Q14 Private price list per tour and season.
15. Q15 Seats per boat, boats per day, and whether a private booking takes a boat away from the group departures. This drives oversell protection.
16. Q16 Which lagoon the photos show. Latest private departure (11:00 "for now").

**Ivan (designer)**
17. Q17 "Choose payment method": is the Card/PayPal choice screen intended? A board is needed.
18. Q18 The video file and poster (the `/_blob/` files on the board are not in the repo).
19. Q19 Update the boards to max 14 and the 07:20 exception. Remove the deposit from 05b.
20. Q20 Font purchase ("Kupit Font"). After it, Glorich can be swapped in.

**Accountant / Teya / Alen**
21. Q21 Accountant: fiscalisation route (provider, certificate) for B2C online sales. This blocks real payments.
22. Q22 Teya: e-commerce contract and Hosted Checkout API credentials. Also the PayPal business account login (info@).
23. Q23 Alen: give `mail.` its own A record, point MX at `mail.hellobluecave.com`, and agree a cutover date. Also: is WordPress kept read-only after the move?

**Luka (you)**
24. Q24 The demo-checkout decision (W0-A): A / **B (recommended)** / C.
25. Q25 OK to update ClickUp (status moves and the Terms reply)?
26. Q26 OK to install Node 22.23.4+ (`nvm install 22`) for the Astro 7 upgrade?
27. Q27 Decide the 8 DECIDE lines in the redirect draft (`/gallery*`, `/blog`, off-topic posts → `/` or 410).

---

## 5. Implementation plan

### 5.0 Principles

- **No invented content.** Operator values come only from documents. Placeholders stay flagged in config and must never reach real payments.
- **Few production deploys** (each costs about 15 credits). Each wave goes through PR → free deploy preview → Mare tests the preview → **one** merge to main. Waves W0+W1 can share one production deploy.
- **Branches** off a freshly pulled `main`. Commit and push only when you say so. Email stays off in tests (`RESEND_API_KEY=`). Don't run `prettier --write`.
- **Every agent works in its own git worktree** (`isolation: "worktree"`). Agents in a wave touch disjoint files; an integrator agent merges them.

### 5.1 Quality gates for every wave (QA agent)

| Gate | Command / tool | Pass bar |
|---|---|---|
| Types, icons, thumbs, tokens | `pnpm check` | 0 errors |
| Unit | `pnpm test` | All pass; every changed rule gets a new test |
| Build | `PUBLIC_SITE_URL=… pnpm build` | 0 warnings |
| E2E (3 browsers) | `RESEND_API_KEY= pnpm test:e2e` | 0 failed; skips only the gated video tests |
| A11y | `pnpm test:a11y` plus axe on the deploy preview | 0 violations; manual contrast check on text over photos |
| Visual (admin) | `pnpm test:visual admin` | Diffs are explained |
| Lighthouse (preview URL, mobile + desktop, 2 runs) | `npx lighthouse@12` on /, /tours/, 2 tour pages, 1 destination, /contact, /faq | Perf ≥ 95 mobile, A11y, BP and SEO = 100 on indexable pages |
| SEO checks | Script: titles ≤ 60 characters and unique, descriptions 70–160, canonical = `PUBLIC_SITE_URL`, sitemap = indexable set, JSON-LD parses and prices = `src/data/prices.ts`, no placeholder prices in structured data | All green |
| Security | `pnpm audit --prod`, header check on the preview (CSP/XFO on SSR **and** 404) | No critical; highs listed with a reason |
| Content guard | `src/lib/content-guard.test.ts` + placeholder flag test | No unconfirmed value on a payable path |
| Review | `/code-review high` on the PR diff, plus a separate review agent | Findings fixed or answered |

### 5.2 Wave 0 — security and platform (no operator input needed, about 14–18 h)

Branch `fix/security-platform-2026-11`. Five agents run in parallel, then an integrator, QA and review.

| Agent | Scope | Files (owned) | Acceptance |
|---|---|---|---|
| **W0-A Demo checkout gate** (needs Q24) | **Option B (recommended):** port `PAYMENTS_MODE` from the stash. On production in demo mode, the demo pay POST works only with a demo-access cookie, set from admin tools or `?demo=<secret>` (env `DEMO_ACCESS_TOKEN`). Without it, guests see "Online payment opens soon — we'll confirm by email", and the booking stays *awaiting payment* (the admin confirms by hand). Demo bookings get a `DEMO-` invoice series and never use the real counter. "Load demo data" works only in demo mode. **A** = turn off pay-now on live and make everything a request. **C** = leave as is (not recommended). | `src/config/payments.ts`, `src/pages/booking/pay.astro` (also add try/catch around `formData()`), `src/pages/admin/tools.astro`, `src/lib/bookings/sample-data.ts`, `service.ts` (issueDemoInvoice), `.env.example` | e2e: anonymous POST is refused; POST with the cookie succeeds; the invoice counter is unchanged by demo bookings; Mare can still demo the flow |
| **W0-B Capacity and horizon** | (1) **Private boat availability:** a per tour × date × departure lock in Blobs with CAS, checked in `validatePrivateBookingInput` and again at finalize; it fails closed. (2) **Group seat count** per departure from the manifest, with capacity from config (`SEATS_PER_DEPARTURE`, default `MAX_GUESTS`, so Q15 becomes config only). (3) **Booking horizon** `BOOKABLE_UNTIL` (end of the current or next season) in `service.ts` and the calendars. | `src/lib/bookings/service.ts`, `manifest.ts`, `src/config/booking.ts`, calendar islands (read only, except the max-date prop) | Unit: double private booking is rejected, group overflow is rejected, a 2028 date is rejected; e2e on the calendar max date |
| **W0-C Abuse hardening** | Rate limit fails **closed** for `failClosed` scopes when it loses every CAS race (`rate-limit.ts:88`). `_startedAt` required in the charter form (`charter.ts:145`). Global cap for contact. Separate notify caps per kind. JSON-LD `<` escaping (`BaseLayout.astro:94`). CSP/XFO on the 404 response (`middleware.ts:40`, or `netlify.toml` headers for `/*` that include 404). | `src/lib/rate-limit.ts`, `src/lib/charter.ts`, `src/pages/api/*.ts`, `src/layouts/BaseLayout.astro`, `src/middleware.ts`, `netlify.toml` | Unit tests for each; a header check on the preview's 404 shows CSP + XFO |
| **W0-D Astro 7** (needs Q26) | Rebase `chore/astro7-on-main` onto main (14 commits). Pin `NODE_VERSION = "22.23.4"` (or newer) in `netlify.toml`, bump sharp to ≥ 0.35.5, re-run the audit. Keep the 4 known fixes (cssMinify esbuild + cssTarget, compressHTML, session false, `URL.canParse`, `ASTRO_DEV_BACKGROUND=0`). | `package.json`, `pnpm-lock.yaml`, `astro.config.mjs`, `netlify.toml`, `src/lib/email/templates.ts` | `pnpm audit --prod`: 0 critical; all gates green; Lighthouse not lower than today; the CSS check test passes in Safari < 16.4 terms |
| **W0-E Admin and data safety** | Retention sweep as a **Netlify Scheduled Function** (free tier), not on dashboard load. Nightly Blobs export (JSON snapshot to a `backups` store, keep 14). `ADMIN_PASSWORD` minimum length check at boot, a global login cap, and the session version bumped on password change. | `netlify/functions/*` (new), `src/lib/admin/auth.ts`, `src/pages/admin/login.astro`, `src/lib/bookings/service.ts` (sweep only; coordinate with W0-B via the integrator) | Unit tests; a manual run of the function on the preview |

W0-B and W0-E both touch `service.ts`. Assign the `sweep*` functions to W0-E and everything else to W0-B; the integrator resolves any conflict.

**Order:** W0-D first (dependency churn), then rebase A, B, C and E on it. Or run all of them in parallel and merge D last; the integrator agent decides from the conflicts.

### 5.3 Wave 1 — content, legal and SEO fixes (about 8–10 h; some items wait for Mare's answers)

Branch `fix/content-seo-2026-11`. Four agents.

| Agent | Scope | Gate on |
|---|---|---|
| **W1-A Legal sync** | Legal §3 rewritten to full payment + 48 h (C1). Blue Cave exception in Terms and Legal (C6). Remove the 4 h weather figure (C10). Terms version bumped in `config/legal.ts` (so the review page asks for consent again). | Q1, Q4 (draft now, merge on the answer) |
| **W1-B Placeholder safety** | A `confirmed: boolean` flag on private price, pick-up fees and extras in `src/config/private.ts`. When any value is unconfirmed and `PAYMENTS_MODE=live`, the private flow falls back to quote/request. Content-guard test for this. | none |
| **W1-C Copy consistency** | FAQ infant wording vs `INFANT_MAX_AGE` (C2). Blue Cave return "17:30–18:00" vs FAQ "around 18:00". Neutral Blue Lagoon alt text (C7). Founding year (C8). Destination travel times from Mare, 6 Nov (Q12). | Q2, Q7, Q12 for the values |
| **W1-D SEO** | (1) Tour itinerary stops link to `/destinations/<slug>/` (`TourDetailView.astro`), because Korčula, Dubrovnik and Trogir have only 1 inbound link. (2) Shorter home and /tours/ titles (68 → ≤ 60 characters), one "—" separator. (3) JSON-LD `url` with a trailing slash to match the canonical. (4) Manifest 192/512 PNG icons. (5) Image weight: tighter `sizes`/`widths` on cards and the desktop gallery hero (1600w into a 912px slot), quality setting, and AVIF via `<Picture>` where the tooling allows. (6) Gate the lightbox `<img>` on open (`ImageGallery.vue:203`). (7) Hero LCP priority hint kept after hydration (`client:visible` island). (8) `/private-charter/` indexable if Q11 is yes. | Lighthouse ≥ 95 mobile kept; image bytes on home −100 to −400 KiB measured |

**Deploy:** W0 + W1 together, as **one production deploy**, after Mare tests the preview.

### 5.4 Wave 2 — go-live on hellobluecave.com (about 10–14 h of dev, plus external lead time)

| Agent / step | Scope | Blocked by |
|---|---|---|
| **W2-A Redirects** | Finish `docs/status-2026-11-23/redirects-draft._redirects` (8 DECIDE lines, Q27). Check that Netlify accepts 410, or use 404. Append it to `public/_redirects`. Add an e2e test that requests every old URL on the preview and expects 301 → 200. Includes `/hr/*`, `/tour/*`, the Yoast sitemaps, and `?p=`/`?page_id=`. | Q27 |
| **W2-B Blog content port** | Move the facts from the two Blue Cave posts into the destination page or FAQ (operator text only). | Q13 |
| **W2-C In-Design batch** | FAQ general (Ivan's xlsx), FAQs update answers, Destination Review times, Private experience page ("photography packages" removed), and card text B1–B4 from `docs/clickup-2026-11-06-plan.md`. | Ivan moves the tasks to Dev |
| **W2-D Email live** | Verify hellobluecave.com in Resend: SPF include, DKIM CNAMEs and DMARC `p=none`, done together with Alen's DNS change. Set `EMAIL_FROM=bookings@` or `info@`. `EMAIL_SENDING=on`. Add 429 backoff and a daily cap guard in `send.ts`. Add a test-recipient mode for previews. | Q23 |
| **W2-E Reminder emails** | Day-before reminders 09f (group) and 09f-b (private) as a Netlify Scheduled Function, with new outbox kinds and an admin preview. The copy comes from Ivan's board. | Board copy, W2-D |
| **W2-F Turnstile** | Set `PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (free Cloudflare account). The CSP is already ready. Then e2e on the preview. | Your Cloudflare account |
| **W2-G Cutover runbook** (you + Alen, about 2 h on the day) | 1. **Before:** Alen sets `mail.` A 195.29.178.13 and MX → `mail.hellobluecave.com`; wait out the TTL; test webmail send and receive. 2. Add the domain in Netlify (apex + www), and set `PUBLIC_SITE_URL=https://hellobluecave.com` in the Production context. 3. Change the apex A record and `www` CNAME to Netlify. 4. **Trigger a fresh deploy** (prerendered canonicals and sitemap are baked in at build). 5. Verify: canonical and JSON-LD show the new domain, `/sitemap-0.xml`, HSTS is `max-age=31536000` with no includeSubDomains, `hello-blue-cave.netlify.app` 301s to the new domain, and the redirect e2e passes against production. 6. Search Console: add a Domain property, submit `/sitemap-index.xml`, check coverage after 48 h. 7. Rollback: put the A record back (mail is unaffected once step 1 is done). | Q23, W2-A, W2-D |

### 5.5 Wave 3 — real payments (about 30–40 h; blocked by external parties)

Only starts once Q21 (fiscal) and Q22 (Teya and PayPal credentials) are answered.
- **W3-A Teya Hosted Checkout:** create the session, return page, webhook with signature check, idempotency, and CSP `form-action`/`frame-src` for the Teya domain. Use `feat/payments-and-deploy` only as a reference.
- **W3-B PayPal Orders v2:** create and capture, plus webhook.
- **W3-C Fiscal račun** through the provider the accountant picks; the real invoice series replaces `issueDemoInvoice`.
- **W3-D Payment state machine:** allowed-transitions table, "paid after withdrawn quote" flag + admin alert (QR P1-6), refunds from admin.
- **W3-E Legal and copy pass** for live payments (lawyer), the voucher promised in the Terms (`terms.astro:66`), and the "Secure payment handled by Teya" line turned on.
- **Gates:** sandbox e2e for both providers, a test-mode webhook replay, one real €1 transaction refunded, and `PAYMENTS_MODE=live` set only on production.

### 5.6 Later / backlog

- The video section, once the file arrives (the gate and tests already exist).
- The Glorich swap, once the font is bought.
- Named admin users.
- The sunset tour (after the May shoot).
- A discount code (Popust KOD; Mare says cash only, so maybe never online).
- Boat details page (needs Vedro's data).
- i18n HR/DE (needs translations).
- `/thumbs/*` cache header (C4).
- Unused JPG cleanup.
- Remaining Astro 6 token aliases (`--color-accent-teal`, `--font-ui`).

### 5.7 Subagent fleet per wave (how I would run it)

```
Wave N
 ├─ Explore (1): refresh facts for the wave's files, confirm nothing on main moved
 ├─ Builders (3–5, worktree each, disjoint file ownership, table above)
 ├─ Integrator (1): merges worktrees onto the wave branch, resolves conflicts, full gates
 ├─ QA (1): e2e ×3 browsers, a11y, visual, on local + deploy preview
 ├─ Perf/SEO (1): Lighthouse ×2 runs mobile/desktop on preview, SEO checks, header check
 ├─ Reviewer (1, fresh context): /code-review high on the diff + "no invented content" audit
 └─ Me: final summary to you → you approve push/PR → Mare tests preview → merge (1 prod deploy)
```

### 5.8 Effort and order

| Wave | Dev hours (estimate) | Production deploys | Can start |
|---|---|---|---|
| ClickUp housekeeping + operator message | 1 | 0 | **Now** (with your OK) |
| W0 Security and platform | 14–18 | shared with W1 | **Now** (Q24, Q26) |
| W1 Content, legal, SEO | 8–10 | **1** (W0+W1) | Now; merge after Q1–Q4 |
| W2 Go-live | 10–14 + 2 on cutover day | 1–2 | After Ivan's batch and Alen |
| W3 Payments | 30–40 | 1–2 | After the accountant and Teya |

---

## 6. Recommendations (in order)

1. **Today:** let me move the 10 built tasks to *In Testing* on ClickUp and post the Terms & Privacy reply, then send Mare the questions in section 4 in one message. For two weeks the board has looked as if dev was behind, when in fact it is waiting on testing.
2. **Close the live demo-checkout hole first (W0-A, option B).** It is the only issue that real visitors can trigger today, and it pollutes the invoice series that the fiscal setup will need.
3. **Do the Astro 7 upgrade in the same wave** as the security fixes. The critical advisory is in image optimization, which this site uses heavily.
4. **Put private pay-now into quote mode until Vedro's prices are confirmed** (C4/C5 via W1-B). Charging an unconfirmed €1,200 plus placeholder fees is the kind of invented value we agreed not to ship.
5. **One production deploy per wave**, tested on the free deploy preview first. Check Netlify Usage before the next merge.
6. **Book the DNS change with Alen early.** The MX fix has no downside and removes the main go-live risk. The cutover itself can then happen whenever the content is ready.
7. **Start the accountant (fiscal) and Teya conversations now.** They have the longest lead time and block all real revenue.
8. **Commit the plan docs** (this one, `docs/status-2026-11-23/` and the 6 untracked plans) on a `docs/` branch, so the decision history isn't only on one laptop.

---

## 7. Progress log

### 23–24 Nov 2026: W0 built (branch `fix/security-platform-2026-11`, staged, NOT committed)

Five builders (W0-A to E) worked in separate worktrees. I integrated their work, an independent reviewer went over it, and a fixer applied the 10 fixes the review called for. Final gates on the combined tree:

| Check | Result |
|---|---|
| check | 0 errors |
| unit | 622/622 |
| build | 0 warnings |
| e2e, 3 browsers | 407 passed, 0 failed, 7 skipped (gated video) |
| a11y | pass |
| prod audit | 0 critical, 4 high + 2 moderate, all in Netlify tooling (toml/glob/minimatch, no fix in the current major, not bundled) |
| admin visual | differs only because the baseline is from another date (today's number and date heading) |

ClickUp: the 10 built tasks were moved to In Testing and the Terms & Privacy cookie reply was posted (23 Nov, 23:04).

**Before deploying W0, set in Netlify (Production):**
- `DEMO_ACCESS_SECRET`: `openssl rand -base64 32`, at least 32 characters. Without it the demo checkout stays closed for everyone, including Mare.
- Optional: `ADMIN_PASSWORD` of at least 12 characters, to remove the new warning banner. The deploy signs everyone out once, because the session is now bound to the password.
- After the deploy: in Logs → Functions → `nightly`, use "Run now" once to check the sweep and backup.

**What guests see after the deploy:** on production the demo checkout is closed. Guests get "Online payment isn't open yet. We've received your booking…" and staff get one admin email. Mare enables the demo checkout for her own browser in /admin/tools. Deploy previews stay open.

**Values pending operator confirmation (Q15):**
- `PRIVATE_BOATS_PER_DAY = 1` (strict)
- `SEATS_PER_DEPARTURE = 14`
- private boats assumed separate from the group boats

**Still open from the review:** whether the Privacy page should mention the 14-day backups (legal decision).

### 26–27 Nov 2026: W1 built (branch `fix/content-seo-2026-11`, off the W0 branch, NOT committed)

W0 and W1 ship as one production deploy, so W1 sits on top of `fix/security-platform-2026-11`.

| Agent | Done | Waits on |
|---|---|---|
| W1-A Legal sync | Legal §3 rewritten to "paid in full, same 48 h as group" (custom day: terms in its quote). The private "own cancellation terms" lines in the private flow, FAQ, tour page and booking email now say the 48 h rule. Blue Cave "be there for 07:20" exception in Terms §4 and Cancellation §2, generated from `arriveOnTime`. 4 h weather figure removed (C10). Terms "Confirmation" line drafted for the W0 offline confirmation. `TERMS_VERSION` 2026-11-27. | Q1, Q4, plus Mare's OK on the confirmation line |
| W1-B Placeholder safety | `confirmed` flag on every private boat price, extra and pick-up. With `PAYMENTS_MODE=live` only confirmed values are sold: unconfirmed tours fall back to a quote request, champagne and the paid pick-ups disappear (Riva stays). Demo unchanged. `unconfirmedPrivateValues()` lists what's open. | Q3, Q14 to flip the flags |
| W1-C Copy | Tour FAQ "children up to 3 travel free" (matches `INFANT_MAX_AGE`). Blue Cave FAQ return "17:30–18:00". Location-neutral Blue Lagoon alt text (C7). Mare's 6 Nov travel times on Blue Cave, Blue Lagoon, Zlatni Rat, Korčula. Founding year left at 2016. | Q2, Q7, Q12, Q16 |
| W1-D SEO | Itinerary stops link to their destination pages (every destination now has tour links in; test). Home and /tours/ titles ≤ 60 with one "—". JSON-LD home `url` with the trailing slash. 192/512 PNG manifest icons. Lightbox full-size `<img>` not rendered until first open. `/private-charter/` indexed and in the sitemap (sent/problem stay noindex). | Q11 |

Not done in W1-D: the image-weight pass (card `sizes`/AVIF) and the Lighthouse run on the preview.

Note: on 6 Nov Luka answered "the fees are written down, so treat them as confirmed" for the pick-up fees. W1-B still marks them unconfirmed, following C5 and the plan. Flip `confirmed: true` in `src/config/private.ts` if that answer stands.

Gates (27 Nov): check 0 errors/0 warnings; unit 694/694; build 0 warnings; e2e 410 passed, 3 failed on the private review wording, fixed (review page now shows the full 48 h policy + §3 link), affected specs re-run 123/123; a11y pass.

### 29 Nov 2026: W0 + W1 merged to main (ccaf39d, live); W2 started (branch `fix/go-live-w2`, 6ede6c0, PR #30)

Code review of W0+W1: 8 findings, all fixed in 9ac62f9 before the merge. `GATE_CUTOVER` = 2026-11-29T10:29:00Z.

| Item | Done | Waits on |
|---|---|---|
| W2-A Redirects | The draft's 67 legacy rules are in `public/_redirects` (77 rules in the file in total). `/hello-world` 410 dropped (410 isn't documented for `_redirects`, so it 404s). `/*/feed` → `/:post/feed` (a splat only works at the end). `?p=`/`?page_id=` rules forced (`301!`), because `/` is a real file. `src/lib/legacy-redirects.test.ts` checks every target is live, nothing shadows a live page, and the `/hr/*` catch-all is last. `scripts/check-redirects.mjs <base>` checks a deployed site (production before the merge: 10/77; deploy-preview-30: 77/77, and `?p=1` / `?page_id=999` stay on the home page). | Q27 defaults kept (301 → `/`); a run on a deploy preview (exact `p=927` matching is not documented by Netlify) |
| W2-D Email code | `send.ts`: one retry on a Resend 429 (Retry-After, at most 2 s, same idempotency key); `EMAIL_DAILY_CAP` (default 85; previews `EMAIL_PREVIEW_DAILY_CAP`, default 10) through the strict global limiter (fails open only when the limiter can't run); 5 s budget per email, no retry on a quota 429; `EMAIL_TEST_RECIPIENT` sends every preview email to one address with "[Preview, for <guest>]" in the subject. Documented in `.env.example`. | DNS (P2 in the runbook) |
| W2-G Runbook | `docs/go-live-cutover-runbook.md` | Q23 |
| W2-B, C, E, F | Not started | Q13; Ivan; board copy; Cloudflare keys |

Gates after the PR #30 review fixes: check 0/0, unit 712/712, build clean, e2e 413 passed / 0 failed / 7 skipped (video), a11y pass.
