import { expect, test } from '@playwright/test';

/** Destinations overview and detail (spec §6.4, §6.5). */

// Desktop 2.0 (Dec 2026): the category filter and card grid gave way to the region list at every width
// (board DK_Destinations). Region chips: tests/e2e/desktop-2.spec.ts and compact-2.spec.ts.

test('every destination page: the tour count matches the cards, the map links to the place', async ({ page }) => {
	await page.goto('/destinations/');
	const links = await page.locator('.destinations-m a.dq').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
	expect(links).toHaveLength(9); // 20 Oct handoff: Split is no longer a destination
	for (const href of links) {
		await page.goto(href);
		const heading = await page.locator('#tours-heading').innerText();
		const n = Number(heading.match(/\((\d+)\)$/)?.[1]);
		await expect(page.locator('#tours .tc-compact'), href).toHaveCount(n);
		const map = page.locator('a.map-link');
		await expect(map, href).toHaveAttribute('href', /google\.com\/maps\/search/);
		await expect(map, href).not.toHaveAttribute('href', /43\.5072282/); // not the meeting point
		await expect(map, href).toHaveAttribute('target', '_blank');
		await expect(map, href).toContainText('View on map');
	}
});

test('the Split destination page is gone', async ({ page }) => {
	await page.goto('/destinations/');
	await expect(page.locator('a[href^="/destinations/split"]')).toHaveCount(0);
	// Netlify answers with the 301 in public/_redirects; the dev server has no redirects, so a 404 there.
	const response = await page.goto('/destinations/split/');
	expect(response?.status() === 404 || new URL(page.url()).pathname === '/destinations/').toBe(true);
});

test('the region grids have three columns on wide screens and two up to 1024px', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/destinations/');
	const tracks = async () => page.locator('.destinations-m__grid').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
	expect(await tracks()).toBe(3);
	await page.setViewportSize({ width: 1024, height: 900 });
	expect(await tracks()).toBe(2);
});

test('the region grid keeps two columns on small phones and has no sideways scroll', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 800 });
	await page.goto('/destinations/');
	// Two places side by side in a region (the phone grid is two columns; the odd one out spans both).
	const [a, b] = await page.locator('#dest-region-vis .destinations-m__grid > li').evaluateAll((lis) => lis.slice(0, 2).map((li) => li.getBoundingClientRect().top));
	expect(a).toBe(b);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test.describe('phone', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('the mobile bar leads to the tours and hides there', async ({ page }) => {
		await page.goto('/destinations/hvar/');
		const bar = page.locator('.mobile-action-bar');
		await expect(bar).toBeVisible();
		await bar.getByRole('link', { name: 'View tours' }).click();
		await expect(bar).toBeHidden();
	});

	// Compact 2.0 (Dec 2026) drops the at-a-glance box (phones first; desktop too since Desktop 2.0).
	test('Compact 2.0: name above the photos, one h1, no at-a-glance box', async ({ page }) => {
		await page.goto('/destinations/hvar/');
		await expect(page.locator('.glance')).toBeHidden();
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		const titleBottom = await page.locator('.dest__m-title').evaluate((el) => el.getBoundingClientRect().bottom);
		const photoTop = await page.locator('.gallery-ui__hero').evaluate((el) => el.getBoundingClientRect().top);
		expect(photoTop).toBeGreaterThan(titleBottom);
		await expect(page.locator('.gallery-ui__thumbs li:visible')).toHaveCount(Math.min(3, await page.locator('.gallery-ui__thumbs li').count()));
	});

	test('Compact 2.0: nearby tiles link to other destinations; tours sit in a sideways row', async ({ page }) => {
		await page.goto('/destinations/blue-cave/');
		const nearby = page.getByRole('region', { name: 'Nearby' });
		await expect(nearby.getByRole('link', { name: /Vis island/ })).toHaveAttribute('href', '/destinations/vis/');
		const row = page.locator('.dest__tours-row');
		await expect(row.getByRole('link', { name: /Five Islands/ })).toBeVisible();
		await expect(page.locator('.dest__tours')).toBeHidden();
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
	});
});

// Desktop 2.0 (Dec 2026, board DK_DestDetail): the Compact blocks at every width, the tours as a card at the right.
test('desktop shows the Compact head, nearby and tours card, without the at-a-glance box', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/destinations/blue-cave/');
	await expect(page.locator('.glance')).toHaveCount(0);
	await expect(page.locator('.dest__tours')).toHaveCount(0);
	await expect(page.locator('.dest__tours-row')).toBeVisible();
	await expect(page.locator('.dest__nearby')).toBeVisible();
	await expect(page.locator('.dest__m-head')).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
