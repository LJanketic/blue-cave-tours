# Desktop 2.0: design handoff

16 Dec 2026. Source: the shared board "Hello Blue Cave" (slug 04d03f8c…, page "Desktop 2.0", link https://claude.ai/artifact/1bUXBdz8gq6F7o3T9on2Be). This is what the board asks for, compared with what is live (main c9c6704). The plan built on it is `docs/desktop-2-plan.md`.

## 1. What Desktop 2.0 is

Desktop 2.0 has five boards:

| Board | Wrapper | Built from |
|---|---|---|
| Home | `DKW_Home` | `DK_Home` |
| Destinations | `DKW_Destinations` | `DK_Destinations` |
| Destination (Blue Cave) | `DKW_DestDetail` | `DK_DestDetail` |
| Tour (Blue Cave) | `DKW_Tour` | `DK_Tour` |
| Checkout | `DKW_Checkout` | `DK_Checkout` |

There are linked copies for each tour (4 more) and each destination (11). The `DKW_*` wrappers are a 1280 × 900 frame. Their script rewrites links so every link stays inside the Desktop 2.0 set.

**The key finding:** each `DK_*` file is the Compact 2.0 phone board's source, unchanged. One CSS block is added at the end, headed `DESKTOP (Compact 2.0 language at 1280)`. The block isn't in a media query: the boards only ever render at 1280.

So Desktop 2.0 is not a new visual world. It is the phone design laid out wider:
- the same display headings, waves, chips, cards, hairlines and booking card;
- a 1080 px column;
- grids where the phone has rows that scroll sideways;
- a sticky right-hand column on the detail pages.

What this means for us: the phone screens we shipped in PRs #32, #34 and #35 are the base. Desktop 2.0 is mostly the step "drop the `max-width: 768px` gate, then add the board's desktop block as `min-width: 769px`".

## 2. Shared desktop rules (all four pages)

- **Column.** `--dk-w: 1080px` with 40 px side padding. The content box is 1080 wide, using `box-sizing: content-box`, so it is 1160 px including padding. Full-bleed bands (photos, sea, chips background) still span the viewport.
- **Top bar** (`.ct-bar`, desktop):
  - 76 px tall, with side padding `max(40px, (100% − 1080px) / 2)`;
  - the two-line display wordmark "Hello / Blue Cave" at 22 px, line-height .9, on the left, always visible;
  - nav links on the right, 30 px apart, 15 px/500, primary colour, brand colour on hover: Tours · Destinations · About · FAQ · Contact;
  - then a pill CTA: 42 px, radius 999, brand-blue fill (`--color-text-brand`), white 600 text, label "Book a tour";
  - no back button and no menu button.
  - Over a photo (tour page), the logo and links turn white and the pill turns white with brand-coloured text. The bar goes white once the hero is scrolled past.
  - The home board's bar is the same, except the links are centred, with a language switch on the right.
- **Section headings:**
  - display face, uppercase, 26 px on detail pages, 30 px on home/list;
  - 44 px between sections;
  - `scroll-margin-top: 96px`.
- **The phone's sticky bottom bar** (`.ct-book`) is hidden on desktop. The booking card in the right column takes its place.
- **Footer.** The current footer, in the 1080 column.

## 3. Home (`DK_Home` desktop block)

Order, top to bottom:

1. **Photo strip.**
   - The full-width photo strip with three waves.
   - "Hello Blue Cave" in display type on the sea.
   - The opening plays on desktop too:
     - the photo fills the screen;
     - the title is 96 px, starting on the logo's vertical line, top 150 px, with a 15 px "Welcome to" overline;
     - the sea rises, then the title flies into the wordmark.
   - The photo is positioned at 57% 50%.
2. **Band.** Left-aligned, 44 px above it once folded:
   - eyebrow 13 px/600, letter-spacing .14em, uppercase, brand colour ("Boat tours from Split");
   - display h1 at 64 px, line-height .9 ("Begin your cruise").
3. **Chips.** Sticky. They bleed −40 px, with 20/40/16 padding and gaps of 10. Each chip is 42 px tall, 18 px side padding, 14 px text. The chips join the bar once stuck, as on phones.
4. **Destinations for you.** One full-width strip of 7 square tiles: `repeat(7, 1fr)`, gap 16, radius 14, name 15 px, description 13 px. Sections are 56 px apart, 28 px for the first; heads 30 px with a 16 px margin below.
5. **Our tours.** A 3 × 2 grid of the dark tour cards:
   - 420 px tall, radius 20;
   - name 30 px display, left/right 22, bottom 92;
   - meta 14 px at bottom 68;
   - price row: the price figure 22 px, an orange "Book" pill 42 px tall with 22 px side padding.
   - The sixth card is "Build your own" (a 44 px display title, the crown at the top right). Gap 20.
6. **Region rows.** "Close to Split", "Brač", "Hvar", "Vis & Biševo", "One-way south", each with a "• time".
   - The tour card at 1.35 fr, 380 px tall, then up to 3 place cards at 1 fr each, stretched to the tour card's height.
   - Place names 16 px, descriptions 13 px.
7. **How it works.** 3 tiles, gap 20, padding 24/24/22, radius 20. The number is 48 px display, the label 15 px.
8. **A day on the water.** A video at 21:9, radius 20, with the play button scaled 1.4.
9. **Guest reviews.** The old desktop reviews block: a summary card and 2 quotes, in a 3-column grid.
10. **"Can't pick one? Build your own day".** One horizontal band:
    - a grid of `1fr auto`, column gap 40, padding 40/48, radius 20;
    - h2 34 px; text 16 px;
    - an orange button, 54 px tall, 32 px side padding, on the right spanning 3 rows.
11. **FAQs.** A header with a ghost "All FAQs" pill, then the 4-item accordion.
12. **Footer.** Top padding 56.

## 4. Destinations (`DK_Destinations` desktop block)

- **No photo hero.** A head in the column:
  - kicker 13 px (`.dd5-k`, "Boat trips from Split");
  - display h1 at 64 px, line-height .9 ("Destinations / for you");
  - padding 44/40/20;
  - the pale sea band (`.dn-sea-only`) behind it, from −120 px, 240 px tall.
- **Region chips.** Sticky at `top: 76px`, the same bleed as on home. Each chip is 40 px tall, 18 px side padding. All · Close to Split · Brač · Hvar · Vis & Biševo · One-way south.
- **Each region section:**
  - a grid of `240px 1fr`, gap 40, padding 40 top and bottom, with a hairline above (none on the first);
  - the left column is sticky (`top: 150px`): the display name at 30 px over "• time";
  - the right column is a 3-up card grid, gaps 28 / 20.
- **Cards:**
  - a 220 px photo, radius 12;
  - the region sub-line (10 px uppercase);
  - the name at 17 px;
  - a one-line tagline;
  - "N tours ›" in brand colour.
- **Wide cards.** "Popular" Hvar Town and "Most loved" Blue Cave span 2 columns and 2 rows: a bento, with the name in 30 px display and the badge pill on the photo's top right. The text box is fixed at 84 px, so the bottom-right image ends level with the big one.
- **CTA.** "Build your own day" as the same horizontal band as on home.

## 5. Tour (`DK_Tour` desktop block)

- **Hero.**
  - Full-bleed, 600 px, behind the bar (`margin-top: −77px`).
  - Pour-in: the height grows 77 → 600 px in 1 s.
  - The photo is positioned at 50% 70%, with a top shade 200 px tall.
  - Two waves at the foot.
  - The title sits on the sea in the column, bottom 120, max-width 720: kicker 13 px, display h1 at 76 px, line-height .9.
  - The photo counter sits at the column's right edge, bottom 110.
- **Body.**
  - Grid `1fr 400px`, gap 80, padding 32 top, 88 bottom.
  - Main column: the facts row (left-aligned, gap 28), a hairline, Itinerary, a hairline, About the tour, a hairline, Included / Not included, a hairline, Good to know, Reviews, FAQs.
  - Good to know uses 4 tiles in a row.
  - Reviews: 2 cards in a grid (we have no reviews data per tour, see §8).
- **Booking card.**
  - The right column, `position: sticky; top: 100px`, spanning all rows.
  - The phone card's look: a display h2 "Book your cruise", a border, radius 16, a soft shadow, padding 24.
  - Below it: the date strip, guest steppers, the orange "Buy tickets · total" button, "Book private · from €1,200" and the free-cancellation note.
- **Calendar.** A centred 440 px dialog, not a bottom sheet.

## 6. Destination detail (`DK_DestDetail` desktop block)

- **Head.** In the column: kicker 13 px ("Vis · Biševo"), display h1 at 64 px ("Blue Cave / & Porat"), padding 36/40/26, with the sea band behind it.
- **Gallery.**
  - A grid of `2fr 1fr`, 460 px tall, gap 10, in the column.
  - The big photo is radius 20, with the counter at the bottom right.
  - Three thumbnails in the right column, radius 16. The last one says "+N".
  - Clicking any photo opens the full-screen gallery.
- **Body.**
  - Grid `1fr 360px`, gap 80, padding 28 top, 96 bottom.
  - Main column: About, a hairline, When to go (we hide it), a hairline, Highlights (chips), Nearby (a 2-up card grid at 4:3), a hairline, Insider tips.
- **"Tours that go here".**
  - The right column, sticky at `top: 100px`.
  - A card with a border, radius 20, padding 24 and a soft shadow; h2 24 px.
  - It lists its tours vertically: a 120 × 120 photo on the left, then the name, meta and price.
  - The last item is "Your own route" (the private "Add it to your own day" card).

## 7. Checkout (`DK_Checkout`)

This is a one-screen checkout that would replace our details → review → pay steps. It is **out of scope**. The user's standing decision (9 Dec) is that checkout `/book/*` stays untouched in look and behaviour.

## 8. Board content we don't use (standing rules)

All of these lose to operator data and to decisions already made (see the memory notes "no invented content" and "Compact 2.0 design"):

- **Review stats:**
  - "4.9 · 800+ reviews · 4,200+ guests · 14 tours", per-tour "4.9 · 203 reviews", star ratings;
  - the board's reviewer names and quotes.
  - Ours: the existing `REVIEWS` data and `GuestReviews` component, unchanged.
- **Language switch** (EN/HR/DE/IT/FR): we have no translations.
- **Transfers:** the chip, the transfer cards and "on request" prices.
- **Prices:** the board's €2,400 / €1,400 private prices and "€1,200 / boat" everywhere. Ours come from `src/data` and `src/config`.
- **Badges:** "Popular", "Most loved", "Best seller" / "New". We only show what our data marks: `showsBestseller`.
- **Date strip with seats left, guest steppers, total on the button.**
  - Checkout takes no prefill (`?date=&adults=`), so the tour booking card keeps today's content: price, rows, Book, private line, policy.
  - The date strip and steppers wait until checkout accepts a prefill.
- **"When to go"** stays hidden (`SHOW_BEST_SEASON = false`).
- **The board's FAQ copy, itinerary times, "since 2015", the footer company lines:** ours stay.
- **Glorich.** We keep Anton (`--font-display`) until the licence is confirmed.
- **"Book a tour".** The header pill keeps our label "Book now" (as on phones).

## 9. Pages with no desktop board

These get the new desktop bar and footer only. Their bodies keep today's desktop layout, as on phones before their boards existed:

- tours list;
- About, FAQ, Contact;
- the private request flow;
- legal;
- 404;
- booking success and error.

A later pass can restyle them with the same patterns (display headings, hairlines, sea band head).

## 10. Behaviour and motion on desktop (board)

- **Home:** the full-screen opening; the sink on scroll; the chips joining the bar; the fold; the leave animations to tour and destination pages.
- **Tour and destination:** the pour-in and arrival; the content reveal on scroll (IntersectionObserver, stagger .08 s).
- **All:** `prefers-reduced-motion` turns every animation off.
- **Not on desktop:** the back buttons. The board hides them, so there is no Back leave animation.
