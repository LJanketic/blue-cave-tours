import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BESTSELLER_EVIDENCE } from '../config/site';

/**
 * Content guard (spec S-14). The design boards' copy came from a Dubrovnik
 * template: none of it may reach the site, and neither may claims nobody has
 * backed. Checks the source and, when a build exists, the built HTML.
 */

const BANNED: [RegExp, string][] = [
	// example.com is fine as an email placeholder (it's reserved for examples); never as a link.
	[/(https?:\/\/|href=["'])(www\.)?example\.com/i, 'an example.com link'],
	[/Marina Pier B/i, "the template's meeting point"],
	[/\b(help|hello|privacy)@/i, 'a mailbox that doesn’t exist (C-21)'],
	[/\+385 20 123 456/, "the template's phone number"],
	[/Elafiti/i, 'a Dubrovnik destination'],
	[/GDPR compliant/i, 'an unbacked compliance claim'],
];

/**
 * Facts the Compact 2.0 boards show that the operator never gave (fact list, 7 Dec 2026). Checked in the built pages
 * only: source comments name them on purpose (e.g. site.ts notes "the design says 2015").
 */
const COMPACT_2_FACTS: [RegExp, string][] = [
	[/\b2015\b/, 'the board’s founding year (operator: 2016)'],
	[/\b203 reviews\b/i, 'the board’s review count'],
	[/\b800\+/, 'the board’s 800+ figure'],
	[/€\s?2[.,]400\b/, 'the board’s €2,400 price'],
	[/\b4[.,]200\b/, 'the board’s 4,200 figure'],
];

const ROOT = path.resolve(__dirname, '../..');

function files(dir: string, test: (file: string) => boolean): string[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir).flatMap((name) => {
		const full = path.join(dir, name);
		return statSync(full).isDirectory() ? files(full, test) : test(full) ? [full] : [];
	});
}

const sourceFiles = files(path.join(ROOT, 'src'), (f) => /\.(astro|vue|ts|css|md)$/.test(f) && !f.endsWith('.test.ts'));
const builtPages = files(path.join(ROOT, 'dist'), (f) => f.endsWith('.html'));

describe('content guard', () => {
	it('keeps template copy and unbacked claims out of the source', () => {
		const hits = sourceFiles.flatMap((file) => {
			const text = readFileSync(file, 'utf8');
			return BANNED.filter(([pattern]) => pattern.test(text)).map(([, what]) => `${path.relative(ROOT, file)}: ${what}`);
		});
		expect(hits).toEqual([]);
	});

	it.skipIf(builtPages.length === 0)('keeps them out of the built pages, with "Best seller" only when backed', () => {
		const rules: [RegExp, string][] = [...BANNED, ...COMPACT_2_FACTS, ...(BESTSELLER_EVIDENCE ? [] : [[/Best seller/i, 'an unbacked best-seller claim (C-24)'] as [RegExp, string]])];
		const hits = builtPages.flatMap((file) => {
			const text = readFileSync(file, 'utf8');
			return rules.filter(([pattern]) => pattern.test(text)).map(([, what]) => `${path.relative(ROOT, file)}: ${what}`);
		});
		expect(hits).toEqual([]);
	});
});
