import { PAYMENTS_MODE, type PaymentsMode } from './payments';
import type { SeasonAmount } from './season';
import { TIME_RE, toMinutes, toTime } from '../lib/time';

/*
 * Private experience, paid on the site (operator doc "Booking tipovi i
 * otvorene stavke", 22 Oct 2026): the whole boat at one price per tour and
 * price season, plus priced extras and a pick-up point. No catalog import,
 * so the booking island can use this.
 *
 * Being in PRIVATE_TOURS is what makes a tour "book private and pay now":
 * since 8 Nov 2026 that is every fixed-route tour (Mare's placeholder price
 * below). A tour taken out of this list falls back to the same private step
 * (/book/<slug>/private/, offersPrivateFlow in src/lib/booking.ts) as a quote
 * request; Create Your Perfect Day is always a request at /private-charter/.
 * Adding a tour, an extra or a pick-up point is a change to this file only.
 */

export type PrivateTour = {
	/** The whole boat, with skipper, in euros per price season (seasonFor). */
	boat: SeasonAmount;
	/**
	 * The latest the guest may move the departure to, "HH:MM", in 15-minute
	 * steps from the tour's own departure. Without it the boat leaves at the
	 * tour's usual time only.
	 */
	latestDeparture?: string;
	/**
	 * The earliest the guest may move the departure to, "HH:MM", when it's
	 * before the tour's own departure. Without it the choice starts at the
	 * tour's own time.
	 */
	earliestDeparture?: string;
	/** The only extras (ids) sold with this tour; unset means every extra. */
	extras?: string[];
	/** The only pick-up points (ids) offered with this tour; unset means every point. */
	pickups?: string[];
	/**
	 * True only when the operator has confirmed the boat price in writing.
	 * Unconfirmed tours are still sold in the demo, but once PAYMENTS_MODE is
	 * live they drop out of the sellable list and fall back to a quote request
	 * (sellablePrivateLists), so a placeholder can never take real money.
	 */
	confirmed: boolean;
};

/**
 * Mare, 8 Nov 2026: every private tour is €1,200 a boat for now, until Vedro
 * confirms the price list. This replaces the doc's Blue Cave €1,500 low /
 * €2,000 peak.
 *
 * Departure windows: ClickUp "Private ture koje su predefinirane" (Mare, 25
 * Nov 2026): the earliest pick-up is 07:30, and the latest is Blue Cave 10:00,
 * Zlatni Rat 11:00, Blue Lagoon morning 09:30, Blue Lagoon afternoon 15:00 and
 * Dubrovnik 10:00. Red Rocks isn't listed, so it keeps Mare's 8 Nov 11:00.
 * The guest picks in 15-minute steps; the tour's own time stays the default.
 */
const PRIVATE_BOAT_PRICE = 1200;
const PRIVATE_EARLIEST_DEPARTURE = '07:30';
const boat = { low: PRIVATE_BOAT_PRICE, peak: PRIVATE_BOAT_PRICE };
// Mare's "od €1,200" is a floor until Vedro's price list (Q14), not a price.
const confirmed = false;
const early = PRIVATE_EARLIEST_DEPARTURE;

const ALL_PRIVATE_TOURS: Readonly<Record<string, PrivateTour>> = {
	'blue-cave-hvar-5-islands': { boat, earliestDeparture: early, latestDeparture: '10:00', confirmed },
	'golden-horn-brac-hvar': { boat, earliestDeparture: early, latestDeparture: '11:00', confirmed },
	'hvar-red-rocks-pakleni': { boat, earliestDeparture: early, latestDeparture: '11:00', confirmed },
	'blue-lagoon-morning': { boat, earliestDeparture: early, latestDeparture: '09:30', confirmed },
	'blue-lagoon-afternoon': { boat, latestDeparture: '15:00', confirmed },
	'dubrovnik-one-way': { boat, earliestDeparture: early, latestDeparture: '10:00', confirmed },
	// ClickUp "Sunset tura" (Mare, 25 Nov 2026): private €500, "pick up point uvik isti - riva". No extras were
	// named, so none are offered. The time is the date's sunset departure, not shifted.
	'split-sunset-cruise': { boat: { low: 500, peak: 500 }, extras: [], pickups: ['riva'], confirmed: true },
};

/** `confirmed`: the operator gave this price (see PrivateTour.confirmed). */
export type PrivateExtra = { id: string; label: string; desc: string; price: number; icon?: string; confirmed: boolean };

/**
 * Extras the guest can add and pay for, per booking (not per guest).
 * ClickUp "Extras for private" (6 Nov 2026): SUP and Seabob with their prices,
 * keep champagne, drop the rest. The champagne price and all three
 * descriptions are from Ivan's design ("05 Private experience"), which the
 * task follows, so champagne is unconfirmed (Q3). With an empty list the flow
 * shows no extras and the server refuses any.
 */
