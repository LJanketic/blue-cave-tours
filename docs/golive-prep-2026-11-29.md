# Go-live prep, 29 Nov 2026

Branch `feat/golive-prep-2026-11-29`, off `main` 9636efa (W0 + W1 + W2 live). Not committed.

The brief: use the latest ClickUp values, leave missing ones missing, check every open recommendation against ClickUp and Ivan's design first, and go as far towards go-live as possible. Left for Luka: payment wiring, the domain and DNS, and secrets.

## 1. What ClickUp says now

The 23 Nov audit said nothing had changed since 8 Nov. That's no longer true: **Mare edited four tasks on 25 Nov** (19:18–19:27). None of them notified Luka, because none is assigned to him. Every open task's activity was checked on 29 Nov.

| Task | 25 Nov change | Used for |
|---|---|---|
| Private ture koje su predefinirane (now In Design, Ivan) | Earliest pick-up 07:30. Latest departure: Blue Cave 10:00, Zlatni Rat 11:00, Blue Lagoon morning 09:30, Blue Lagoon afternoon 15:00, Dubrovnik 10:00 | Private departure windows |
| Kad starta sezona | "vedro" tag removed; text: "01.03. do 01.11" | Season ends 1 Nov (was 31 Oct) |
| Jel izbacujemo Red Rocks? | "vedro" tag removed; text: "Ostaviti" | Red Rocks stays (no change) |
| Sunset tura | Departure-time table uploaded. Text: Riva → coast ACI–Kašjuni, 30 min swim (institut), 1h30, private €500, pick-up always Riva, group €35 up to 12, "add it now" | New tour: Split Sunset Cruise |

**No new group prices.** The last price note (28 Oct) is "Konačne cijene još nismo dobili". Group prices stay as they are (operator table, 31 Oct). The private €1,200 stays a placeholder (Mare, 8 Nov: "od 1200").

Ivan's board (claude.ai artifact 1bUXBdz8gq6F7o3T9on2Be, Website page, Emails row) has the day-before reminder designs 09f (group) and 09f-b (private). They were read for the reminder email.

## 2. Built on this branch

| Item | What | Source |
|---|---|---|
| Private departure windows | `earliestDeparture` + per-tour `latestDeparture` in `src/config/private.ts`. The guest picks in 15-minute steps; the tour's own time stays the default and is marked "usual departure". Red Rocks keeps 11:00 (not in the 25 Nov list). | ClickUp 25 Nov |
| Season end | `SEASON_END = '11-01'`, low season to 1 Nov. "March to October" stays as the short month label. | ClickUp 25 Nov |
| Pick-up fees | All ten marked `confirmed`, so they're sold live too. Champagne (€40, design only) stays unconfirmed. | Luka 6 Nov + 29 Nov "keep the recommendations" |
| Privacy §5 | A line on the daily backups, deleted after 7 days (`BACKUPS_KEPT`). The earlier "14-day" note was wrong: the code keeps 7. Legal "last updated" 29 Nov. | Recommendation |
| Day-before reminder (W2-E) | `src/lib/bookings/reminders.ts` + `src/lib/email/reminder.ts`. The hourly function sends one reminder per paid or offline-confirmed booking from 17:00 Split the day before, and retries next hour if delivery fails. Layout and wording from 09f/09f-b, but only facts the site has: the arrival rule (Blue Cave on time), the tour's own bring list, Mare's weather sentence. No sample forecast and no "blue flag". New outbox kind `booking_reminder`. | Ivan's board 09f/09f-b |
| Scheduled-function bundle test | `reminder.test.ts` bundles `hourly.mts` and `nightly.mts` with esbuild, as Netlify does, and fails on Astro-only imports. `src/data/tour-facts.ts` is the catalog-free copy the reminder uses, with a sync test. | Engineering |
| Split Sunset Cruise | A new tour, group + private. Departure follows Mare's table (`Departure.dates`), its own season 1 May–15 Sep (`TourDetail.season`), 12 guests (`TOUR_MAX_GUESTS`), €35 a person, €500 a boat, Riva only, no extras. Card and gallery use two of the operator's own boat photos ("Materijali Vedran/Brod", now `src/assets/destinations/boat/`) until the planned sunset photos. | ClickUp 25 Nov |

