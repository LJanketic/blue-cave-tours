import { describe, expect, it } from 'vitest';
import { HOME_REGIONS, TRAVEL_TIME_LABEL, parseTravelTime, travelTimeRange } from './home-regions';
import { getAllDestinations } from '../lib/destinations';
import { getSliderTours } from '../lib/tours';

describe('home regions (Compact 2.0 phone rows)', () => {
	it('puts every home tour in exactly one region', () => {
		const listed = HOME_REGIONS.flatMap((r) => r.tours);
		expect(new Set(listed).size).toBe(listed.length);
		expect([...listed].sort()).toEqual(getSliderTours().map((t) => t.slug).sort());
	});

	it('puts every destination in exactly one region', () => {
		const listed = HOME_REGIONS.flatMap((r) => r.destinations);
		expect(new Set(listed).size).toBe(listed.length);
		expect([...listed].sort()).toEqual(getAllDestinations().map((d) => d.slug).sort());
	});

	it('gives every travel row a time that covers each of its places', () => {
		for (const region of HOME_REGIONS) {
			if (region.time !== 'travel') continue;
			const values = region.destinations.flatMap((slug) => getAllDestinations().find((d) => d.slug === slug)?.geo.filter((g) => g.label === TRAVEL_TIME_LABEL).map((g) => g.value) ?? []);
			for (const value of values) expect(parseTravelTime(value), value).not.toBeNull();
			expect(travelTimeRange(values), region.id).toBeTruthy();
		}
	});

	it('reads and joins the catalog\'s wording', () => {
		expect(parseTravelTime('~25–30 min')).toEqual([25, 30]);
		expect(parseTravelTime('~1 hour')).toEqual([60, 60]);
		expect(parseTravelTime('~1–1.5 hours')).toEqual([60, 90]);
		expect(parseTravelTime('~1 h 40 min')).toEqual([100, 100]);
		expect(parseTravelTime('about an hour')).toBeNull();
		expect(travelTimeRange(['~1 hour'])).toBe('~1 hour');
		expect(travelTimeRange(['~25–30 min', '~45–60 min'])).toBe('~25–60 min');
		expect(travelTimeRange(['~1 h 40 min', '~1.5 hours'])).toBe('~1.5 h–1 h 40 min');
		expect(travelTimeRange([])).toBeNull();
	});
});