const ALL_PRIVATE_EXTRAS: readonly PrivateExtra[] = [
	{ id: 'champagne', label: 'Champagne welcome', desc: 'Chilled on ice, ready when you board', price: 40, icon: 'glass-full', confirmed: false },
	{ id: 'sup', label: 'SUP', desc: 'Stand-up paddleboard, ready to use at any stop', price: 35, icon: 'swimming', confirmed: true },
	{ id: 'seabob', label: 'Seabob', desc: 'Underwater sea scooter for extra fun at sea', price: 150, icon: 'ripple', confirmed: true },
];

/** `confirmed`: the operator gave this fee (see PrivateTour.confirmed). */
export type PrivatePickup = { id: string; label: string; price: number; desc?: string; icon?: string; confirmed: boolean };

/** The meeting point, at no charge: chosen unless the guest picks another. */
export const DEFAULT_PICKUP_ID = 'riva';

/** Any other place: not priced, so the booking becomes a request (the quote flow). */
export const OTHER_PICKUP_ID = 'other';

/**
 * Pick-up points the guest can book and pay for straight away; anywhere else
 * is a request (OTHER_PICKUP_ID). A priced one becomes a line item.
 * ClickUp "Pick up point za private" (6 Nov 2026) lists these ten, in this
 * order; labels, prices and descriptions are from Ivan's design ("05 Private
 * experience", his task comment of 6 Nov). Ivan called the fees placeholders;
 * on 6 Nov Luka ruled "the fees are written down, so treat them as
 * confirmed", and on 29 Nov asked to follow the recommendations, which were
 * to flip them if that answer stands. So they're sold live too.
 * The "Other pickup location" option lives in PrivateBookingFlow.vue.
 */
const ALL_PRIVATE_PICKUPS: readonly PrivatePickup[] = [
	{ id: DEFAULT_PICKUP_ID, label: 'Riva Waterfront (Stand 14), Split', price: 0, desc: 'Our main meeting point, in front of Diocletian’s Palace', icon: 'anchor', confirmed: true },
	{ id: 'zenta', label: 'Zenta Marina, Split', price: 30, desc: 'Marina east of the city centre', icon: 'sailboat', confirmed: true },
	{ id: 'radisson', label: 'Radisson Blu Hotel, Split', price: 40, desc: 'Hotel waterfront, east Split', icon: 'building', confirmed: true },
	{ id: 'le-meridien', label: 'Le Méridien Lav Hotel, Podstrana', price: 60, desc: 'Hotel waterfront, just south of Split', icon: 'building', confirmed: true },
	{ id: 'san-antonio', label: 'Hotel San Antonio, Podstrana', price: 60, desc: 'Hotel waterfront, just south of Split', icon: 'building', confirmed: true },
	{ id: 'trogir', label: 'Old Town Waterfront, Trogir', price: 80, desc: 'Riva promenade, opposite the old town bridge', icon: 'building-castle', confirmed: true },
	{ id: 'stomorska', label: 'Stomorska Waterfront, Šolta Island', price: 100, desc: 'Village harbour on Šolta', icon: 'sailboat', confirmed: true },
	{ id: 'sutivan', label: 'Sutivan Waterfront, Brač Island', price: 100, desc: 'Village waterfront on Brač’s north coast', icon: 'sailboat', confirmed: true },
	{ id: 'milna', label: 'Milna Marina, Brač Island', price: 120, desc: 'Marina on Brač’s west coast', icon: 'sailboat', confirmed: true },
	{ id: 'hvar', label: 'Hvar Town Waterfront, Hvar Island', price: 150, desc: 'Main harbour in Hvar Town', icon: 'anchor', confirmed: true },
];

/** Longest pick-up location a guest can type for "Other pickup location". */
export const OTHER_PICKUP_MAX = 120;

/** Step between the departure times a guest can choose. */
export const PRIVATE_TIME_STEP_MINUTES = 15;

/**
 * The lists the site sells from. The lookups below take them as an optional
 * last argument, defaulting to these; only tests pass others (fixtures), so
 * no made-up tour, extra or price lives in this file.
 */
export type PrivateLists = {
	tours: Readonly<Record<string, PrivateTour>>;
	extras: readonly PrivateExtra[];
	pickups: readonly PrivatePickup[];
};

/** Everything in this file, confirmed or not. For tests and the admin's placeholder list only. */
export const ALL_PRIVATE_LISTS: PrivateLists = { tours: ALL_PRIVATE_TOURS, extras: ALL_PRIVATE_EXTRAS, pickups: ALL_PRIVATE_PICKUPS };

