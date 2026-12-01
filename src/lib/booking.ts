import type { Departure, TourDetail } from '../types/tour';
import { CONTACT_LIMITS, type ContactTopic } from './contact-validation';
import { TIME_RE } from './time';
import { privateTour } from '../config/private';

/** Guests per departure, enforced both client-side (GroupBookingFlow) and here. */
export const MAX_GUESTS = 14;

/** True when an MM-DD falls inside one of the inclusive ranges. */
function inRanges(monthDay: string, ranges: readonly [string, string][]): boolean {
	return ranges.some(([from, to]) => monthDay >= from && monthDay <= to);
}

/**
 * The departures that run on a date (YYYY-MM-DD): those without `dates`, and
 * those whose ranges include it. With no date yet, every departure.
 */
export function departuresOn<T extends Departure>(departures: readonly T[], isoDate: string | null | undefined): T[] {
	if (!isoDate) return [...departures];
	const monthDay = isoDate.slice(5, 10);
	return departures.filter((d) => !d.dates || inRanges(monthDay, d.dates));
}

/** True when the tour sails on that date: inside its own season, when it has one (the site season is checked separately). */
export function inTourSeason(tour: Pick<TourDetail, 'season'>, isoDate: string): boolean {
	if (!tour.season) return true;
	const monthDay = isoDate.slice(5, 10);
	return monthDay >= tour.season.start && monthDay <= tour.season.end;
}

/** Group departure (shared boat, per-person price) vs private-only charter. */
export function isGroupTour(tour: Pick<TourDetail, 'types'>): boolean {
	return tour.types.includes('group');
}

/**
 * Instant book (the group booking flow) needs a group departure with a real
 * per-person price. Private-only tours (Red Rocks, Dubrovnik) book their own
 * private step instead (offersPrivateFlow); a group tour without a price would
 * go to the contact form.
 */
export function supportsInstantBook(tour: Pick<TourDetail, 'types' | 'prices'>): boolean {
	return isGroupTour(tour) && tour.prices !== null;
}

/** Price unit next to "From …", and none when the tour is priced on request. */
export function tourPriceUnit(tour: Pick<TourDetail, 'prices' | 'priceUnit'>): string {
	if (tour.prices === null) return '';
	return tour.priceUnit === 'person' ? '/ person' : '/ boat';
}

/**
 * The chosen departure as guests should read it: "07:20 (check-in 07:05)".
 * The booking summary and the review page are where the time shows (handoff B1).
 */
export function departureLabel(departures: readonly Departure[], slot: string): string {
	if (!slot) return 'Confirmed at booking';
	const checkIn = departures.find((d) => d.time === slot)?.checkIn;
	return checkIn ? `${slot} (check-in ${checkIn})` : slot;
}

/** The contact form with the tour preselected; `topic` preselects the subject too (src/client/contact-form.ts). */
export function contactHrefForTour(tour: Pick<TourDetail, 'slug'>, topic?: ContactTopic): string {
	return `/contact/?tour=${encodeURIComponent(tour.slug)}${topic ? `&topic=${topic}` : ''}`;
}

export function groupBookHref(tour: Pick<TourDetail, 'slug'>): string {
	return `/book/${encodeURIComponent(tour.slug)}/group/`;
}

/**
 * Book the whole boat and pay now (src/config/private.ts): a private tour
 * with a boat price and a fixed departure to shift from. The other tours that
 * have the private booking step (offersPrivateFlow) use it as a quote request.
 */
export function supportsPrivateBook(tour: Pick<TourDetail, 'slug' | 'types' | 'departures'>): boolean {
	return tour.types.includes('private') && privateTour(tour.slug) !== null && tour.departures.length > 0;
}

/** Create Your Perfect Day: a custom route, planned through /private-charter/ rather than a booking step. */
export const PRIVATE_PLANNER_SLUG = 'create-perfect-day-private';

/**
 * The private booking step (/book/<slug>/private/) exists for every tour with
 * a fixed private route: the group + private tours and, since the operator's
 * tour sheet of 4 Nov 2026 (ClickUp "Tour description and Itinerary"), the
 * private-only Red Rocks and Dubrovnik tours. Pay now when supportsPrivateBook,
 * else the same flow sends a quote request. Only the custom day (Create Your
 * Perfect Day) is planned through /private-charter/.
 */
