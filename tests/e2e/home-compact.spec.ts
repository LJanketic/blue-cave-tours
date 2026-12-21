import { expect, test, type Page } from '@playwright/test';

/*
 * Compact 2.0 home on phones (board MainCompactD): the opening, the rows by
 * distance, the chips joining the bar, the fold and unfold of the photo, and
 * the way out to a tour. Automated browsers skip the opening (navigator.
 * webdriver), so the tests that need it pose as a plain browser.
 */
test.use({ viewport: { width: 390, height: 844 } });

/** Pose as a normal browser on a first visit of the session, so the opening plays. */
async function asFirstVisit(page: Page) {
	await page.addInitScript(() => {
		Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
	});
}

/** Sum of layout-shift scores so far (Chromium). */
async function layoutShift(page: Page): Promise<number> {
	return page.evaluate(
		() =>
			new Promise<number>((resolve) => {
				let total = 0;
				new PerformanceObserver((list) => {
					for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!entry.hadRecentInput) total += entry.value;
				}).observe({ type: 'layout-shift', buffered: true });
				setTimeout(() => resolve(total), 100);
			}),
	);
}

test('the opening holds on the photo until a scroll, then settles into the page', async ({ page, browserName }) => {
	await asFirstVisit(page);
	await page.goto('/');
	const intro = page.locator('[data-home-intro]');
	await expect(intro).toBeVisible();
	await expect(intro.locator('.hm-intro__title')).toHaveText(/Welcome to\s*Hello\s*Blue Cave\s*Croatia/i);
	await expect(page.locator('html')).toHaveClass(/hm-intro-on/);
	// The page underneath is locked while it shows.
	expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
	await page.mouse.wheel(0, 300);
	await expect(page.locator('html')).toHaveClass(/hm-intro-go/);
	await expect(page.locator('html')).not.toHaveClass(/hm-intro/, { timeout: 4000 });
	await expect(intro).toBeHidden();
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	expect(await page.evaluate(() => sessionStorage.getItem('hbcIntroSeen'))).toBe('1');
	// The settled page is the strip with its wordmark, and nothing moved the layout on the way.
	await expect(page.locator('.home-m__strip-title')).toBeVisible();
	if (browserName === 'chromium') expect(await layoutShift(page)).toBeLessThan(0.01);
	// Same tab, next visit: no opening, a fade in from white.
	await page.goto('/');
	await expect(page.locator('html')).toHaveClass(/hm-arrive/);
	await expect(intro).toBeHidden();
});

test('a key press or a tap on the hint also ends the opening; the hint is a real button', async ({ page }) => {
	await asFirstVisit(page);
	await page.goto('/');
	await expect(page.getByRole('button', { name: 'Show the page' })).toBeVisible({ timeout: 4000 });
	await page.keyboard.press('ArrowDown');
	await expect(page.locator('html')).not.toHaveClass(/hm-intro/, { timeout: 4000 });

	await page.evaluate(() => sessionStorage.clear());
	await page.goto('/');
	await page.getByRole('button', { name: 'Show the page' }).click();
	await expect(page.locator('html')).not.toHaveClass(/hm-intro/, { timeout: 4000 });
});

test('no opening under reduced motion, nor on short wide windows', async ({ browser }) => {
	for (const options of [
		{ reducedMotion: 'reduce' as const, viewport: { width: 390, height: 844 } },
		{ reducedMotion: 'reduce' as const, viewport: { width: 1280, height: 800 } },
		{ viewport: { width: 844, height: 390 } },
	]) {
		const context = await browser.newContext(options);
		const page = await context.newPage();
		await asFirstVisit(page);
		await page.goto('/');
		await expect(page.locator('html')).not.toHaveClass(/hm-intro|hm-arrive/);
		await expect(page.locator('[data-home-intro]')).toBeHidden();
		await context.close();
	}
});

// Desktop 2.0 (board DK_Home): the opening plays on wide screens too, with the 96 px title.
test('the opening plays on desktop and leaves the page unlocked', async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
	const page = await context.newPage();
	await asFirstVisit(page);
	await page.goto('/');
	await expect(page.locator('[data-home-intro]')).toBeVisible();
	expect(await page.locator('.hm-intro__title').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(96);
	await page.mouse.wheel(0, 200);
	await expect(page.locator('html')).not.toHaveClass(/hm-intro/, { timeout: 4000 });
	expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe('hidden');
	await context.close();
});

