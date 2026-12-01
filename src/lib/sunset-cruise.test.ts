import { beforeEach, describe, expect, it } from 'vitest';
import { getAllTours, getTourBySlug } from './tours';
import { SEASON_END, SEASON_START } from '../config/season';
import type { TourDetail } from '../types/tour';
import { departuresOn, inTourSeason } from './booking';
import { maxGuestsFor } from '../config/booking';
import { capacityError } from './bookings/capacity';
import { createPendingBooking, finalizePaidBooking, validateBookingInput, validatePrivateBookingInput, type NewBookingInput } from './bookings/service';
import { resetMemoryStore } from './bookings/store';
import { computeBookingTotal, privateLineItems } from './price';
import { privateDepartureTimes, tourPrivateLists } from '../config/private';
import { validateCharterRequest } from './charter';
import { CHARTER_ROUTES } from '../config/charter';
import { departuresOn as manifestDepartures } from './admin/manifest';
import { withinHorizon } from '../config/season';

/*
 * The Split Sunset Cruise (ClickUp "Sunset tura", Mare, 25 Nov 2026): Riva,
 * the coast to Kašjuni, a 30-minute swim, 1.5 hours; €35 a person up to 12,
 * or €500 for the boat with the Riva pick-up only; departure by her table,
 * 1 May to 15 September.
 */

const tour = getTourBySlug('split-sunset-cruise') as TourDetail;
const NOW = new Date('2027-04-01T10:00:00Z');

const group = (overrides: Partial<NewBookingInput> = {}): NewBookingInput => ({
	date: '2027-07-10',
	slot: '19:00',
	adults: 2,
	children: 0,
	infants: 0,
	firstName: 'Jane',
	lastName: 'Smith',
	email: 'jane@example.com',
	phone: '',
	notes: null,
	...overrides,
});

beforeEach(() => resetMemoryStore());

