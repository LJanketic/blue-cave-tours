import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getAllTours } from './tours';
import { getAllDestinations } from './destinations';

/*
 * public/_redirects, all rules (W2-A: the old WordPress URLs for the domain
 * cutover). A rule is `from [query] to status`, so the query condition, when
 * there is one, sits between the two paths.
 */
type Rule = { from: string; query: string | null; to: string; status: string; line: number };

const rules: Rule[] = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8')
	.split('\n')
	.map((text, i) => ({ text: text.trim(), line: i + 1 }))
	.filter(({ text }) => text && !text.startsWith('#'))
	.map(({ text, line }) => {
		const parts = text.split(/\s+/);
		return parts.length === 4
			? { from: parts[0], query: parts[1], to: parts[2], status: parts[3], line }
			: { from: parts[0], query: null, to: parts[1], status: parts[2], line };
	});

/** Every page a redirect may land on. */
const STATIC_PAGES = ['/', '/about/', '/contact/', '/faq/', '/tours/', '/destinations/', '/private-charter/', '/legal/privacy/', '/legal/terms/', '/legal/cancellation/', '/sitemap-index.xml'];
const livePages = new Set([
	...STATIC_PAGES,
	...getAllTours().map((t) => `/tours/${t.slug}/`),
	...getAllDestinations().map((d) => `/destinations/${d.slug}/`),
]);

describe('public/_redirects', () => {
	it('parses every line as a rule', () => {
		for (const r of rules) {
			expect(r.from, `line ${r.line}`).toMatch(/^\//);
			expect(r.to, `line ${r.line}`).toMatch(/^\//);
			expect(r.status, `line ${r.line}`).toMatch(/^(301|302)!?$/);
		}
	});

	it('lands every redirect on a live page, in one hop', () => {
		for (const r of rules) {
			const path = r.to.split('?')[0];
			expect(livePages.has(path), `line ${r.line}: ${r.from} → ${r.to}`).toBe(true);
		}
	});

	it('never shadows a live page, except the forced ?p= / ?page_id= short links on /', () => {
		for (const r of rules) {
			const path = r.from.endsWith('/') ? r.from : `${r.from}/`;
			if (r.from === '/') {
				expect(r.query, `line ${r.line}`).toMatch(/^(p|page_id)=\d+$/);
				// Netlify skips an unforced rule when a file exists at the path, and / is index.html.
				expect(r.status, `line ${r.line}`).toBe('301!');
				continue;
			}
			expect(livePages.has(path), `line ${r.line}: ${r.from}`).toBe(false);
		}
	});

	it('uses a splat only at the end of a path', () => {
		for (const r of rules) expect(r.from.slice(0, -1).includes('*'), `line ${r.line}: ${r.from}`).toBe(false);
	});

	it('keeps the /hr/* catch-all last, after every other /hr/ rule', () => {
		const catchAll = rules.findIndex((r) => r.from === '/hr/*');
		expect(catchAll).toBe(rules.length - 1);
	});

	it('sends the old Blue Cave tours and posts to the Blue Cave pages', () => {
		const to = (from: string) => rules.find((r) => r.from === from)?.to;
		expect(to('/tour/blue-cave-with-luxury-boat')).toBe('/tours/blue-cave-hvar-5-islands/');
		expect(to('/how-much-are-blue-cave-croatia-tickets-in-2025')).toBe('/destinations/blue-cave/');
		expect(to('/blue-cave-croatia-why-blue-cave-is-sometimes-closed')).toBe('/destinations/blue-cave/');
	});
});
