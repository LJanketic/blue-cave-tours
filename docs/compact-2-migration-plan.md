# Moving the site to Compact 2.0: implementation plan

Draft, 7 December 2026. Base: `main` at dc211cb (live on Netlify).

Compact 2.0 is the mobile redesign on the shared design board ("Hello Blue Cave", slug 04d03f8c). Its fact problems are listed in the doc "Compact 2.0 vs main: fact differences". This plan covers the build.

## Ground rules

1. **We restyle; we don't rebuild.** URLs, data files, the booking API, capacity, emails, the admin and the forms stay as they are. These forms are kept (decided 6 Dec): contact, the private request, and booking details → review → pay.
2. **Facts come from our data, never from the board.** Every number, time, price and stop on a page comes from `src/data` or `src/config`. Board text is used only for layout and labels. Pages must not show anything from the fact list until the operator confirms it.
3. **The display font stays Anton** behind `--font-display` until the Glorich licence is confirmed. The swap is ready at git eeef9ff.
4. **Motion is CSS only and stops under `prefers-reduced-motion`.** No new JS framework. Vue islands only where something has to react (gallery, booking card, menu).
5. **Few deploys.** Deploys use up Netlify credits. Build and test locally, and run one deploy preview per finished phase, not one per commit.

## Phase 0: decisions and inputs (blocks the build)

| # | Question | Who | Blocks |
|---|---|---|---|
| D1 | **Desktop: out of scope (7 Dec, your call: "focus only on Compact 2.0").** This plan restyles phones and small tablets (≤ 768 px). Above that, pages keep today's layout until desktop is decided | Luka | Nothing in this plan |
| D2 | Boards missing from Compact 2.0: the tours list, contact, private request, legal pages, booking success / error, 404, the Sunset Cruise and the Perfect Day tour. Will they be designed, or do we build them from the kit ourselves? | Ivan / Labura | Phase 3 |
| D3 | New destination pages (Komiža, Milna, Red Rocks, Stiniva), and whether Vis stays. New pages need operator copy | Operator | Phase 2 destinations |
| D4 | The date strip on the tour page shows "6 left / Full". Do we want to show real availability publicly? It needs a new read-only endpoint (see Phase 2) | Luka + operator | Tour booking card |
| D5 | The six open questions in the fact list (luggage, the 07:05 check-in, Palmižana, the review source, Transfers) | Operator | Copy only, not the build |
| D6 | Original photos. The board uses its own uploads (`/_blob/…`). We use ours from `tour-photos.ts` / `destination-photos.ts`, unless Ivan sends new photos | Ivan | No (ours are fine) |

**Board tokens checked (7 Dec):**
- **Shared tokens are already ours.** The board's `hbc.css` says it was ported from the same variables file as ours. Every palette and semantic colour matches `src/styles/tokens/design.css`. Only the radius names differ: the board's `--border-radius-md/lg` are our `--radius-md/lg`.
- **New values.** The Compact 2.0 pages add colours that are written straight into each page, with no tokens. They become tokens in Phase 1:
  - sea-tint chips: #E8F4F8 background, #0B4F66 text, #0E7C9E icon;
  - season-bar greys: #F2F4F6, #E4E8EC, #C3CAD1, #8B97A3, #6E7B88;
  - selected date #F2F7FD; segment border #E3E7EC; private border #D9CCEB;
  - star #f59e0b; "seats left" green #15803d;
  - hero fallback #0d5c78; gallery background #061828; photo placeholder #dfe9ee;
  - shadows in rgba(10,42,64,…).
