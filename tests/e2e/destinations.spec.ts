import { expect, test } from '@playwright/test';

/** Destinations overview and detail (spec §6.4, §6.5). */

test('category chips filter the cards and the label counts what is shown', async ({ page }) => {
	await page.goto('/destinations/');
	const label = page.locator('.dest-results__label');
	await expect(label).toHaveText(/^All destinations \((\d+)\)$/);
	const all = await page.locator('.dest-results__grid > li').count();

	await page.getByRole('group', { name: 'Filter destinations' }).getByRole('button', { name: 'Islands' }).click();
	const islands = await page.locator('.dest-results__grid > li').count();
	expect(islands).toBeLessThan(all);
	await expect(label).toHaveText(`Islands (${islands})`);
	await expect(page.getByRole('button', { name: 'Islands' })).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('button', { name: 'All destinations' })).toHaveAttribute('aria-pressed', 'false');
});

test('every destination page: the tour count matches the cards, the map links to the place', async ({ page }) => {
	await page.goto('/destinations/');
	const links = await page.locator('a.dest-card-ui__link').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
	expect(links).toHaveLength(9); // 20 Oct handoff: Split is no longer a destination
	for (const href of links) {
		await page.goto(href);
		const heading = await page.locator('#tours-heading').innerText();
		const n = Number(heading.match(/\((\d+)\)$/)?.[1]);
		await expect(page.locator('#tours .tour-card-ui'), href).toHaveCount(n);
		const map = page.locator('a.map-link');
		await expect(map, href).toHaveAttribute('href', /google\.com\/maps\/search/);
		await expect(map, href).not.toHaveAttribute('href', /43\.5072282/); // not the meeting point
		await expect(map, href).toHaveAttribute('target', '_blank');
		await expect(map, href).toContainText('View on map');
	}
});

test('"Caves & nature" shows the Blue Cave and Brač & Zlatni Rat', async ({ page }) => {
	await page.goto('/destinations/');
	await page.getByRole('group', { name: 'Filter destinations' }).getByRole('button', { name: 'Caves & nature' }).click();
	await expect(page.locator('.dest-card-ui__name')).toHaveText(['Blue Cave (Biševo)', 'Brač & Zlatni Rat']);
});

test('the Split destination page is gone', async ({ page }) => {
	await page.goto('/destinations/');
	await expect(page.locator('a[href^="/destinations/split"]')).toHaveCount(0);
	// Netlify answers with the 301 in public/_redirects; the dev server has no redirects, so a 404 there.
	const response = await page.goto('/destinations/split/');
	expect(response?.status() === 404 || new URL(page.url()).pathname === '/destinations/').toBe(true);
});

test('the grid has three columns on wide screens and two up to 1024px', async ({ page }) => {
	const columns = async () =>
		page.locator('.dest-results__grid > li').evaluateAll((lis) => new Set(lis.map((li) => Math.round(li.getBoundingClientRect().left))).size);
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/destinations/');
	expect(await columns()).toBe(3);
	await page.setViewportSize({ width: 1024, height: 900 });
	expect(await columns()).toBe(2);
});

test('the destination grid stays a single column on small phones and has no sideways scroll', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 800 });
	await page.goto('/destinations/');
	const [a, b] = await page.locator('.dest-results__grid > li').evaluateAll((lis) => lis.slice(0, 2).map((li) => li.getBoundingClientRect().left));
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

	// Compact 2.0 (Dec 2026) drops the at-a-glance box on phones; desktop keeps it (D-24 there).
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

test('desktop keeps the at-a-glance box and the card grid, with no phone-only blocks', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/destinations/blue-cave/');
	await expect(page.locator('.glance')).toBeVisible();
	await expect(page.locator('.dest__tours')).toBeVisible();
	await expect(page.locator('.dest__tours-row')).toBeHidden();
	await expect(page.locator('.dest__nearby')).toBeHidden();
	await expect(page.locator('.dest__m-head')).toBeHidden();
});
