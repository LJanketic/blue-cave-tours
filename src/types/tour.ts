import type { PhotoRef } from '../data/tour-photos';

export type ItineraryKind = 'morning' | 'afternoon' | 'full' | 'flexible';

/**
 * A fixed daily departure. `checkIn` is when guests should be at the boat;
 * `arriveOnTime` on any of a tour's departures means guests of that tour are
 * there for the departure itself, not 15 minutes before, at whatever time a
 * private boat leaves (Blue Cave, ClickUp "Booking confirmation screen", 8 Nov
 * 2026; src/lib/arrival.ts).
 */
export type Departure = {
	time: string;
	checkIn?: string;
	label?: string;
	arriveOnTime?: true;
	/**
	 * The dates this departure runs on, as inclusive MM-DD ranges ("05-01" to
	 * "05-15"); unset means every day of the tour's season. A tour whose time
	 * moves through the year (the sunset cruise) lists one departure per time,
	 * and the booking flow and the server offer the one for the chosen date
	 * (departuresOn in src/lib/booking.ts).
	 */
	dates?: [string, string][];
};

/** One itinerary stop. `time` only where the operator gives one (C-19). */
export type ItineraryStep = {
	time?: string;
	/** Shown instead of `time` when the operator gives a window or a length of stay ("17:30–18:00", "~1.5–2 h", "+30 min"). */
	timeLabel?: string;
	label: string;
	description?: string;
	icon: string;
	/** The destination page this stop links to (/destinations/<slug>/), for internal links (W1-D). */
	destination?: string;
};

/** Filter tags (spec §9.1); they replace guessing from titles and durations. */
export type TourTag = 'sunset' | 'swim' | 'snorkel' | 'cave' | 'half-day' | 'family';

/**
 * A fee paid on top of the tour price, e.g. a cave ticket bought on-site (C-23).
 * `shortText` is the card and price-box line ("Blue Cave ticket, paid on site").
 */
export type AdditionalFee = { text: string; shortText: string; amountLabel?: string; mandatory: boolean; url?: string };

/** One season's per-person prices in euros (children 4–11; src/data/prices.ts). */
export type PriceTier = { adult: number; child: number };

/** Low- and peak-season prices; which applies depends on the tour date (seasonFor). */
export type SeasonalPrices = { low: PriceTier; peak: PriceTier };

export type AgeBands = { adult: string; child: string; infantMaxAge: number };

export type TourDetail = {
	/** URL segment and booking id */
	slug: string;
	title: string;
	tagline: string;
	/** Card + SEO description */
	shortDescription: string;
	availability: string;
	/** e.g. "Full day: 08:00 – 18:00" */
	scheduleLabel: string;
	/** Display copy, e.g. "07:05 check-in · 07:20 departure" or "Departure time confirmed at booking". */
	departure: string;
	/** Fixed daily departures the booking flow offers. Empty when the time isn't fixed yet. */
	departures: Departure[];
	/** Display copy, e.g. "Approx. 10 hours". */
	duration: string;
	/** Short card label, e.g. "10 h". */
	durationShort: string;
	/** For sorting; the shortest option for a range ("1–10 hours" → 1). */
	durationHours: number;
	returnTime: string;
	itineraryKind: ItineraryKind;
	itineraryLabel: string;
	itinerary: ItineraryStep[];
	overviewHighlights: string;
	meetingPoint: string;
	weather: string;
	importantInfo: string;
	whatToBring: string[];
	included: string[];
	notIncluded: string[];
	/**
	 * Per-person prices in euros by price season (src/config/season.ts): the
	 * tour date's season decides the price, and the booking total is computed
	 * from it (src/lib/price.ts). Null when the tour is quoted on request.
	 */
	prices: SeasonalPrices | null;
	priceUnit: 'person' | 'boat';
	/**
	 * This tour's own sailing season (inclusive MM-DD), inside the site's
	 * (src/config/season.ts); unset means the whole site season. Days outside
	 * it are closed in the calendar and refused on the server.
	 */
	season?: { start: string; end: string };
	/** Fees on top of the price; shown next to it (consumer law, C-23). */
	additionalFees: AdditionalFee[];
	groupSale?: string;
	disclaimers: string[];
	gallery: PhotoRef[];
	image: PhotoRef;
	/** Slider order on the homepage and the "Recommended" sort. */
	featured?: boolean;
	/**
	 * Which booking modes this tour offers. Drives the Group/Private labels;
	 * together with `prices` it also decides whether the tour
	 * can be booked instantly (see supportsInstantBook).
	 */
	types: ('group' | 'private')[];
	tags: TourTag[];
	/**
	 * Marketing badge. 'bestseller' only shows once BESTSELLER_EVIDENCE is set
	 * in src/config/site.ts (C-24): an unbacked "Best seller" is a misleading claim.
	 */
	badge: 'bestseller' | 'pick' | 'new' | null;
	/** Owner-supplied; unset means not stated. */
	languages?: string[];
	/** Defaults to DEFAULT_AGE_BANDS (src/data/tour-catalog.ts). */
	ageBands?: AgeBands;
	/**
	 * Slug of this tour's headline destination (see src/data/destinations.ts),
	 * for the breadcrumb and structured data. Not inferred from
	 * getDestinationsForTour's result order, which reflects declaration order
	 * in the destinations file, not relevance to this specific tour. Omit for
	 * tours with no single namesake destination (e.g. a custom/flexible route).
	 */
	primaryDestinationSlug?: string;
	/** Overrides for the search-worded headings tourHeadings() builds (src/lib/tour-display.ts). */
	seoHeadings?: { about?: string; itinerary?: string; faq?: string };
	/** The intro shows about 4 lines with "Read more" (handoff D5). */
	introCollapsible?: boolean;
	/** Further intro paragraphs after `overviewHighlights`, inside the same Read more. */
	introMore?: string[];
	/** "Good to know" extras from the operator's tour sheet (4 Nov 2026); unset hides the tile. */
	preSeasonRoute?: string;
	accessibility?: string;
	oneWayNote?: string;
	/** "Questions about the … tour" accordion (tour sheet, FAQs tab). */
	faqs?: { question: string; answer: string }[];
};