- **Two new colour choices to confirm with Ivan:**
  - **Green.** Compact 2.0 uses green (#15803d) for checkmarks and "N left", but the shared tokens say "site palette is blue + orange" (green replaced by blue).
  - **Private tours are purple** (`--color-category-private-*`). Today our private badge is premium gold (`--badge-private-*`).
- **Icons:** no work. `scripts/icons.mjs` builds the icon font from the code, so the 19 icons Compact 2.0 adds go into the font automatically.

## Phase 1: foundations (about 12–15 h)

1. **Tokens.** The shared tokens already match (see Phase 0). Add only the new Compact 2.0 values listed there to `design.css`, as named tokens, plus a 14 px radius. Do this after Ivan answers on green and purple. `scripts/tokens-check.mjs` keeps them honest. Contrast-check with the existing `tests/visual/contrast.ts`:
   - the orange CTA (#c2410c on white);
   - the green "N left" (#15803d, 11 px);
   - white text on photo scrims.
2. **Type.** Uppercase display headings via `--font-display` (Anton now), and the board's sizes (34 / 32 / 24 / 20 px).
3. **Icons.** Nothing to do by hand: run `pnpm icons` after the components exist (`--check` already runs in CI).
4. **Shared components.** New ones, or restyles of the ones in `src/components/ui`:
   - **Top bar:** clear over a photo, white once scrolled; logo fades in; menu button. Replaces `Header.astro` at ≤ 768 px; desktop keeps the current header.
   - **Menu sheet:** Tours, Destinations, About, FAQ, Contact.
   - **Footer:** brand, socials, three link columns that fold on mobile (CSS checkbox, no JS), and the legal line from `legal.ts` / `site.ts`. `since {FOUNDING_YEAR}` comes from config.
   - **Sticky bottom bar:** one CTA that hides when its target is on screen. Replaces `MobileActionBar`.
   - **Cards:** tour card (`dd-card`: 4:5 photo, badge, name, meta, from-price) and destination tile (`dc-card`: text on the photo, count pill).
   - **Chips** (highlights), **season bar** (12 months) and **numbered tips list**.
   - **FAQ accordion:** restyle `FAQAccordion.vue`; keep its keyboard and ARIA behaviour.
   - **Gallery:** main photo, three thumbs ("+N" on the last), full-screen swipe view with dots. Extends `ImageGallery.vue` (focus trap, Esc to close, swipe).
   - **Section rhythm:** separators and 24 / 32 / 40 px spacing.
5. **Motion.** The waves and drop-in on arrival, and content fading up block by block (IntersectionObserver with a 2.5 s fallback, as on the board). Skip the "sea rises" exit animation for now: it delays navigation by about 480 ms by intercepting clicks. Revisit with View Transitions later.

Done when: a `/kit` page (already covered by `kit.spec.ts`) shows every component; and `check`, the unit tests and contrast pass.

## Phase 2: pages with a Compact 2.0 board (about 40–50 h)

In this order, simplest and most data-ready first:

| Page | Board | Main today | Work |
|---|---|---|---|
| Destination detail `/destinations/[slug]/` | DestDetailCompactH, DestC2_* | `destinations/[slug].astro` | **The data already fits:** `highlights`, `bestTimeMonths`, `insiderTips`, `nearby`, `tourSlugs`. Build the gallery, About, When to go, Highlights, Nearby, Tips, "Tours that go here" and the sticky "View tours" button. Work out the tour counts and the tours list from the catalog itineraries, not from `tourSlugs` by hand (that fixes "Hvar 3 vs 4"). Season bar: off months come from `season.ts`, the shading from `bestTimeMonths`; the legend never says "Peak" (it clashes with price peak). **8–10 h** |
| Destinations `/destinations/` | DestinationsCompactD | `DestinationsCatalog.vue` + filters | Tile grid with counts. Keep the filters if the board doesn't drop them (check). **4–5 h** |
| Tour detail `/tours/[slug]/` | TourCompactD + the Golden, Lagoon, Red Rocks and Dubrovnik boards | `TourDetailView.astro` (781 lines) | Biggest page. Hero with waves, title, facts row, itinerary timeline, description with "Read more", Included / Not included, "Good to know" tiles, the inline **booking card**, FAQ and the sticky price bar. Booking card: date strip + guest steppers (`GuestSteppers.vue`); the price follows the chosen date's season (`seasonFor`). **Continue goes into the existing `/book/[slug]/group` flow with the date and guests filled in**, so we don't build a second checkout. "Private" goes to `/book/[slug]/private` or the request form, as now. Reviews appear only when `reviewsReady(REVIEWS)` is true. **14–18 h** |
| Home `/` | MainCompactD | `index.astro` + home components | Hero, tours row, destinations, types, FAQ preview, CTA. Drop the board's stats, Transfers and private prices; use `marketing.ts`, `PRICE_*` and `private.ts`. **8–10 h** |
| About | AboutCompact / C2_AboutCompact | `about/index.astro`, `about.ts` | New layout, **our copy** (not the founder story). Stats only where `confirmed`. **3–4 h** |
| FAQ | FaqsCompact | `faq/index.astro`, `faq.ts` | Restyle with our 11 questions; the payment answer is "card (Teya) or PayPal". **2–3 h** |

**If D4 = yes (show seats left):**
- a read-only `GET /api/availability?tour=…&from=…&days=8`, built on `capacity.ts`;
- cached for 60 s and rate-limited;
- only shows "Full" or "N left" when N ≤ 3 (no exact numbers above that);
- plus tests. **+5–6 h.**

If D4 = no, the strip shows dates only and the booking flow keeps checking capacity.

## Phase 3: pages without a Compact 2.0 board (about 12–16 h)

Build with the kit from Phase 1 unless D2 brings boards:
- **Tours list:** the board's `Tours_Cards` or `Tours_Select` may help. Check them first.
- **Sunset Cruise and Perfect Day:** these use the tour template, with their own departure-time table and "1–10 h".
- **Booking:**
  - `group`, `private`, `review`, `details`, `pay`: restyle following CheckoutCompact, with **our fields kept** (the board has only one "Full name" field; ours stay as they are).
  - `success` / `error`: restyle only.
- **Contact and private request:** restyle the forms plus their sent and problem pages. Keep the no-JS confirm step.
- **Legal (3 pages) and the 404:** layout and type only.

## Phase 4: QA (about 10–12 h)

- **End-to-end** (`tests/e2e`, 18 specs): update selectors and keep the behaviour. The booking, charter, private-booking, sunset and destinations specs must pass unchanged in what they check.
- **Visual:** regenerate the baselines for public pages; keep the admin snapshots (the admin isn't redesigned).
- **Accessibility:**
  - Axe run against the baseline; no new violations allowed.
  - Check the menu and gallery for focus order, focus trap and Esc, and the steppers for keyboard use.
  - Check reduced motion.
- **Contrast:** home and photo-hero specs.
- **Real devices:** iPhone Safari (sticky bar and safe area, `backdrop-filter`) and Android Chrome.
- **Performance:**
  - Hero image sizes (AVIF with a 2x cap, per the cost plan) and island sizes (`island-size.test.ts`).
  - No layout shift from the waves or the bars.
- **SEO:** same URLs, titles, JSON-LD and sitemap. Run the 77-redirect check again.
- **Content guard:** grep the build for 2015, 203 reviews, 800+, €2,400, 4,200, Elafiti and "Transfers", and fail if any appears (`content-guard.test.ts`).

## Phase 5: rollout

- **Branches:**
  - one long-lived `feat/compact-2` branch off `main`;
  - one branch per phase, merged into it (local commits, pushed only when you say);
  - a single PR to `main` at the end, one deploy preview per phase.
- **Ship all at once.** Mixing old and new pages looks broken, so pages don't go live one by one. Ship after Phase 4, outside the busy hours of a booking day (it's off-season now, so any weekday works).
- **Fallback:** if something breaks, revert the merge commit and Netlify redeploys the previous build.

## Estimate

| Phase | Hours |
|---|---|
| 0 Decisions and reads | 2–3 (mine) + waiting on others |
| 1 Foundations | 12–15 |
| 2 Pages with boards | 40–50 (+5–6 if D4) |
| 3 Pages without boards | 12–16 |
| 4 QA | 10–12 |
| **Total** | **about 75–95 h** (phones and small tablets) |

**Desktop is out of scope (D1).** Shared components get both layouts: the Compact 2.0 look at ≤ 768 px and today's look above. That costs a little more in each component and is already in the hours above.

## First steps once you say go

1. ~~Read `hbc.css`~~ (done 7 Dec: tokens match; see Phase 0).
2. Ask Ivan about green and purple, and about D2. Send D3–D5 to the operator.
3. Make the `feat/compact-2` branch and start Phase 1 with tokens and the top bar / footer.

## Progress

**7 Dec, Phase 1 started** on the local branch `feat/compact-2` (uncommitted):
- **Tokens:** the Compact 2.0 values are in `design.css` (section "Compact 2.0"). Green and purple are marked "pending Ivan".
- **Header at ≤ 768 px:**
  - round back button, which goes to the page above (tours → All tours, destinations → All destinations, otherwise home; none on home);
  - two-line wordmark, hidden over photos until the bar turns solid;
  - round menu button, which becomes "Close menu";
  - the menu drops down as a sheet under the bar, with the page behind dimmed. The dimming is our addition: the board's sheet has none, but the page behind is inert. Tapping the dimmed page closes the menu.
  - The "Book now" button in the menu is gone. Desktop is unchanged.
- **Footer at ≤ 768 px:** wordmark, link columns that fold (checkbox, no JS), legal lines one per row. Desktop is unchanged.
- **Tests:**
  - new `tests/e2e/compact-2.spec.ts`: 12 tests, all three browsers;
  - the header, footer, home, tours, destinations and kit browser tests pass, as do the axe suite and all 755 unit tests;
  - one visual test fails, but it was already broken on main and is unrelated: `admin.spec.ts` "signed-in pages" clicks `details.a-confirm summary`, which now matches two buttons since f0fdc79.
- **For the tour-page step:** the breadcrumb repeats the back button on phones; drop it at ≤ 768 px when the tour page is rebuilt.

Next in Phase 1: the sticky bottom bar, cards (tour and destination), chips, season bar, tips list, FAQ accordion and gallery.

**10 Dec, your decisions (9 Dec) and the destination page:**
- **Decisions:** use the board's colours (green #15803d, purple for private), since they are the latest. No public seat counts: the date strip shows dates only, so D4 is closed and there's no new endpoint. **Checkout stays as it is:** the `/book/*` pages (group, private, details, review, pay, success, error) aren't restyled. Phase 3's booking item is dropped; the tour-page booking card still hands off to the existing `/book/[slug]/group` flow.
- **Tokens:** the "pending Ivan" notes are gone. Added the gallery navy (#061828) and a dark glass pill.
- **Shared pieces (phones only):**
  - `ImageGallery.vue` gets a `compact` prop: a 214 px rounded photo with a "1 / N" pill and three thumbnails, the last showing "+N". The viewer has a navy backdrop and dots instead of the thumbnail strip. Tour pages don't pass the prop yet.
  - New `TourCardCompact.astro` (board `.dd-card`) and `DestinationTileCompact.astro` (`.dc-card`).
  - `MobileActionBar` gets a `compact` variant: one full-width orange button on frosted white.
  - `DestinationHighlights`: sea-tint chips that wrap, in place of the marquee.
- **Destination detail at ≤ 768 px (board DestDetailCompactH):**
  - The name sits above the photos; the real h1 is kept for screen readers.
  - Then About, highlight chips, Location (kept: it's our content even though the board has no such section), Nearby (two tiles, only places that have a page) and numbered tips.
  - "Tours that visit X" is a sideways row of compact cards, followed by the "View tours ↓" button.
  - Breadcrumb and the at-a-glance box are hidden on phones. Desktop is unchanged.
  - "When to go" stays hidden: the months are still placeholders (`SHOW_BEST_SEASON = false`) until the operator gives them.
- **Tests:**
  - `destinations.spec.ts`: the button is renamed "View tours", and the phone D-24 test is replaced by Compact 2.0 checks plus a desktop guard.
  - `compact-2.spec.ts`: phone-width axe on three destinations, which finds nothing serious, plus the gallery viewer.
  - All 755 unit tests pass, as do the destination, kit, content and handoff browser tests in all three browsers, the axe baseline and the contrast specs.

Next: the destinations list (DestinationsCompactD), then the tour page (TourCompactD: waves hero, itinerary, booking card with dates only → the existing checkout).

### 10 Dec (later): destinations list and tour page

**Destinations list (≤768 px).** The title sits on a pale sea band with no photo, and phones don't download the photo. The category chips stick under the bar and filter the list (our categories, not the board's regions). The cards are quiet: photo, region, name, the operator's travel time and "N tours". "Not sure where to go?" sits in a pale-blue box. Desktop is unchanged.

**Tour page (≤768 px).**
- Full-bleed swipe photo hero with the name on the photo, a "1 / N" count and slow waves (they stop when the system asks for reduced motion). The top bar is clear over the photo and turns white once you scroll past it.
- Facts row, then Itinerary · About (Read more) · Included / Not included (two columns, green checks) · Good to know · the booking card · FAQ in one bordered box, with hairlines between sections. The real h1 stays.
- The booking card keeps today's content (price, children's price, next departure, the orange "Book group tour tickets" button, "Private experience" with the purple crown, the free-cancellation line) and links to the unchanged /book/[slug]/group/.
- Sticky bar: price on the left and an orange "Book now" button that hides at the booking card.

**Left out on purpose.**
- No date strip and no guest steppers in the card. The checkout takes no date or guest prefill, and the checkout stays untouched (9 Dec), so a strip would make guests pick twice. It's possible later if checkout accepts `?date=&adults=`.
- No reviews (none are ready).
- No "6 left" (decided 9 Dec).

**Also.**
- Focus is nudged clear of the sticky bars (WCAG 2.4.11).
- Phone axe covers /destinations/ and two tour pages.
- New phone and desktop guard tests are in tests/e2e/compact-2.spec.ts.
- admin-confirm-offline.spec.ts can hit its 30 s limit on a cold dev server. It passes on a rerun, and it fails the same way without these changes.

**Next:** home, About, FAQ (done below), then the pages without boards (tours list, contact, private request, legal, 404), then QA.

### 10 Dec (evening): home, About and FAQ

**Home (≤768 px).**
- A 200 px photo strip with waves and "Hello Blue Cave" on the photo. It uses the first slide's photo, which is already preloaded.
- The h1 text sits on white as eyebrow + display title. The one real h1 stays in the carousel, visually hidden on phones. The carousel doesn't rotate or load more photos there.
- Sticky All / Group / Private chips. They filter the tour row and change its title; the destinations row shows with All only.
- Under Private, tours that run both ways show their private boat price from `private.ts`, or "Private on request". Never a per-person price.
- Destinations row (100 px squares, name and tagline), then tour tiles with the title on the photo, price, fee line and a "Book" pill.
- A "Build your own" tile links to the charter form. It shows no price, since custom days are quoted.
- Kept: How it works (2×2 number tiles), reviews (when ready), the FAQ in one bordered box and the CTA box.
- Hidden on phones: the trust band, the bento and the group/private cards.
- Left out: the board's distance rows, transfers and stats (not ours).

**About (≤768 px).**
- The title on a sea band with no hero photo, then a rounded photo, the lead and the confirmed figures as number tiles. Today that's 2: years and max persons. Licence and rating appear once confirmed.
- Display section titles, the history as year pills, values as bordered two-column tiles, then the CTA box.
- Our copy throughout, not the board's founder story.

**FAQ (≤768 px).**
- A round search field, then topic chips in a sideways row that sticks under the bar.
- Each group has an icon tile and a display title over one bordered list.
- The CTA box keeps our Email us / Call us.

**Shared.**
- `CtaBand` is now the pale-blue box on phones on all three pages: orange first button, white second, no photo.
- `SeaWaves` is shared by the tour hero and the home strip.
- Compact tour cards now show the fee line (consumer-law rule C-23).
- Tests: phone tests for the three pages, and `/`, `/about/` and `/faq/` added to phone axe. The old carousel-on-phone test in home.spec.ts was replaced by one for the h1-only carousel.

### 10 Dec (late): the pages without boards

No board covers these, so they reuse the patterns of the pages that have one. Desktop is unchanged.

- **Tours list:** the destinations list's pattern.
  - The title sits on the sea band, with no hero photo.
  - The filters move into a row of white pills that sticks under the bar, using the same state and URL. The filters are destination, Group, Private, Half day, Sunset and sort.
  - Tours show as two columns of quiet cards: photo with badge, name, "duration · Group or private", price and fee line.
  - "Group or private?" and "How it works" stay, with display section titles.
- **How it works** now styles itself as 2×2 number tiles on phones (home and tours share it).
- **Contact:**
  - display title;
  - bordered contact tiles;
  - a pale-blue box for reply time and season;
  - the form in a raised card with a display heading, 48 px fields (16 px text, so iOS doesn't zoom) and an orange full-width "Send message".
  - The fields and the flow are unchanged.
- **Private request:** left as it is. It uses the checkout shell, so it matches the checkout, which stays untouched (decided 9 Dec).
- **Legal:** the three documents as a sideways pill row, a display title, and a pale-blue short-version box. The text keeps its reading size.
- **404:** display title; the two buttons side by side, orange first.
- **Tests:** a phone test for the tours list (chips sticky and filtering) and a test that contact, legal and 404 fit the phone. All of them are now in phone axe.

### 10 Dec (night): QA pass, phones

**What was checked.**
- 14 pages at 320, 390 and 768 px, at 769 px (just past the switch) and on a landscape phone (844 × 390, which gets the desktop layout by design).
- Per page: sideways overflow, elements sticking out, clipped text, tap targets, h1 count, console errors and the images downloaded per width.
- Keyboard: Tab and Shift+Tab through 6 pages, checking that focus never ends under the top bar, a sticky chip row or the booking bar.
- Duplicate ids, broken ARIA references and heading-level skips.
- Resizing from phone to desktop and back on home.
- The home filter after going back from a tour.
- JavaScript turned off.

**Clean.**
- No page scrolls sideways at any width, and there are no console errors.
- Phones download only phone images, at sensible sizes; desktop downloads none of the phone-only thumbnails.
- No duplicate ids, broken references or heading skips.
- Resizing works both ways: the slideshow starts rotating and loads its photos on desktop.

**Fixed.**
1. Tours list, destinations list and About showed no wordmark at the top of the page. The "hidden over the photo" rule applied although the compact hero has no photo on phones; at one point the logo was white on the pale band. It now shows in brand blue.
2. Home destination squares stretched to their caption's width (up to 160 px), because a flex item won't shrink below its content. They are now fixed at 100 px, with the caption cut with "…".
3. The CTA box's two buttons wrapped onto two lines each at 320 px. At ≤ 360 px they now stack.
4. Focus could hide under the sticky chip rows on home and FAQ (WCAG 2.4.11). The focus nudge moved from `MobileActionBar` to a site-wide `FocusClear.astro`. It covers the top bar, any `[data-sticky-top]` row and the booking bar, and isn't used in the checkout.
5. Without JavaScript, the tours and destinations lists showed a sticky chip row that did nothing. It is now hidden; the full list shows.
6. "All destinations" (destination page) and "See all FAQs" (tour page) were 21 px tall. They are now 44 px on phones.

**Left as is.**
- Footer links and inline links in text are under 44 px; they were already like that, and their spacing meets WCAG 2.5.8.
- Landscape phones wider than 768 px get the desktop layout, as decided.
- The home filter resets to All after going back, because it isn't kept in the URL. That's consistent and harmless.

### 14 Dec: Phase 4 QA

**Gates (all from scratch, after the fixes below).**
- Unit 755/755, `pnpm check` clean (0 errors, 0 warnings), build clean.
- End-to-end 513 passed, 0 failed, 33 skipped (Chromium + WebKit + Firefox). The skips are on purpose: the video has no file yet, and the phone axe checks run in Chromium only.
- Axe (desktop) passes against the baseline. Phone axe on 13 pages passes in `compact-2.spec.ts`.
- Visual: every contrast spec passes. The only failure is `admin.spec.ts`; see "Left as is".

**SEO: unchanged.** `main` and this branch were built and compared page by page (44 prerendered pages). Titles, descriptions, canonicals, robots, the h1 count and JSON-LD are all the same. `sitemap-0.xml`, `_redirects` and `robots.txt` are byte-identical, so the 77 redirects are as they were.

**Content guard.** `content-guard.test.ts` now also fails the build on the board's own facts: 2015, "203 reviews", 800+, €2,400 and 4,200. The check runs on the built pages only, because source comments name these on purpose. The build has none of them. "Transfers" appears only in the privacy policy's "Transfers outside the EU" heading, which is correct, so it isn't banned.

**Desktop and checkout: checked against `main`.**
- Method: full-page screenshots at 1280 and 1920 px, compared pixel by pixel. Every page keeps its height.
- The checkout (`/book/*`) and the private-charter form are pixel-identical.
- After fix 1 below, desktop pages differ only by anti-aliasing (about 0.01%). One capture artefact: the capture script shoots 390 px first and never scrolls. On `main` the phone layout had already cached the CTA band photo; on this branch phones hide that photo, so at 1280 px the lazy image hadn't loaded yet. With a scroll-through first, the photo is the same as on `main`.

**Fixed.**
1. **Desktop wordmark** read "Hello  Blue Cave". The two word spans added for the phone's two-line wordmark became flex items, so the 7 px gap replaced the space and pushed the nav right by about 3 px. The spans are now `display: contents` on desktop, and a test guards it.
2. **Phone text on photos failed contrast.** A new spec, `tests/visual/compact-2-photo-contrast.spec.ts`, measures every text element over a photo at 360 and 390 px. It covers home tour tiles, destination tiles, the tour-page hero and the count pills. The measure is worst-case (lightest pixel, text shadow ignored) and the threshold follows the text size, the same rule as the desktop heroes. Before the fix: destination subtitle 1.8:1, home tile names 2.3:1, tour hero eyebrow 1:1 on bright skies. Changes, each marked `[DEVIATE, a11y]` against the board:
   - `--color-overlay-tile-compact` is darker where the text sits (≥ .72 from 55% down).
   - New `--color-overlay-hero-compact`: the tour hero's bottom scrim, ≥ .72 up to 170 px.
   - New `--color-surface-glass-label` (.6, was .45) for the "N tours" and "1 / N" pills. WebKit's blur gave 4.1:1.
3. **Old photo-contrast specs.** `home-contrast` and `photo-hero-contrast` now measure only above 768 px. On phones those heroes and the CTA band have no photo; axe checks them.
4. **The style-dump script** (`public-styles.spec.ts`) waited forever for the desktop gallery on phones. It now waits only for islands that render a box. A `client:visible` island in a hidden container never hydrates, by design.
5. **New tests** in `compact-2.spec.ts`:
   - Tab stays inside the open menu sheet (Chromium and Firefox; Safari skips links on Tab);
   - Escape closes the sheet and returns focus to the button;
   - with reduced motion, nothing runs in a loop (the waves stop);
   - CLS < 0.1 on 7 phone pages;
   - the desktop wordmark.
6. **`admin.spec.ts` selector.** It clicked `details.a-confirm summary`, which has matched two elements since "Rebuild capacity" was added (f0fdc79). It now targets the "Delete everything" control.

**Left as is.**
- `admin.spec.ts` still fails on its baselines. The dashboard shows date-relative sample data, and the baselines are from 9 Nov. This is not Compact 2.0; refresh them when the admin next changes.
- `admin-confirm-offline.spec.ts` timed out in WebKit and Firefox while the local Playwright store held 715 bookings from earlier runs. `main` fails the same way against a copy of that store and passes with a clean one, as does this branch. Admin search slows down as the store grows. Worth a look before the booking volume gets real; it isn't caused by Compact 2.0. The old store was moved aside, not deleted.
- CSS weight: 11–23 KB more per page before compression (about 3–5 KB after), because each page carries both layouts. Images: 0.5 MB less in the build.

**Still open in Phase 4.** Real devices: iPhone Safari (sticky bar, safe area, `backdrop-filter`) and an Android phone (Chrome). This can't be done from here.

### 15 Dec: the full phone home (board MainCompactD)

Built on `feat/home-compact-full` off `main` 1fe718b. Phones only (≤ 768 px); desktop and `/book/*` are pixel-identical to `main` at 1920, 1280 and 769.

**Added from the board.**
- **Opening** (`src/components/home/HomeIntro.astro`): once per session the photo pours down behind a wave edge. "Welcome to / Hello Blue Cave / Croatia" wipes in, then holds until the first scroll, key, tap or focus. The sea then rises to the strip, the title glides onto the strip's wordmark, and the page fades in. It moves only with `transform` and `clip-path`, so CLS stays 0. It is skipped under reduced motion, for automated browsers, when the URL has a `#hash`, and above 768 px. A failure anywhere ends it.
- **Return visits** in the same session get the short arrive (veil and pour). Tour and destination links fade the page out first: the sea rises, or a white wave drops when the photo has gone. The fade is skipped for modified clicks and reduced motion.
- **Strip:** the boat photo, a three-wave sea, and the white two-line wordmark. On scroll the photo sinks (the waves rise, the depth darkens). Past 230 px, once the scroll rests, the photo folds away without moving the page; a pull at the top brings it back.
- **Chips** stick and join the bar, the bar turns white with no divider, and a chip lands the results under them.
- **Rows by distance from Split** (`src/data/home-regions.ts`): tours first, then places. Each row's time is the range of its places' own "Travel time by boat" facts, for example "~25–60 min by boat" for Blue Lagoon and Trogir. Empty rows hide under a chip. A unit test keeps every slider tour and every destination in exactly one row.
- How it works as 3 tiles, the "Build your own day" card, and the FAQ head with "All FAQs →".
- **Phones no longer download the 6 desktop carousel photos:** a `<picture>` sends a 1×1 placeholder at ≤ 768 px.

**Fixed along the way.** The chips row used to appear after load and push the rows down (CLS 0.047 on `main`). It is now shown from the first paint by a head-script class.

**Deviations.**
- "Reserve online", not "in a minute".
- Times come from the catalog, not the board's own wording.
- Left out:
  - the review stats;
  - the Transfers chip;
  - the language picker;
  - the video;
  - Glorich;
  - the board's prices and "since 2015".
- "Shared" stays "Group".

**Reviews.** Two independent adversarial reviews (code and design/a11y), with every finding fixed:
- focus no longer hides under the stuck chips;
- the opening can't lock the page;
- the opening photo is preloaded once;
- the bar's own top shade no longer greys the wordmark;
- the page doesn't show through during the pour;
- the bar stays clear while the photo sinks;
- the gutter is 16 px;
- chip tap targets are 44 px;
- the bar no longer stays joined after the chips have scrolled away;
- a mouse pull works when it starts on a card;
- the hint button's name and focus are fixed.

**Still owed.** A real-phone check of the fold on iOS Safari. It waits for the scroll to rest; momentum scrolling can't be tested here.

## 15 Dec 2026: remaining phone screens (branch feat/compact-2-phone-screens)

Boards: DestinationsCompactD, TourCompactD, DestDetailCompactH, AboutCompact, FaqsCompact. Phones only (≤ 768 px). Desktop and /book/* are pixel-identical to main.

- **Destinations list.** The region chips are the home page's regions (All, Close to Split, Brač, Hvar, Vis & Biševo, One-way south).
  - They stick under the bar.
  - Picking one shows that region and brings the list's top under the chips.
  - Each region shows its boat time, worked out from the places' own "Travel time by boat" facts (`home-regions.ts`).
  - The list ends with the "Build your own day" card (`HOME_PHONE.cta`).
  - A place without a photo gets the blue gradient and its icon.
  - An odd-sized region leads with one wide card.
  - Left out: the board's "Popular" / "Most loved" badges, which aren't backed by data.
- **Tour page.**
  - The facts row and the booking card now span the column; before, they shrank to fit.
  - The sticky bar shows "Private from €… / boat" under the group price.
- **Motion** (`PhoneMotion.astro`). Phones only, none with reduced motion, never on checkout.
  - Arrival: the tour photo pours in as a clip rather than a height change, so there is no layout shift; the destination photo and thumbnails settle in; the heading rises, then the content.
  - Content below the first screen fades up as it scrolls in.
  - Back fades to white; when the tour hero is on screen, the waves rise first.
- **About and FAQ** already matched their boards; they only get the arrival motion.
- Kept on purpose:
  - our search-worded headings;
  - "Book now";
  - the FAQ's Call button (the board has WhatsApp);
  - the full "Good to know" tiles;
  - the tour FAQ's link below the list.
- Still left out: the date strip and guest steppers, which wait for checkout prefill.