### Side effects to know about

- **Cheapest prices:** the homepage "From €… per person" is now **€35** (the cruise), and the cheapest private boat is **€500**. Both are true, but they're no longer the island tours' prices.
- **Contact form:** it lists the cruise before the custom day.
- **Charter routes:** `/private-charter/` has a new "Sunset cruise" route.
- **Placeholder photos:** `PHOTO.boatSpeed` and `PHOTO.boatDeck` have no image file; Create Your Perfect Day still uses one. It could use the new boat photos too, if wanted.

### Gates (29 Nov)

| Check | Result |
|---|---|
| Type check | 0 errors, 0 warnings |
| Unit tests | 735/735 |
| Build | clean |
| e2e | 419 passed, 7 skipped (video), 3 failed on the contact tour order. Fixed, and that spec re-run 39/39 in all three browsers |
| a11y | pass |

## 3. Still missing (not invented, waiting on someone)

| Missing | Effect now | Who |
|---|---|---|
| Final group prices | The 31 Oct table is sold | Vedro via Mare |
| Private boat price list | €1,200 everywhere; in live mode those tours fall back to a quote request (the Sunset Cruise's €500 is real and stays pay-now) | Vedro via Mare |
| Champagne price | Shown in demo, dropped in live mode | Mare |
| Sunset child price | Children pay €35 like adults ("group tour 35 eur") | Mare |
| Sunset photos | Boat photo used | Planned for spring |
| Guest limit (Limit gostiju) | 14 per departure, 12 on the sunset cruise | Vedro |
| Red Rocks latest departure | 11:00 (Mare, 8 Nov) | Vedro |
| FAQ / Destination Review / Private experience page (In Design) | Not built | Ivan |
| Video | Hidden | Ivan/Mare |
| Blog content port (Q13) | Old posts redirect to the Blue Cave page | Operator text |

## 4. Left for Luka (secrets, payments, domain)

1. Netlify, Production: `DEMO_ACCESS_SECRET` (if not set yet), optional `ADMIN_PASSWORD` (12+ characters). After the deploy, run `nightly` once.
2. Email: verify hellobluecave.com in Resend (DNS with Alen), then `EMAIL_FROM` and `EMAIL_SENDING=on`. From then on the reminders go out at 17:00 the day before.
3. Turnstile: a free Cloudflare account, keys for Production only.
4. Domain cutover with Alen: `docs/go-live-cutover-runbook.md` (mail first).
5. Payments: Teya + PayPal wiring and fiscalisation (W3), then `PAYMENTS_MODE=live`.
6. ClickUp: tell Mare that the 25 Nov answers are in, and move "Sunset tura" and "Private ture koje su predefinirane" on the board. Not done here: posting needs your OK.

## 5. Adversarial review (29 Nov) and fixes

| # | Finding | Fix |
|---|---|---|
| 1 | In live mode the hourly bundle saw demo mode, so reminders reached only the admin | `PAYMENTS_MODE` falls back to the runtime variable where the build inlined none (set it for All scopes) |
| 2 | A failing reminder was retried every hour and used up the daily cap | At most 3 attempts; none after a permanent Resend 4xx or our own cap |
| 3 | In live mode the FAQ would say "€500 on every fixed-route tour" | "Every fixed-route tour" only when every private tour is on sale |
| 4 | Sunset calendars checked today against another day's time | Today uses today's departure; a chosen day uses its own |
| 5 | 14 seats were left in the admin, the error text, the charter form and the demo data | `maxGuestsFor` everywhere |
| 6 | A private sunset uses the day's one private boat | Kept as the safe default; the question is in the message to Mare |
| 7 | Reminders scanned every booking 7 times an evening, and a killed run lost a reminder | Done-marker per date, 15-min claims taken over by the next run, 20 s budget |
| 8 | A latest departure before the usual time offered later times | Config error, so no times are offered |
| 9 | Calendar and server disagreed on the sunset booking horizon | The server uses the tour season too |
| 10 | Privacy promised deletion after 7 days, but pruning was count-based | Copies older than 7 days are pruned as well; wording matches |

Unit tests: 746. A new e2e test checks that today closes with today's own sunset departure.

## 6. PR #31 adversarial review (1 Dec), five independent reviewers

Reviewers: reminder pipeline, Sunset Cruise booking, private windows/season/config, security/data integrity, content/UI/tests. All fixes below are in this PR.

| # | Finding | Fix |
|---|---|---|
| 1 | Reminders went to bookings with no real seat (DEMO- payments on production, payments through outdated deploys, bookings paid onto a full departure). With live email, old deploy permalinks could be used to email anyone | `reminderDue` uses `takesSeats` and skips `overbookedAtPayment` |
| 2 | A reminder held back by the demo-mode recipient gate was marked sent | Only Resend's acceptance (or sending switched off) marks it sent; held back = given up, logged loudly |
| 3 | A timed-out send or a run killed after sending emailed twice (new Idempotency-Key each try) | Stable key `reminder-<id>-<date>` (`sendEmail` option) |
| 4 | Reminders shared the 85/day cap with confirmations, and a cap refusal dropped them for good | Reminders use at most half the cap; a cap refusal stops the run without using a try |
| 5 | A 401/403 (bad key, lapsed domain) gave up on the whole evening | Stops the run, no try used, retried next hour |
| 6 | Time budget started after the digest and the scan | One 22 s budget from the start of `runHourly`; no send starts with < 8 s left |
| 7 | A run that lost a claim could mark the date done | Lost claim = unfinished |
| 8 | A private sunset and 12 group seats could be sold for the same departure; a private sunset also took the day tours' only private boat | `PRIVATE_TAKES_DEPARTURE`: a private sunset takes every seat of its own departure, not the day's private boat |
| 9 | The `/private-charter/` "Sunset cruise" route ignored the cruise's season, time and "no extras" | Route removed: the sunset private is pay-now (confirmed €500, Riva only) |
| 10 | Blue Cave private times were 07:20, 07:35, 07:50 … (off the quarter hours) | Quarter hours from the 07:30 earliest pick-up; its own 07:20 stays offered |
| 11 | In live mode the quote-only tours lost their 07:30–11:00 windows | `privateWindow()` reads windows from every tour, sold or not |
| 12 | Private emails and the flow said "yours for the day" for a 1.5 h evening trip | "The boat and skipper are yours", "your private trip" |
| 13 | FAQ: "at most 14 persons" and one inclusions list for every tour | "(12 on the sunset cruise)"; sunset inclusions pointed to its page |
| 14 | Sunset copy beyond Mare's text (Marjan peninsula, Institute of Oceanography, "speedboat") | Trimmed to her wording: "Swim stop at Institut", "boat cruise" |
| 15 | Hero photo repeated as the gallery's first slide | Gallery starts at the second photo |
| 16 | Out-of-season sunset date said "Tours run 1 March to 1 November"; a wrong no-JS time said only "Choose one of the departure times" | New codes `tour-season` and `dated-slot` with their own messages |
| 17 | Restored sunset draft used the main season's horizon | Flows pass the tour season |
| 18 | Window test loosened to first/last checks | Exact lists again, plus live-mode and season-config tests |

Still open with Mare (not changed here): may a private Blue Cave leave at 07:20, before the 07:30 earliest pick-up? What does the sunset cruise include (page says crew, fuel, safety equipment), and is "light jacket" right for its bring list? Is the sunset boat separate from the day tours' private boat (assumed yes)?

Gates after the fixes: check 0/0/0, unit 755, e2e 425 passed / 7 skipped (video), a11y pass, build clean.