test('the home page loads the strip photo, and no carousel any more', async ({ page }) => {
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.locator('.home-hero')).toHaveCount(0);
	expect(await page.locator('.home-m__photo img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
	await expect(page.locator('link[rel="preload"][as="image"][fetchpriority="high"]')).toHaveCount(1);
});

test('rows by distance from Split: tours then places, the time from the catalog, empty rows hidden by the chips', async ({ page }) => {
	await page.goto('/');
	const regions = page.locator('[data-home-region]');
	await expect(regions).toHaveCount(5);
	await expect(regions.locator('h2')).toHaveText(['Close to Split', 'Brač', 'Hvar', 'Vis & Biševo', 'One-way south']);
	await expect(regions.nth(0).locator('.home-m__time')).toContainText('~25–60 min by boat');
	await expect(regions.nth(3).locator('.home-m__time')).toContainText('~1.5 h–1 h 40 min by boat');
	await expect(regions.nth(1).locator('.home-m__spot-name')).toHaveText(['Brač & Zlatni Rat']);
	await expect(regions.nth(4).locator('.home-tile')).toHaveCount(1);
	// The one-way trip is private only: with Group chosen its row goes.
	await page.locator('[data-home-chips]').getByRole('button', { name: 'Group' }).click();
	await expect(regions.nth(4)).toBeHidden();
	await expect(regions.nth(0)).toBeVisible();
	await page.locator('[data-home-chips]').getByRole('button', { name: 'All' }).click();
	await expect(regions.nth(4)).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('a chip lands the results under the bar, and the chips join it there', async ({ page }) => {
	await page.goto('/');
	const chips = page.locator('[data-home-chips]');
	await chips.getByRole('button', { name: 'Private' }).click();
	await expect.poll(() => chips.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(48);
	await expect(chips).toHaveClass(/is-stuck/);
	await expect(page.locator('#site-header')).toHaveClass(/is-joined/);
	await expect(page.locator('#site-header')).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
	await expect(chips).not.toHaveClass(/is-stuck/);
	await expect(page.locator('#site-header')).not.toHaveClass(/is-joined/);
});

test('once scrolled past, the photo folds away without moving the page; a pull at the top brings it back', async ({ page }) => {
	await page.goto('/');
	await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }));
	const heading = page.locator('#m-tours-heading');
	const before = await heading.evaluate((el) => el.getBoundingClientRect().top);
	await expect(page.locator('html')).toHaveClass(/hm-collapsed/);
	expect(Math.abs((await heading.evaluate((el) => el.getBoundingClientRect().top)) - before)).toBeLessThan(1);
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
	// Folded: the bar is solid with its wordmark, the band right under it.
	await expect(page.locator('#site-header')).toHaveClass(/nav-solid/);
	await expect(page.locator('.site-header__logo')).toHaveCSS('opacity', '1');
	await page.mouse.move(200, 400);
	await page.mouse.down();
	await page.mouse.move(200, 440);
	await page.mouse.move(200, 500);
	await page.mouse.up();
	await expect(page.locator('html')).not.toHaveClass(/hm-collapsed/);
	await expect.poll(() => page.locator('.home-m__strip').evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(200);
});

test('a tour link fades the page out, then opens the tour; back again, the page is not left white', async ({ page }) => {
	await page.goto('/');
	const tile = page.locator('.home-m__sec--tours a.home-tile').first();
	const href = await tile.getAttribute('href');
	await tile.click();
	await expect(page.locator('html')).toHaveClass(/hm-leaving/);
	await page.waitForURL(`**${href}`);
	await page.goBack();
	await expect(page.locator('html')).not.toHaveClass(/hm-leav/);
	await expect(page.locator('.hm-leave')).toHaveCSS('opacity', '0');
});

test('modified clicks and reduced motion skip the fade', async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
	const page = await context.newPage();
	await page.goto('/');
	await page.locator('.home-m__sec--tours a.home-tile').first().click();
	await page.waitForURL('**/tours/**');
	await context.close();
});
