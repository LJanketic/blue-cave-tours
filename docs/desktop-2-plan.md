# Desktop 2.0: implementation strategy

16 Dec 2026. It builds on `docs/desktop-2-handoff.md`, which describes what the board asks for. Branch: `feat/desktop-2` off main c9c6704. Nothing is committed or pushed until the user says so.

## Goal and guard rails

Bring the four Desktop 2.0 boards to screens wider than 768 px: Home, Destinations, Destination and Tour, plus the desktop top bar on every public page. The work is done the way the board itself does it: reuse the Compact 2.0 phone markup and styles, and add the board's desktop block.

Hard rules (standing decisions):

1. **Phones (≤ 768 px) stay pixel-identical** to main. Every phone screenshot is checked against main.
2. **Checkout `/book/*`** (and the other pages under SiteLayout's `checkout` flag) stays untouched, in look and behaviour, at every width.
3. **No invented content.** Everything comes from `src/data` and `src/config`. The board's stats, prices, badges, transfers, language switch and Glorich are left out (handoff §8).
4. **URLs, data, API and forms are unchanged.** SEO stays the same: one h1 per page, titles and descriptions, JSON-LD, sitemap, redirects.
5. **Accessibility:**
   - axe passes at 1280 px and 390 px;
   - focus is visible;
   - `prefers-reduced-motion` turns every new animation off;
   - text over photos passes contrast (the existing contrast spec is extended to desktop).
6. **Tokens only.** No raw colours outside `src/styles/tokens/design.css`; `pnpm check` (tokens-check) enforces this.

## Approach

The phone screens use two patterns:

- **Separate phone markup.** Home (`.home-m`) and the destinations list (`.destinations-m`) have phone-only markup next to the old desktop markup, which phones hide. Desktop 2.0 flips this: the Compact markup shows at every width, and the old desktop-only blocks are removed from those pages.
- **Shared DOM.** The tour page and the destination page use one DOM with phone-only CSS. Desktop 2.0 adds a `min-width: 769px` block that restyles the same DOM.

Rules for moving CSS:

- **Lift and gate.** Styles that both layouts share move out of the `max-width: 768px` block into plain rules, in the same order, so phone cascade results don't change. Phone-only rules stay gated: the 56 px bar, the menu sheet, the back button, phone sizes. The desktop rules from the board go in a new `@media (min-width: 769px)` block after them.
- Where moving a rule could change what phones get, it stays gated and the desktop block repeats it. A little duplication costs less than a phone regression.
- **Tablets (769–1100 px).** The board only shows 1280. Grids collapse step by step:
  - 7 → 4 destination tiles;
  - 3 → 2 tour cards;
  - the sticky right column goes below 1024 px and the booking card drops under the content.

## Phases

### P0: desktop top bar (every non-checkout page)

`Header.astro`, desktop rules only:

- 76 px bar in the 1080 column;
- the display two-line wordmark on the left (no sailboat icon);
- links on the right, 15 px/500, 30 px apart;
- Contact moves into the desktop nav, as on the board;
- a brand-blue pill CTA, "Book now" → `/tours/`, on every page. On photo pages it turns white with brand text while over the photo.

`--site-header-height` becomes 76 px above 768 px.

Check every sticky offset that reads it: chips, the sticky aside, `scroll-margin`.

Pages with an overlay header keep the same behaviour (transparent over the photo, solid after). Each solid page keeps its solid bar.

### P1: Home

- `index.astro`:
  - show `.home-m` at every width, with the board's desktop grid (handoff §3);
  - take out the desktop-only blocks: carousel visuals, trust band, popular slider, bento, type cards, old How it works, photo CTA band;
  - keep `GuestReviews`;
  - the CTA band and FAQ use the Compact versions at every width.
- The page's one h1 stays in the hidden carousel heading. The carousel island is no longer needed for visuals, so the h1 is rendered as plain text without the Vue island, which also saves JS.
- The LCP preload moves from the carousel's first slide to the strip photo at every width.
- The opening, sink, fold and chips-join scripts run on desktop too. Every `max-width: 768px` matchMedia in the home scripts and in HomeIntro is widened to "not checkout, any width". The board plays the opening on desktop, with the desktop sizes from §3.
- `TourTileCompact` gets the desktop card sizes (420 px tall, 30 px name, Book pill).

### P2: Destinations list

- `destinations/index.astro`:
  - the Compact region list (`.destinations-m`) at every width, with the desktop head (kicker and 64 px display h1 on the sea band), not the photo hero;
  - the region grid `240px 1fr` with a sticky label;
  - the 3-up cards with 220 px photos;
  - the CTA as a band.
- The old desktop `DestinationsCatalog` grid is removed from this page.
- **Wide cards.** The board picks "Popular" Hvar Town and "Most loved" Blue Cave. Our data has no such flags, so the first card of a region with an odd number of places spans 2 × 2 on desktop. This is the same rule as the phone's `.is-wide`. No badge text is shown.

### P3: Tour page

`TourDetailView.astro` + `TourHeroCompact.astro`, desktop block:

- the Compact hero at every width: 600 px, title in the column at 76 px, counter at the right edge;
- the breadcrumb and the old gallery hidden on desktop;
- the gallery's photos are still reachable through the counter;
- the existing sticky aside restyled as the Compact booking card, with the "Book your cruise" display heading look and the current content;
- facts left-aligned;
- display section headings 26 px with hairlines;
- Good to know in 4 columns.

The current h1 moves into the hero for all widths. Phones already work this way.

### P4: Destination detail

`destinations/[slug].astro`, desktop block:

- the head (kicker and 64 px h1) on the sea band;
- the gallery as a `2fr 1fr` grid of the big photo and 3 thumbnails, opening the existing gallery dialog;
- the body grid `1fr 360px`;
- "Tours that go here" as a sticky right card with a vertical list of tours (120 px thumbnails);
- Nearby as a 2-up card grid.

Content stays ours.

### P5: Motion on desktop

`PhoneMotion.astro`: the arrival, reveal and leave work at every width, except on checkout and with reduced motion. Desktop has no Back button, so only home's leave-to-tour animation applies there.

### Deferred (needs a decision or data)

- The tour date strip and guest steppers: only once checkout accepts a prefill.
- Restyling the board-less pages (handoff §9).
- Glorich, the language switch, transfers, review stats.

## Verification

1. `pnpm check`, `pnpm build`, `pnpm test`.
2. e2e:
   - `compact-2`, `home-compact`, `home`, `destinations`, `tours`, the photo-contrast spec;
   - new desktop specs: 1280 layout, sticky offsets, chips filtering on desktop, no horizontal overflow at 769, 1024, 1280 and 1920;
   - the axe pass at 1280.
3. Pixel diff:
   - phones at 390 and 360 against main for 11 pages, which must be identical;
   - `/book/*` at 1280 and 390, identical.
4. Screenshots of the four pages at 1280 against the board, read side by side.
5. Clean-context adversarial reviews (subagents with no history): code review of the diff; design fidelity against the board; regression hunt (phones, checkout, SEO, a11y). Their findings are fixed and re-verified.

## Log

16 Dec 2026, branch `feat/desktop-2` (off main c9c6704), uncommitted.

**P0 bar and footer**
- `design.css`: `--content-max-wide: 1080px`, `--page-gutter-wide` (centres the column), and `--site-header-height: 76px` from 769 px where `#site-header` exists, so checkout keeps 62.
- `Header.astro`: a desktop block with the 76 px bar, the two-line display wordmark, links at 15/500 with gap 30, Contact shown, and the 42 px pill. Over a photo it goes white.
  - "Book now" → /tours/ on every page. D-2's Contact button and its outline style are removed.
  - New `solidWide` prop (SiteLayout passes it): overlay on phones, a solid sticky bar on desktop. The Destinations list uses it.
  - `photoOnPhone` pages (the tour page) are now clear over the hero at every width.
- `Footer.astro`: on the 1080 column from 769 px.

**P1 home** (`index.astro`, `TourTileCompact`, `HomeIntro`)
- The Compact layout shows at every width.
- Removed from the page: the carousel, TrustBand, PopularTours, bento, TypeCards, old HowItWorks, CtaBand and the desktop FAQ head.
- The h1 is now a plain `sr-only` h1 (same text), so the HeroCarousel island is gone. The LCP preload is the strip at every width.
- Desktop block per handoff §3:
  - band 64 px, chips 42 px;
  - destinations in one row;
  - tours 3-up, 420 px;
  - region rows at `1.35fr 1fr 1fr 1fr`, or equal columns when a region has more than 4 cards (Close to Split: 3 tours + 2 places; names 22 px);
  - How it works at 48 px;
  - the CTA as a horizontal band.
- Scripts: chips-scroll, sink, join, fold and the leave animation now run at every width.
- HomeIntro plays on desktop: 96 px title on the logo's line at top 150. The photo isn't scaled into the strip (a full-width cover can't map onto the strip with one uniform scale); the sea rises over it, then the layer fades.
- Tablets (769–1024): tours 2-up, region rows 3-up.

**P2 Destinations**
- `PhotoHero compactWide`: no photo at any width; the 13 px kicker and 64 px h1 on the sea band.
- The Compact region list at every width. The desktop block has:
  - the region grid `240px 1fr`, with the label sticky at top 150 and hairlines;
  - 3-up cards with 220 px photos;
  - the wide card (first of an odd count) spanning 2×2 with a 30 px display name;
  - the CTA band.
- Removed: `DestinationsCatalog` and `DestinationFilters` from the page.

**P3 Tour** (`TourDetailView`, `TourHeroCompact`)
- The Compact look moved out of the phone query (`@media all`). Only the one-column order stays phone-only.
- Desktop:
  - hero 600 px under the bar, name 76 px in the column, counter at the right edge;
  - prev/next buttons, desktop only, so every photo is reachable with a mouse (the old gallery is hidden at every width);
  - body grid `1fr 400px`, gap 80;
  - the booking card sticky at top 100 (not on short windows);
  - facts row left-aligned;
  - headings 26 px.
- **[DEVIATE]** Good to know stays 2-up, not the board's 4: our tiles are paragraphs and would be about 140 px wide.

**P4 Destination detail**
- The head (64 px) on a full-width sea band.
- `ImageGallery compact` on desktop: a `2fr 1fr` grid with a 460 px row; the thumbnails share the height (up to 3, "+N" on the third); a single photo takes the full width.
- Highlight chips at every width.
- Body grid `1fr 360px`: `.dest__main` becomes `display: contents` so "Tours that go here" (#tours) sits in column 2 as a sticky card of 120 × 120 rows, while staying last in reading order.
- Nearby 2-up at 4:3; breadcrumb hidden (its JSON-LD stays).
- Removed: the desktop TourCard grid and the "at a glance" aside (`DestinationGlance`, which held the hidden best-season row). The unit test now asserts the page shows no best season at all.
- Not built: the board's "Your own route" last item. There's no data for it on this page, so nothing was invented.

**P5 motion**
- PhoneMotion (arrival, reveal) at every width with motion allowed.
- `data-reveal-into` lets the tour page's main column reveal its sections on desktop.
- The tour hero's pour plays at every width.

**Removed 21 Dec (no importers left):** HeroCarousel, PopularTours, DestinationTile, DestinationsCatalog, DestinationFilters, `destinations-catalog-state.ts`. DestinationGlance stays, for when the operator gives the months. HERO_SLIDES, HERO_CTAS, TRUST_ITEMS, CTA_BAND and DESTINATIONS_INTRO in `marketing.ts` aren't shown anywhere now (HERO_SLIDES still has a copy test); left for a later pass.

**Checks**: `pnpm check` clean, `pnpm test` 768/768, `pnpm build` OK (with PUBLIC_SITE_URL set).

**Adversarial review (3 clean-context reviewers: code, board fidelity, QA), 16 Dec — fixed:**
- `/destinations/<slug>/` scrolled sideways at 769–1159 px (content-box + width 100%) → border-box, max-width 1160.
- Home fold on desktop couldn't be undone by wheel/keys → the fold is phones-only again; widening unfolds.
- Hidden home wordmark took focus invisibly → shown while `:focus-visible`.
- The opening overflowed short wide windows → skipped at ≥769 px with height ≤ 640.
- 1 px seam above the tour hero; tour hero taller than short windows → `max(380px, 100vh − 60px)` under 700 px tall.
- "Close to Split" (5 cards) squeezed prices → wraps three a row; tour cards misaligned by the fee note → note moved above the name on desktop.
- A lone destination card was drawn as the 2×2 bento → normal card (`is-lone`).
- Tour sections 44 px from the hairline; booking heading 24 px; "All FAQs" 36 px ghost pill; tablet destination row 3 a row; tablet tile prices on one line.
- Crown hover colour on "Private experience" was overridden by the every-width colour rule.
- **Pre-existing on main, fixed too:** the home "Group" chip left private-only tours showing (page-scoped selector couldn't match TourTileCompact's elements); HomeIntro's pending timers could re-add `hm-intro-out` after finishing.

**Follow-up, 21 Dec (`feat/desktop-2-finish`):**
- Tour page images, production build, 1280 at 1x, first load without scrolling: Blue Cave 173 KB on main, 850 KB before, 212 KB now. Two causes: every full-width slide loaded, and the hidden old gallery fetched a second copy of the first photo. The later slides now wait for the pointer, focus, a touch or a scroll (desktop only); the hidden gallery is gone from the tour page.
- Home tour grid: one card is drawn wider so the last row is always full. "Build your own" under All and Private; the first group tour under Group. The spans are counted from the catalog.
- Tour page, 769–1024 px: the name sits above the photo buttons (it ran into them at 769), and the meeting point wraps in its tile.
- Tour hero above 768 px: the shade reaches past the small line over the name, which fell under 4.5:1 on pale photos. The contrast spec for text on photos now also runs at 820 and 1280.
- `home-contrast.spec.ts` is gone (it measured the removed carousel and photo CTA band), and `/destinations/` left the photo-hero spec (no photo in its head any more).
- Second review, 21 Dec. The white nav links are at least 4.5:1 on every photo above 768 px (`nav-contrast.spec.ts`: every tour slide, home, Tours, About at 820, 1280 and 1920).
- Destination pages: the tours card is pinned only while all of it fits in the window, "Plan a private experience" is back at its foot (desktop), and tour names are whole on tablets.
- Tour photos open full screen again on desktop, from the count on the photo; no photo loads for it until then. The strip shows a focus ring, and a failed photo no longer shows its alt text.
- Windows wider than 768 and up to 480 px tall: the chips on home and Destinations scroll away, and so does the bar on Destinations.

**Verified:** phones (390, 360) byte-identical to main on 15 pages, reduced motion, with islands hydrated on both; `/book/*` identical at 390 and 1280; axe 0 violations at 1280/390 on four pages (QA reviewer); no console errors or failed requests (Chromium, WebKit).

**Final run (real Playwright config, Chromium):**
- e2e + a11y: 193 passed, 2 skipped (both already skipped on main).
- The one failure was axe on `/destinations/`: the bar's current link faded from dark text to brand blue as the script ran, and axe caught it mid-fade (4.0:1). Fixed: the link now stays brand blue in both states. Re-run: axe baseline passes, and desktop-2, compact-2 and destinations pass (55/55).
- WebKit and Firefox e2e not run.

