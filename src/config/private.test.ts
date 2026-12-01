import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tours } from '../data/tour-catalog';
import { ALL_PRIVATE_LISTS, tourPrivateLists, DEFAULT_PICKUP_ID, OTHER_PICKUP_ID, OTHER_PICKUP_MAX, PRIVATE_EXTRAS, PRIVATE_PICKUPS, PRIVATE_TOURS, privateDepartureTimes, privatePickup, privateTour, privateWindow, sellablePrivateLists, unconfirmedPrivateValues } from './private';
import { CHARTER_ROUTES } from './charter';
import { charterUrl } from './routes';
import { offersPrivateFlow, supportsPrivateBook } from '../lib/booking';

describe('privateDepartureTimes', () => {
	it('starts at the earliest when it is before the tour time, and keeps the tour time and the latest (Mare, 25 Nov 2026)', () => {
		expect(privateDepartureTimes('09:00', '11:00', '07:30')).toEqual(['07:30', '07:45', '08:00', '08:15', '08:30', '08:45', '09:00', '09:15', '09:30', '09:45', '10:00', '10:15', '10:30', '10:45', '11:00']);
		// The earliest is after Blue Cave's 07:20, so its own time stays the first.
		expect(privateDepartureTimes('07:20', '10:00', '07:30')[0]).toBe('07:20');
		expect(privateDepartureTimes('09:30', '09:30', '07:30')).toEqual(['07:30', '07:45', '08:00', '08:15', '08:30', '08:45', '09:00', '09:15', '09:30']);
		expect(privateDepartureTimes('09:30', '10:00', '7:30')).toEqual([]);
	});

	it('uses the operator windows of 25 Nov 2026 for every private tour', () => {
		const window = (slug: string) => [PRIVATE_TOURS[slug]?.earliestDeparture, PRIVATE_TOURS[slug]?.latestDeparture];
		expect(window('blue-cave-hvar-5-islands')).toEqual(['07:30', '10:00']);
		expect(window('golden-horn-brac-hvar')).toEqual(['07:30', '11:00']);
		expect(window('blue-lagoon-morning')).toEqual(['07:30', '09:30']);
		expect(window('blue-lagoon-afternoon')).toEqual([undefined, '15:00']);
		expect(window('dubrovnik-one-way')).toEqual(['07:30', '10:00']);
	});

	it('is just the tour departure while no latest departure is set', () => {
		expect(privateDepartureTimes('07:20')).toEqual(['07:20']);
		expect(privateDepartureTimes('7:20')).toEqual([]);
	});

	// Explicit arguments: the operator hasn't given any latest departure yet (src/config/private.ts).
	it('steps 15 minutes from the tour departure up to the latest', () => {
		expect(privateDepartureTimes('09:30', '10:30')).toEqual(['09:30', '09:45', '10:00', '10:15', '10:30']);
	});

	it('always offers the latest departure, even off the 15-minute grid', () => {
		expect(privateDepartureTimes('07:20', '08:30')).toEqual(['07:20', '07:35', '07:50', '08:05', '08:20', '08:30']);
	});

	it('is just the departure when it already is the latest', () => {
		expect(privateDepartureTimes('14:30', '14:30')).toEqual(['14:30']);
	});

	it('is empty for malformed times or a latest before the first', () => {
		expect(privateDepartureTimes('9:30', '10:30')).toEqual([]);
		expect(privateDepartureTimes('09:30', '24:00')).toEqual([]);
		expect(privateDepartureTimes('10:30', '09:30')).toEqual([]);
	});
});

