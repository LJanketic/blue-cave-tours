/**
 * Online booking cut-off: the figure, and the sentence built from it, for the
 * booking flow, the server's error message and the cut-off checks (dates.ts).
 * Also the capacity the website sells against (src/lib/bookings/capacity.ts).
 */

import { MAX_GUESTS } from '../lib/booking';

/** Online booking (and starting payment) closes this many minutes before departure. */
export const BOOKING_CUTOFF_MINUTES = 15;

export const BOOKING_CUTOFF_NOTE = `Online booking closes ${BOOKING_CUTOFF_MINUTES} minutes before departure.`;

/*
 * PENDING OPERATOR CONFIRMATION (Q15 in docs/status-and-plan-2026-11-23.md):
 * seats per boat, boats per day, and whether a private booking takes a boat
 * away from the group departures. Until Vedro answers, these are guesses on
 * the safe side: the site sells less than the fleet may carry, never more.
 * A booking past them is refused and sent to contact us / request a quote;
 * staff can still sell more by hand (charter quotes are never refused).
 *
 * Assumed for now: private boats are separate from the group departures, so a
 * private booking never takes seats from a group departure.
 */

/**
 * Seats sold online on one group departure (tour + date + time). Same as the
 * most guests one booking may bring (MAX_GUESTS): one boat per departure.
 */
export const SEATS_PER_DEPARTURE = MAX_GUESTS;

/**
 * Tours that seat fewer than SEATS_PER_DEPARTURE: the most guests one
 * booking may bring, and the seats sold per departure. Kept here, not in the
 * catalog, so the capacity code (also bundled into the scheduled functions)
 * doesn't import the catalog. Sunset cruise: "group tour 35 eur do 12 osoba"
 * (ClickUp "Sunset tura", Mare, 25 Nov 2026).
 */
export const TOUR_MAX_GUESTS: Readonly<Record<string, number>> = { 'split-sunset-cruise': 12 };

/** Guests per departure (and per booking) on this tour. */
export function maxGuestsFor(tourSlug: string): number {
	return TOUR_MAX_GUESTS[tourSlug] ?? MAX_GUESTS;
}

/**
 * Tours whose private booking is the whole boat of one group departure, not
 * one of the day's private boats: the sunset cruise leaves at the date's
 * sunset time on its own departure, so a private sunset and its group seats
 * must block each other (PR #31 review). It takes every seat of that
 * departure and leaves the day's private boats alone.
 */
export const PRIVATE_TAKES_DEPARTURE: ReadonlySet<string> = new Set(['split-sunset-cruise']);

/**
 * Private boats per day, across all private tours and charter quotes. One is
 * the safe guess: a second private booking that day is refused online and
 * goes to a request instead.
 */
export const PRIVATE_BOATS_PER_DAY = 1;