/**
 * What the site may sell. In demo mode, everything (no money moves). Live,
 * only values the operator confirmed: an unconfirmed boat price turns that
 * tour into a quote request (supportsPrivateBook is false), an unconfirmed
 * extra isn't offered, and an unconfirmed pick-up leaves "Other pickup
 * location", which is a request too.
 */
export function sellablePrivateLists(all: PrivateLists, mode: PaymentsMode): PrivateLists {
	if (mode !== 'live') return all;
	return {
		tours: Object.fromEntries(Object.entries(all.tours).filter(([, tour]) => tour.confirmed)),
		extras: all.extras.filter((extra) => extra.confirmed),
		pickups: all.pickups.filter((pickup) => pickup.confirmed),
	};
}

/** Labels of the placeholder values (unconfirmed), for the admin and the go-live checklist. */
export function unconfirmedPrivateValues(all: PrivateLists = ALL_PRIVATE_LISTS): string[] {
	return [
		...Object.entries(all.tours).filter(([, t]) => !t.confirmed).map(([slug]) => `boat price: ${slug}`),
		...all.extras.filter((x) => !x.confirmed).map((x) => `extra: ${x.label}`),
		...all.pickups.filter((p) => !p.confirmed).map((p) => `pick-up: ${p.label}`),
	];
}

export const PRIVATE_LISTS: PrivateLists = sellablePrivateLists(ALL_PRIVATE_LISTS, PAYMENTS_MODE);
export const PRIVATE_TOURS = PRIVATE_LISTS.tours;
export const PRIVATE_EXTRAS = PRIVATE_LISTS.extras;
export const PRIVATE_PICKUPS = PRIVATE_LISTS.pickups;

/**
 * The lists one tour sells from: its own extras and pick-ups when its config
 * limits them (the sunset cruise: Riva only, no extras), otherwise all of them.
 */
export function tourPrivateLists(slug: string, lists: PrivateLists = PRIVATE_LISTS): PrivateLists {
	const tour = Object.hasOwn(lists.tours, slug) ? lists.tours[slug] : undefined;
	if (!tour) return lists;
	return {
		tours: lists.tours,
		extras: tour.extras ? lists.extras.filter((extra) => tour.extras?.includes(extra.id)) : lists.extras,
		pickups: tour.pickups ? lists.pickups.filter((pickup) => tour.pickups?.includes(pickup.id)) : lists.pickups,
	};
}

export function privateTour(slug: string, lists: PrivateLists = PRIVATE_LISTS): PrivateTour | null {
	return Object.hasOwn(lists.tours, slug) ? lists.tours[slug] : null;
}

export function privateExtra(id: string, lists: PrivateLists = PRIVATE_LISTS): PrivateExtra | null {
	return lists.extras.find((extra) => extra.id === id) ?? null;
}

/** A listed pick-up point; null for the 'other' sentinel and anything unknown. */
export function privatePickup(id: string, lists: PrivateLists = PRIVATE_LISTS): PrivatePickup | null {
	return lists.pickups.find((pickup) => pickup.id === id) ?? null;
}


/**
 * A tour's private departure window (earliest pick-up, latest departure). Time
 * facts, not prices: read from every tour, sold or not, so a tour that falls
 * back to a quote request in live mode keeps its window (PR #31 review).
 */
export function privateWindow(slug: string): { earliest?: string; latest?: string } {
	const config = ALL_PRIVATE_TOURS[slug];
	return { earliest: config?.earliestDeparture, latest: config?.latestDeparture };
}

/**
 * The departure times a private boat can leave at: every 15 minutes from the
 * earliest pick-up (or from the tour's own departure when no earliest is set)
 * to the latest, plus the tour's own time and the latest when they're off the
 * grid. The grid runs from the earliest pick-up (07:30, 07:45 …), so a tour
 * whose own time is earlier (Blue Cave, 07:20) keeps that one time and then
 * the quarter hours from 07:30 (PR #31 review; whether a private Blue Cave may
 * still leave at 07:20 is open with Mare). With no latest and no earliest,
 * just the tour's own departure. Empty when a time is malformed or the latest
 * is before the tour's own time.
 */
export function privateDepartureTimes(defaultSlot: string, latest?: string, earliest?: string): string[] {
	if (!TIME_RE.test(defaultSlot)) return [];
	if (earliest !== undefined && !TIME_RE.test(earliest)) return [];
	if (latest !== undefined && !TIME_RE.test(latest)) return [];
	// A latest before the tour's own time is a config error: offer nothing rather than times past it (W2-E review).
	if (latest !== undefined && latest < defaultSlot) return [];
	const start = earliest ?? defaultSlot;
	const end = latest ?? defaultSlot;
	const times = new Set<string>([defaultSlot, end]);
	for (let t = toMinutes(start); t <= toMinutes(end); t += PRIVATE_TIME_STEP_MINUTES) times.add(toTime(t));
	return [...times].sort();
}