describe('PRIVATE_TOURS', () => {
	it('only lists live private tours with a fixed departure, a charter route, and any latest departure after it', () => {
		for (const [slug, config] of Object.entries(PRIVATE_TOURS)) {
			const tour = tours.find((t) => t.slug === slug);
			expect(tour, slug).toBeDefined();
			expect(tour?.types, slug).toContain('private');
			const first = tour?.departures[0]?.time ?? '';
			expect(first, slug).not.toBe('');
			if (config.latestDeparture !== undefined) expect(config.latestDeparture >= first, slug).toBe(true);
			expect(config.boat.low, slug).toBeLessThanOrEqual(config.boat.peak);
			// A pick-up off the list is sent as a charter request on this tour's route. The sunset cruise has
			// none: its price is confirmed and its only pick-up is the Riva, so it never sends a request.
			if (slug === 'split-sunset-cruise') {
				expect(config.confirmed && config.pickups?.join() === 'riva', slug).toBe(true);
				continue;
			}
			expect(CHARTER_ROUTES.some((r) => r.tourSlug === slug || r.aliases?.includes(slug)), slug).toBe(true);
		}
	});

	it('sells every fixed-route private tour at €1,200 a boat (Mare, 8 Nov), in the 25 Nov departure windows', () => {
		// Mare's "od €1,200" is a floor, not a confirmed price: demo only.
		const boat = { low: 1200, peak: 1200 };
		const confirmed = false;
		const earliestDeparture = '07:30';
		expect(PRIVATE_TOURS).toEqual({
			'blue-cave-hvar-5-islands': { boat, earliestDeparture, latestDeparture: '10:00', confirmed },
			'golden-horn-brac-hvar': { boat, earliestDeparture, latestDeparture: '11:00', confirmed },
			// Not in the 25 Nov list: Mare's 8 Nov 11:00.
			'hvar-red-rocks-pakleni': { boat, earliestDeparture, latestDeparture: '11:00', confirmed },
			'blue-lagoon-morning': { boat, earliestDeparture, latestDeparture: '09:30', confirmed },
			'blue-lagoon-afternoon': { boat, latestDeparture: '15:00', confirmed },
			'dubrovnik-one-way': { boat, earliestDeparture, latestDeparture: '10:00', confirmed },
			// ClickUp "Sunset tura" (Mare, 25 Nov 2026): €500, the Riva only, no extras: an operator price, so confirmed.
			'split-sunset-cruise': { boat: { low: 500, peak: 500 }, extras: [], pickups: ['riva'], confirmed: true },
		});
	});

	it('leaves the custom day on request (a quote, not pay now)', () => {
		expect(privateTour('create-perfect-day-private')).toBeNull();
		// Not fooled by Object.prototype.
		expect(privateTour('constructor')).toBeNull();
	});
});

describe('the private booking step', () => {
	it('is offered on every tour with a fixed private route, and every one of them pays now', () => {
		const offered = tours.filter(offersPrivateFlow).map((t) => t.slug).sort();
		expect(offered).toEqual(['blue-cave-hvar-5-islands', 'blue-lagoon-afternoon', 'blue-lagoon-morning', 'dubrovnik-one-way', 'golden-horn-brac-hvar', 'hvar-red-rocks-pakleni', 'split-sunset-cruise']);
		expect(tours.filter(supportsPrivateBook).map((t) => t.slug).sort()).toEqual(offered);
		// Pay now is a subset of the step.
		for (const tour of tours.filter(supportsPrivateBook)) expect(offersPrivateFlow(tour), tour.slug).toBe(true);
	});

	it('is not offered on group-only tours or the custom day', () => {
		expect(offersPrivateFlow({ slug: 'x', types: ['group'] })).toBe(false);
		expect(offersPrivateFlow(tours.find((t) => t.slug === 'create-perfect-day-private')!)).toBe(false);
	});

	it('can send a quote request on every tour that offers it: each has a charter route', () => {
		// Not the sunset cruise: always pay-now (confirmed €500, Riva only), so it never sends a request.
		for (const tour of tours.filter(offersPrivateFlow).filter((t) => t.slug !== 'split-sunset-cruise')) {
			expect(CHARTER_ROUTES.some((r) => r.tourSlug === tour.slug || r.aliases?.includes(tour.slug)), tour.slug).toBe(true);
		}
	});
});

