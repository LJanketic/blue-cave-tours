import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ABOUT } from '../data/about';
import { destinations } from '../data/destinations';
import { tours } from '../data/tour-catalog';

/** Copy that repeats a fact held elsewhere (audit of 25 Dec 2026): these lines had drifted from it. */
const source = (path: string) => readFileSync(path, 'utf8');

describe('copy agrees with the facts it repeats', () => {
	it('contact page: the 15-minute line carries the arrive-on-time exception', () => {
		expect(source('src/pages/contact/index.astro')).toContain('{onTime.map(');
	});

	it('private experiences never claim cancellation terms of their own (legal/cancellation §3: same as group tours)', () => {
		for (const path of ['src/components/vue/CharterRequest.vue', 'src/pages/private-charter/index.astro', 'src/lib/email/templates.ts']) {
			expect(source(path), path).not.toMatch(/their own cancellation terms/);
		}
	});

	it('Dubrovnik: the destination page and the tour give the same travel time', () => {
		const hours = tours.find((t) => t.slug === 'dubrovnik-one-way')?.durationHours;
		const geo = destinations.find((d) => d.slug === 'dubrovnik')?.geo;
		expect(geo?.find((g) => g.label === 'Travel time')?.value).toBe(`~${hours} hours, one-way`);
	});

	it('About timeline: no cabin boat (not sold) and no tour count to go stale', () => {
		const text = ABOUT.foundingTimeline.map((e) => `${e.title} ${e.description}`).join(' ');
		expect(text).not.toMatch(/cabin/i);
		expect(text).not.toMatch(/\b(\d+|six|seven|eight|nine|ten) tours\b/i);
	});

	it('tour descriptions fit a search result', () => {
		for (const tour of tours) expect(tour.shortDescription.length, tour.slug).toBeLessThanOrEqual(170);
	});
});