describe('Split Sunset Cruise', () => {
	it('leaves at the time Mare listed for each date', () => {
		const at = (date: string) => departuresOn(tour.departures, date).map((d) => d.time);
		expect(at('2027-05-01')).toEqual(['18:00']);
		expect(at('2027-05-15')).toEqual(['18:00']);
		expect(at('2027-05-16')).toEqual(['19:00']);
		expect(at('2027-06-20')).toEqual(['19:00']);
		expect(at('2027-07-31')).toEqual(['19:00']);
		expect(at('2027-08-01')).toEqual(['18:45']);
		expect(at('2027-08-11')).toEqual(['18:30']);
		expect(at('2027-08-21')).toEqual(['18:15']);
		expect(at('2027-09-15')).toEqual(['18:00']);
		// Outside its season it doesn't run.
		expect(at('2027-04-30')).toEqual([]);
		expect(at('2027-09-16')).toEqual([]);
	});

	it('every day of its season has exactly one departure', () => {
		for (let d = new Date('2027-05-01T12:00:00Z'); d <= new Date('2027-09-15T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
			const iso = d.toISOString().slice(0, 10);
			expect(departuresOn(tour.departures, iso), iso).toHaveLength(1);
			expect(inTourSeason(tour, iso), iso).toBe(true);
		}
		expect(inTourSeason(tour, '2027-04-30')).toBe(false);
		expect(inTourSeason(tour, '2027-10-01')).toBe(false);
	});

	it('books a group seat only at that date’s time, inside its season, up to 12 guests', () => {
		expect(validateBookingInput(tour, group(), NOW)).toBeNull();
		// 18:00 runs in May and September, not on this July date: the message says the time depends on the date.
		expect(validateBookingInput(tour, group({ slot: '18:00' }), NOW)).toBe('dated-slot');
		expect(validateBookingInput(tour, group({ slot: '20:00' }), NOW)).toBe('slot');
		expect(validateBookingInput(tour, group({ date: '2027-08-05', slot: '18:45' }), NOW)).toBeNull();
		expect(validateBookingInput(tour, group({ date: '2027-04-20', slot: '18:00' }), NOW)).toBe('tour-season');
		expect(validateBookingInput(tour, group({ date: '2027-10-01', slot: '18:00' }), NOW)).toBe('tour-season');
		expect(maxGuestsFor(tour.slug)).toBe(12);
		expect(validateBookingInput(tour, group({ adults: 12 }), NOW)).toBeNull();
		expect(validateBookingInput(tour, group({ adults: 12, infants: 1 }), NOW)).toBe('guests');
	});

	it('costs €35 a person, children too, in every season', () => {
		expect(computeBookingTotal(tour, '2027-05-10', 2, 1)).toBe(105);
		expect(computeBookingTotal(tour, '2027-08-10', 2, 1)).toBe(105);
	});

	it('sells 12 seats per departure', async () => {
		const first = await createPendingBooking(tour, group({ adults: 10 }), NOW);
		if (!first.ok) throw new Error(first.error);
		await finalizePaidBooking(first.booking.id, 'teya', 'T-1', 'https://example.test', NOW);
		const need = (adults: number) => ({ kind: 'group' as const, tourSlug: tour.slug, date: '2027-07-10', slot: '19:00', adults, children: 0, infants: 0 });
		expect(await capacityError(need(2), NOW)).toBeNull();
		expect(await capacityError(need(3), NOW)).toBe('full');
	});

	describe('one boat per departure: a private sunset and the group seats block each other (PR #31 review)', () => {
		const privately = (overrides: Partial<NewBookingInput> = {}): NewBookingInput => ({ ...group(), kind: 'private', extras: [], pickup: 'riva', ...overrides }) as NewBookingInput;
		const seats = (adults: number) => ({ kind: 'group' as const, tourSlug: tour.slug, date: '2027-07-10', slot: '19:00', adults, children: 0, infants: 0 });
		const blueCavePrivate = { kind: 'private' as const, tourSlug: 'blue-cave-hvar-5-islands', date: '2027-07-10', slot: '07:20', adults: 2, children: 0, infants: 0 };

		it('a paid private sunset takes every seat of that departure, and leaves the day tours\' private boat alone', async () => {
			const created = await createPendingBooking(tour, privately(), NOW);
			if (!created.ok) throw new Error(created.error);
			await finalizePaidBooking(created.booking.id, 'teya', 'T-P', 'https://example.test', NOW);
			expect(await capacityError(seats(1), NOW)).toBe('full');
			expect(await capacityError(blueCavePrivate, NOW)).toBeNull();
			// Another date's sunset is untouched.
			expect(await capacityError({ ...seats(12), date: '2027-07-11' }, NOW)).toBeNull();
		});

		it('one group seat sold refuses the private sunset for that departure', async () => {
			const created = await createPendingBooking(tour, group({ adults: 1 }), NOW);
			if (!created.ok) throw new Error(created.error);
			await finalizePaidBooking(created.booking.id, 'teya', 'T-G', 'https://example.test', NOW);
			const refused = await createPendingBooking(tour, privately(), NOW);
			expect(refused.ok).toBe(false);
		});
	});

	it('opens its next season for booking on the same day in the calendar and on the server (12 months before 1 May)', () => {
		// 15 March 2027: the 2027 cruise season is open; 2028's opens on 1 May 2027.
		expect(withinHorizon('2027-09-15', '2027-03-15', tour.season)).toBe(true);
		expect(withinHorizon('2028-05-10', '2027-03-15', tour.season)).toBe(false);
		expect(validateBookingInput(tour, group({ date: '2028-05-10', slot: '18:00' }), new Date('2027-03-15T10:00:00Z'))).toBe('horizon');
	});

	it('shows 12 seats per departure in the admin', () => {
		const booking = { id: 'b1', kind: 'group', tourSlug: tour.slug, tourTitle: tour.title, date: '2027-07-10', slot: '19:00', adults: 2, children: 0, infants: 0, status: 'confirmed', paymentStatus: 'paid', lastName: 'S', createdAt: '2027-06-01T00:00:00Z' } as unknown as Parameters<typeof manifestDepartures>[1][number];
		expect(manifestDepartures('2027-07-10', [booking])[0].capacity).toBe(12);
	});

	it('is not a charter route: its private boat is sold through its own flow, with its season, time and no extras', () => {
		const NOW_REQ = new Date('2027-04-01T10:00:00Z');
		const req = { route: 'split-sunset-cruise', date: '2027-07-10', time: '19:00', durationHours: 2, adults: 2, children: 0, infants: 0, firstName: 'J', lastName: 'S', email: 'j@example.com', phone: '+44 7700 900123', notes: '', honeypot: '', startedAt: NOW_REQ.getTime() - 60_000 };
		expect(CHARTER_ROUTES.some((route) => route.tourSlug === tour.slug)).toBe(false);
		expect(validateCharterRequest(req as never, NOW_REQ)).not.toBeNull();
	});

	it('offers no private times when a latest departure is before the usual one (a config error)', () => {
		expect(privateDepartureTimes('09:00', '08:00', '07:30')).toEqual([]);
	});

	it('sells the boat privately at €500, from the Riva only, with no extras, at the date’s time', () => {
		const base = { ...group(), kind: 'private' as const, extras: [] as string[], pickup: 'riva' };
		expect(validatePrivateBookingInput(tour, base, NOW)).toBeNull();
		expect(validatePrivateBookingInput(tour, { ...base, slot: '18:00' }, NOW)).toBe('slot');
		expect(validatePrivateBookingInput(tour, { ...base, pickup: 'zenta' }, NOW)).toBe('pickup');
		expect(validatePrivateBookingInput(tour, { ...base, extras: ['sup'] }, NOW)).toBe('extras');
		expect(privateLineItems(tour.slug, '2027-07-10', [], 'riva', tourPrivateLists(tour.slug))).toEqual([{ label: 'Private boat with skipper', unit: 500, qty: 1, amount: 500 }]);
	});
});

describe('tour seasons (config check, PR #31 review)', () => {
	it('lie inside the main season and run forwards, so the calendar never offers a day the server refuses', () => {
		for (const t of getAllTours().filter((x) => x.season)) {
			const season = t.season as { start: string; end: string };
			expect(season.start <= season.end, t.slug).toBe(true);
			expect(season.start >= SEASON_START, t.slug).toBe(true);
			expect(season.end <= SEASON_END, t.slug).toBe(true);
		}
	});
});

