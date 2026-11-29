#!/usr/bin/env node
/*
 * Checks public/_redirects against a deployed site: every rule's old URL must
 * answer 301 with the rule's target, and the target must answer 200.
 * `astro dev` doesn't apply _redirects, so run it on a deploy preview or, after
 * the cutover, on production (W2-G step 5):
 *
 *   node scripts/check-redirects.mjs https://deploy-preview-30--hello-blue-cave.netlify.app
 *
 * Splat and placeholder rules are tested with a sample path. Exits 1 on any miss.
 */
import { readFileSync } from 'node:fs';

const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!/^https:\/\//.test(base)) {
	console.error('Usage: node scripts/check-redirects.mjs https://<site>');
	process.exit(2);
}

const rules = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8')
	.split('\n')
	.map((line) => line.trim())
	.filter((line) => line && !line.startsWith('#'))
	.map((line) => {
		const p = line.split(/\s+/);
		return p.length === 4 ? { from: p[0], query: p[1], to: p[2] } : { from: p[0], query: null, to: p[1] };
	});

/** A concrete old URL for a rule, and the target it should reach. */
function sample(rule) {
	let from = rule.from.replace(':post', 'some-old-post').replace(/\*$/, 'some-old-page');
	let to = rule.to.replace(':splat', 'some-old-page');
	if (rule.query) from += `?${rule.query}`;
	return { from, to };
}

let failed = 0;
for (const rule of rules) {
	const { from, to } = sample(rule);
	try {
		const res = await fetch(base + from, { redirect: 'manual' });
		const location = res.headers.get('location') ?? '';
		const target = new URL(location || '/', base + from);
		// Netlify passes the old query string on (redirect-options docs); compare the path only.
		const ok = res.status === 301 && target.pathname === new URL(to, base).pathname;
		const landed = ok ? (await fetch(target, { redirect: 'manual' })).status : null;
		if (!ok || landed !== 200) {
			failed++;
			console.log(`FAIL ${from} → ${res.status} ${location || '(no location)'}${landed !== null ? ` → ${landed}` : ''} (want 301 ${to} → 200)`);
		}
	} catch (err) {
		failed++;
		console.log(`FAIL ${from}: ${err.message}`);
	}
}
console.log(`${rules.length - failed}/${rules.length} redirects OK on ${base}`);
process.exit(failed ? 1 : 0);