export function offersPrivateFlow(tour: Pick<TourDetail, 'slug' | 'types'>): boolean {
	return tour.types.includes('private') && tour.slug !== PRIVATE_PLANNER_SLUG;
}

export function privateBookHref(tour: Pick<TourDetail, 'slug'>): string {
	return `/book/${encodeURIComponent(tour.slug)}/private/`;
}

export type GroupBookingDetails = {
	date: string | null;
	slot: string | null;
	adults: number | null;
	children: number;
	infants: number;
	firstName: string | null;
	lastName: string | null;
	email: string | null;
	phone: string | null;
	notes: string | null;
};

function clip(value: string | null, max = 200): string | null {
	if (!value) return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	return trimmed.slice(0, max);
}

/**
 * A count above MAX_GUESTS is kept (capped at COUNT_MAX), not dropped, so
 * validation refuses it with the guest limit ('guests') instead of reading it
 * as a missing value.
 */
const COUNT_MAX = 999;

function parseCount(value: string | null): number | null {
	if (!value || !/^\d+$/.test(value)) return null;
	return Math.min(Number.parseInt(value, 10), COUNT_MAX);
}

export function parseGroupBookingParams(params: URLSearchParams): GroupBookingDetails {
	const dateRaw = clip(params.get('date'), 10);
	const date = dateRaw && parseIsoDate(dateRaw) ? dateRaw : null;
	const slotRaw = clip(params.get('slot'), 8);
	const slot = slotRaw && TIME_RE.test(slotRaw) ? slotRaw : null;
	const adults = parseCount(params.get('adults'));
	const children = parseCount(params.get('children')) ?? 0;
	const infants = parseCount(params.get('infants')) ?? 0;

	return {
		date,
		slot,
		adults,
		children,
		infants,
		firstName: clip(params.get('firstName'), 80),
		lastName: clip(params.get('lastName'), 80),
		// An address longer than the limit is refused (empty), never cut: a cut one could still look valid.
		email: (params.get('email') ?? '').trim().length > CONTACT_LIMITS.email ? '' : clip(params.get('email'), CONTACT_LIMITS.email),
		phone: clip(params.get('phone'), 40),
		notes: clip(params.get('notes'), 500),
	};
}

/** Local calendar date as YYYY-MM-DD (toISOString would use UTC and can shift the day). */
export function toIsoDate(date: Date): string {
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${date.getFullYear()}-${month}-${day}`;
}

/** YYYY-MM-DD → local midnight, or null when malformed or not a real day (e.g. 2026-02-31). */
export function parseIsoDate(iso: string): Date | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	if (!match) return null;
	const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
	return toIsoDate(date) === iso ? date : null;
}

export function formatBookingDate(iso: string): string {
	const date = parseIsoDate(iso);
	if (!date) return iso;
	return date.toLocaleDateString('en-GB', {
		weekday: 'long',
		day: 'numeric',
		month: 'short',
		year: 'numeric',
	});
}

/** Short meeting-point label for the booking pages ("Riva stand 14"). */
export function meetingPointShort(meetingPoint: string): string {
	const stand = meetingPoint.match(/stand number (\d+)/i);
	if (stand) return `Riva stand ${stand[1]}`;
	return meetingPoint.replace(/^Meet at /i, '').split('.')[0]?.trim() || meetingPoint;
}

/** "2 adults, 1 child, 1 infant" */
export function guestSummaryFromCounts(adults: number, children: number, infants = 0): string {
	const parts = [`${adults} adult${adults !== 1 ? 's' : ''}`];
	if (children > 0) parts.push(`${children} child${children !== 1 ? 'ren' : ''}`);
	if (infants > 0) parts.push(`${infants} infant${infants !== 1 ? 's' : ''}`);
	return parts.join(', ');
}

/** Seats a booking takes: infants are free but sit on the boat too (D-9). */
export function seatCount(guests: { adults: number; children: number; infants?: number }): number {
	return guests.adults + guests.children + (guests.infants ?? 0);
}