describe('extras and pick-ups', () => {
	it('have unique ids and whole-euro prices', () => {
		for (const list of [PRIVATE_EXTRAS, PRIVATE_PICKUPS]) {
			expect(new Set(list.map((item) => item.id)).size).toBe(list.length);
			for (const item of list) expect(Number.isInteger(item.price) && item.price >= 0, item.id).toBe(true);
		}
	});

	it('sells the extras from ClickUp "Extras for private" (6 Nov 2026) at the design prices', () => {
		expect(PRIVATE_EXTRAS.map((x) => [x.label, x.price])).toEqual([
			['Champagne welcome', 40],
			['SUP', 35],
			['Seabob', 150],
		]);
	});

	it('lists the pick-ups from ClickUp "Pick up point za private" (6 Nov 2026) in order, Riva first and free', () => {
		expect(PRIVATE_PICKUPS.map((p) => [p.label, p.price])).toEqual([
			['Riva Waterfront (Stand 14), Split', 0],
			['Zenta Marina, Split', 30],
			['Radisson Blu Hotel, Split', 40],
			['Le Méridien Lav Hotel, Podstrana', 60],
			['Hotel San Antonio, Podstrana', 60],
			['Old Town Waterfront, Trogir', 80],
			['Stomorska Waterfront, Šolta Island', 100],
			['Sutivan Waterfront, Brač Island', 100],
			['Milna Marina, Brač Island', 120],
			['Hvar Town Waterfront, Hvar Island', 150],
		]);
		expect(PRIVATE_PICKUPS[0].id).toBe(DEFAULT_PICKUP_ID);
		// A listed spot is sent by name on a quote request, which caps the place at OTHER_PICKUP_MAX.
		for (const p of PRIVATE_PICKUPS) expect(p.label.length, p.id).toBeLessThanOrEqual(OTHER_PICKUP_MAX);
	});

	it('meet at the Riva for free by default, and never price the "other" sentinel', () => {
		expect(privatePickup(DEFAULT_PICKUP_ID)?.price).toBe(0);
		expect(privatePickup(OTHER_PICKUP_ID)).toBeNull();
		expect(PRIVATE_PICKUPS.some((p) => p.id === OTHER_PICKUP_ID)).toBe(false);
	});
});

// No invented content (W1-B): a placeholder may be sold in the demo, never for real money.
describe('placeholder safety', () => {
	it('sells everything in demo mode, so the showcase is unchanged', () => {
		expect(sellablePrivateLists(ALL_PRIVATE_LISTS, 'demo')).toBe(ALL_PRIVATE_LISTS);
	});

	it('sells only confirmed values once payments are live', () => {
		const live = sellablePrivateLists(ALL_PRIVATE_LISTS, 'live');
		for (const tour of Object.values(live.tours)) expect(tour.confirmed).toBe(true);
		for (const item of [...live.extras, ...live.pickups]) expect(item.confirmed, item.id).toBe(true);
	});

	it('keeps the free Riva meeting point live, so a live private request still has a pick-up', () => {
		expect(sellablePrivateLists(ALL_PRIVATE_LISTS, 'live').pickups.map((p) => p.id)).toContain(DEFAULT_PICKUP_ID);
	});

	it('treats the €1,200 boat and champagne as placeholders; the pick-up fees are confirmed (Luka, 6 and 29 Nov 2026)', () => {
		const open = unconfirmedPrivateValues();
		// Every €1,200 boat; the Sunset Cruise's €500 is the operator's own.
		expect(open.filter((v) => v.startsWith('boat price:'))).toHaveLength(Object.keys(ALL_PRIVATE_LISTS.tours).length - 1);
		expect(open).not.toContain('boat price: split-sunset-cruise');
		expect(open).toContain('extra: Champagne welcome');
		expect(open.filter((v) => v.startsWith('pick-up:'))).toEqual([]);
		// Live mode sells every pick-up point and drops only champagne.
		const live = sellablePrivateLists(ALL_PRIVATE_LISTS, 'live');
		expect(live.pickups).toHaveLength(ALL_PRIVATE_LISTS.pickups.length);
		expect(live.extras.map((x) => x.id)).toEqual(['sup', 'seabob']);
	});

	it('sells the Sunset Cruise with the Riva pick-up only and no extras (tourPrivateLists)', () => {
		const own = tourPrivateLists('split-sunset-cruise');
		expect(own.pickups.map((p) => p.id)).toEqual(['riva']);
		expect(own.extras).toEqual([]);
		// Other tours keep every extra and pick-up.
		expect(tourPrivateLists('blue-cave-hvar-5-islands').pickups).toHaveLength(ALL_PRIVATE_LISTS.pickups.length);
		// Live: still sold, at €500.
		expect(privateTour('split-sunset-cruise', sellablePrivateLists(ALL_PRIVATE_LISTS, 'live'))?.boat).toEqual({ low: 500, peak: 500 });
	});

	it('turns an unconfirmed tour into a quote request when live', () => {
		const live = sellablePrivateLists(ALL_PRIVATE_LISTS, 'live');
		expect(privateTour('blue-cave-hvar-5-islands', live)).toBeNull();
	});
});

// /book/<slug>/private/ is a real page for every group + private tour (pay now or a
// quote request). Private-only tours redirect it to the charter request; a rule for a
// tour that has the page would never fire (Netlify serves the page), so the two lists are kept apart.
describe('public/_redirects: private booking steps', () => {
	const rules = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8')
		.split('\n')
		.filter((line) => line.trim() && !line.trim().startsWith('#'))
		.map((line) => line.trim().split(/\s+/));
	const redirected = new Map(rules.flatMap(([from, to, status]) => {
		const slug = from.match(/^\/book\/([^/]+)\/private\/?$/)?.[1];
		return slug ? [[slug, { to, status }] as const] : [];
	}));

	it('redirects exactly the private tours with no private booking step, to their charter request', () => {
		const onRequest = tours.filter((t) => t.types.includes('private') && !offersPrivateFlow(t)).map((t) => t.slug).sort();
		expect([...redirected.keys()].sort()).toEqual(onRequest);
		for (const [slug, rule] of redirected) expect(rule, slug).toEqual({ to: charterUrl(slug), status: '301' });
	});

	it('never redirects a tour with a private booking step, and has no catch-all rule', () => {
		for (const slug of Object.keys(PRIVATE_TOURS)) expect(redirected.has(slug), slug).toBe(false);
		for (const tour of tours.filter(offersPrivateFlow)) expect(redirected.has(tour.slug), tour.slug).toBe(false);
		expect(rules.some(([from]) => from.startsWith('/book/:'))).toBe(false);
	});
});

describe('departure windows (PR #31 review)', () => {
	it('gives Blue Cave its own 07:20, then quarter hours from the 07:30 earliest pick-up to 10:00', () => {
		const { earliest, latest } = privateWindow('blue-cave-hvar-5-islands');
		expect(privateDepartureTimes('07:20', latest, earliest)).toEqual(['07:20', '07:30', '07:45', '08:00', '08:15', '08:30', '08:45', '09:00', '09:15', '09:30', '09:45', '10:00']);
	});

	it('keeps every window in live mode, when the placeholder-priced tours fall back to a quote request', () => {
		const live = sellablePrivateLists(ALL_PRIVATE_LISTS, 'live');
		expect(live.tours['golden-horn-brac-hvar']).toBeUndefined();
		expect(privateWindow('golden-horn-brac-hvar')).toEqual({ earliest: '07:30', latest: '11:00' });
		expect(privateWindow('dubrovnik-one-way')).toEqual({ earliest: '07:30', latest: '10:00' });
	});
});

