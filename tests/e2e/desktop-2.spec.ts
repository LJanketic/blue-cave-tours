import { expect, test, type Page } from '@playwright/test';

/*
 * Desktop 2.0 (boards DK_Home, DK_Destinations, DK_Tour, DK_DestDetail at
 * 1280): the 76 px bar, the Compact layouts on the 1080 column, and what the
 * desktop adds (sticky booking card, tours card, gallery grid, hero buttons).
 * Phones are covered by home-compact and compact-2; checkout is unchanged.
 */
test.use({ viewport: { width: 1280, height: 900 } });

const box = async (page: Page, selector: string) => {
	const b = await page.locator(selector).first().boundingBox();
	if (!b) throw new Error(`no box for ${selector}`);
	return b;
};

test('the bar: 76 px, the wordmark, five links and the Book now pill', async ({ page }) => {
	await page.goto('/destinations/');
	const bar = page.locator('#site-header');
	expect(Math.round((await box(page, '#site-header .site-header__bar')).height)).toBe(76);
	await expect(bar.locator('.site-header__link')).toHaveText(['Tours', 'Destinations', 'About', 'FAQ', 'Contact']);
	for (const link of await bar.locator('.site-header__link').all()) await expect(link).toBeVisible();
	const pill = bar.locator('.site-header__action');
	await expect(pill).toHaveText('Book now');
	await expect(pill).toHaveAttribute('href', '/tours/');
	expect(Math.round((await pill.boundingBox())!.height)).toBe(42);
	// The column: the wordmark starts at the 1080 column's left edge.
	expect(Math.round((await box(page, '.site-header__logo')).x)).toBe(100);
	await expect(page.locator('.site-header__toggle')).toBeHidden();
});

test('home: one h1, the Compact sections, no old desktop blocks', async ({ page }) => {
	await page.goto('/');
	expect(await page.evaluate(() => document.querySelectorAll('h1').length)).toBe(1);
	await expect(page.locator('.home-m__strip')).toBeVisible();
	await expect(page.locator('.home-m__h')).toBeVisible();
	await expect(page.locator('.home-hero, .home__bento, .trust-band')).toHaveCount(0);
	// Destinations in one row; tours three across at 420 px.
	const places = page.locator('.home-m__sec--dest .home-m__row > li');
	const tops = new Set(await places.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top))));
	expect(tops.size).toBe(1);
	const tiles = page.locator('.home-m__sec--tours .home-tile');
	const first = (await tiles.nth(0).boundingBox())!;
	const third = (await tiles.nth(2).boundingBox())!;
	expect(Math.round(first.height)).toBe(420);
	expect(Math.abs(third.y - first.y)).toBeLessThan(2);
	expect(Math.round((await tiles.nth(3).boundingBox())!.y)).toBeGreaterThan(first.y + 400);
	// The CTA band: the button on the right of the text.
	const cta = await box(page, '.home-m__cta-btn');
	const heading = await box(page, '.home-m__cta-h');
	expect(cta.x).toBeGreaterThan(heading.x + heading.width);
});

test('home: the chips filter the rows and stick under the bar', async ({ page }) => {
	await page.goto('/');
	await page.locator('.home-m__chip[data-filter="private"]').click();
	await expect(page.locator('.home-m')).toHaveAttribute('data-home-filter', 'private');
	await expect(page.locator('.home-m__sec--tours [data-group]:not([data-private])').first()).toBeHidden();
	await page.mouse.wheel(0, 900);
	await expect(page.locator('.home-m__chips')).toHaveClass(/is-stuck/);
	// Polled: the chip's own smooth scroll can still be running when the wheel turns.
	await expect.poll(async () => (await box(page, '.home-m__chips')).y).toBeLessThanOrEqual(76);
});

for (const width of [1280, 820]) {
	test(`home: the tour grid ends on a full row under every chip (${width} px)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/');
		for (const filter of ['all', 'group', 'private']) {
			await page.locator(`.home-m__chip[data-filter="${filter}"]`).click();
			const row = page.locator('.home-m__sec--tours .home-m__row--tours');
			const { rights, edge } = await row.evaluate((el) => {
				const cards = [...el.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0);
				const tops = [...new Set(cards.map((r) => Math.round(r.top)))];
				return {
					rights: tops.map((top) => Math.round(Math.max(...cards.filter((r) => Math.round(r.top) === top).map((r) => r.right)))),
					edge: Math.round(el.getBoundingClientRect().right),
				};
			});
			expect(rights.length).toBeGreaterThan(1);
			for (const right of rights) expect(Math.abs(right - edge)).toBeLessThanOrEqual(1);
		}
	});
}

test('destinations: the head on the sea band, sticky region labels, three across', async ({ page }) => {
	await page.goto('/destinations/');
	await expect(page.locator('h1')).toHaveText('Destinations');
	await expect(page.locator('.photo-hero img')).toHaveCount(0);
	expect(Math.round(parseFloat(await page.locator('h1').evaluate((el) => getComputedStyle(el).fontSize)))).toBe(64);
	await expect(page.locator('#site-header')).not.toHaveClass(/on-photo/);
	const region = page.locator('.destinations-m__reg').nth(3); // Vis & Biševo: two cards side by side
	const cards = region.locator('.destinations-m__grid > li');
	const a = (await cards.nth(0).boundingBox())!;
	const b = (await cards.nth(1).boundingBox())!;
	expect(Math.abs(a.y - b.y)).toBeLessThan(2);
	expect(Math.round((await region.locator('.dq__img').first().boundingBox())!.height)).toBe(220);
	await expect(region.locator('.destinations-m__label')).toHaveCSS('position', 'sticky');
	// A region chip shows that region only.
	await page.locator('[data-dest-region="hvar"]').click();
	await expect(page.locator('[data-dest-section]:visible')).toHaveCount(1);
});

test('tour: the hero under the bar, the photo buttons, a sticky booking card', async ({ page }) => {
	await page.goto('/tours/blue-cave-hvar-5-islands/');
	const hero = await box(page, '.tour-hero-c');
	expect(Math.abs(hero.y)).toBeLessThanOrEqual(1); // under the bar (its sub-pixel hairline aside)
	expect(Math.round(hero.height)).toBe(600);
	await expect(page.locator('#site-header')).toHaveClass(/on-photo/);
	expect(await page.evaluate(() => document.querySelectorAll('h1').length)).toBe(1);
	// Next photo moves the strip and the count.
	await page.getByRole('button', { name: 'Next photo' }).click();
	await expect(page.locator('[data-hero-pos]')).toHaveText('2');
	await page.getByRole('button', { name: 'Previous photo' }).click();
	await expect(page.locator('[data-hero-pos]')).toHaveText('1');
	// Body: the main column and the 400 px card side by side; the card stays in view on scroll.
	const card = await box(page, '#book');
	expect(Math.round(card.width)).toBe(400);
	expect(card.x).toBeGreaterThan(640);
	await page.locator('#tour-faq-heading').scrollIntoViewIfNeeded();
	const after = await box(page, '#book');
	expect(Math.round(after.y)).toBe(100);
	await expect(page.locator('#book .tour__cta').first()).toBeVisible();
	await expect(page.locator('.mobile-action-bar__link').first()).toBeHidden();
});

test.describe('tour: the photos after the first wait for the visitor', () => {
	const TOUR = '/tours/blue-cave-hvar-5-islands/';
	const loaded = (page: Page) =>
		page.locator('[data-hero-track] img').evaluateAll((els) => (els as HTMLImageElement[]).map((el) => el.hasAttribute('src') && el.complete && el.naturalWidth > 0));

	test('only the first loads with the page; the pointer on the hero fetches the next', async ({ page }) => {
		await page.goto(TOUR, { waitUntil: 'load' });
		await page.waitForTimeout(1000);
		const before = await loaded(page);
		expect(before.length).toBeGreaterThan(2);
		expect(before).toEqual(before.map((_, i) => i === 0));
		// Every slide keeps its full width while it waits, so the strip doesn't change size later.
		const widths = await page.locator('[data-hero-track] img').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
		expect(new Set(widths).size).toBe(1);
		await page.mouse.move(600, 300);
		await page.mouse.move(620, 320);
		await expect.poll(async () => (await loaded(page))[1]).toBe(true);
	});

	test('Next pressed without warning shows a loaded photo; quick presses add up', async ({ page }) => {
		await page.goto(TOUR);
		const next = page.locator('[data-hero-step="1"]');
		await next.dispatchEvent('click');
		await expect(page.locator('[data-hero-pos]')).toHaveText('2');
		expect((await loaded(page))[1]).toBe(true);
		await page.waitForTimeout(800);
		await next.dispatchEvent('click');
		await next.dispatchEvent('click');
		await expect(page.locator('[data-hero-pos]')).toHaveText('4');
	});

	test('Previous wraps to the last photo, and the keyboard gets to the next', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto(TOUR);
		const count = await page.locator('[data-hero-track] img').count();
		await page.locator('[data-hero-step="-1"]').press('Enter');
		await expect(page.locator('[data-hero-pos]')).toHaveText(String(count));
		await expect.poll(async () => (await loaded(page))[count - 1]).toBe(true);
		await page.locator('[data-hero-step="1"]').press('Enter');
		await expect(page.locator('[data-hero-pos]')).toHaveText('1');
		await page.locator('[data-hero-track]').focus();
		await expect.poll(async () => (await loaded(page))[1]).toBe(true);
	});

	test('without JavaScript every photo stays in the strip', async ({ browser }) => {
		const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
		const page = await context.newPage();
		await page.goto(TOUR);
		const images = page.locator('[data-hero-track] img');
		expect(await images.count()).toBeGreaterThan(2);
		for (const image of await images.all()) await expect(image).toHaveAttribute('src', /.+/);
		await context.close();
	});

	test('phones keep the browser’s own lazy loading', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(TOUR);
		for (const image of await page.locator('[data-hero-track] img').all()) await expect(image).toHaveAttribute('src', /.+/);
	});
});

test('tour on a tablet: the name clears the photo buttons, the meeting point stays in its tile', async ({ page }) => {
	for (const width of [769, 820, 1024]) {
		await page.setViewportSize({ width, height: 1000 });
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		const name = await box(page, '.tour-hero-c__name');
		const nav = await box(page, '.tour-hero-c__nav');
		expect(name.y + name.height).toBeLessThanOrEqual(nav.y);
		const spill = await page.locator('.tour__section--know .info-tile').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).length);
		expect(spill).toBe(0);
	}
});

test('destination: gallery grid, tours card at the right, the lightbox opens', async ({ page }) => {
	await page.goto('/destinations/blue-cave/');
	expect(await page.evaluate(() => document.querySelectorAll('h1').length)).toBe(1);
	const hero = await box(page, '.gallery-ui__hero');
	expect(Math.round(hero.height)).toBe(460);
	const thumb = await box(page, '.gallery-ui__thumb');
	expect(thumb.x).toBeGreaterThan(hero.x + hero.width);
	const tours = await box(page, '#tours');
	expect(Math.round(tours.width)).toBe(360);
	expect(tours.x).toBeGreaterThan(hero.x + 600);
	const row = await box(page, '#tours .tc-compact__img');
	expect([Math.round(row.width), Math.round(row.height)]).toEqual([120, 120]);
	await page.locator('.gallery-ui__hero').click();
	await expect(page.locator('.gallery-ui__dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('.gallery-ui__dialog')).toBeHidden();
});

test('destination on a tablet: the nearby cards’ text clears the tour count', async ({ page }) => {
	await page.setViewportSize({ width: 769, height: 1000 });
	await page.goto('/destinations/hvar/');
	const cards = page.locator('.dest__nearby-grid .dt-compact');
	expect(await cards.count()).toBeGreaterThan(0);
	for (const card of await cards.all()) {
		const count = (await card.locator('.dt-compact__count').boundingBox())!;
		const text = (await card.locator('.dt-compact__txt').boundingBox())!;
		expect(text.y).toBeGreaterThanOrEqual(count.y + count.height);
	}
});

test('destination: the tours card is pinned only when all of it fits; the private link is at its foot', async ({ page }) => {
	await page.goto('/destinations/hvar/');
	const card = page.locator('#tours');
	const link = card.getByRole('link', { name: 'Plan a private experience' });
	await expect(link).toHaveAttribute('href', '/private-charter/?tour=create-perfect-day-private');
	const height = (await card.boundingBox())!.height;
	await page.setViewportSize({ width: 1280, height: Math.ceil(height) + 60 });
	await expect(card).not.toHaveCSS('position', 'sticky');
	await link.focus();
	await expect(link).toBeInViewport({ ratio: 1 });
	await page.setViewportSize({ width: 1280, height: Math.ceil(height) + 140 });
	await expect(card).toHaveCSS('position', 'sticky');
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(link).toBeHidden();
});

test('destination on a tablet: tour names in the card are whole', async ({ page }) => {
	await page.setViewportSize({ width: 769, height: 1000 });
	await page.goto('/destinations/hvar/');
	const cut = await page.locator('#tours .tc-compact__name').evaluateAll((els) => els.filter((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth).length);
	expect(cut).toBe(0);
});

test('tour: the count opens the photos full screen at the one on show', async ({ page }) => {
	const requests: string[] = [];
	// Firefox also reports the tab icons.
	page.on('request', (request) => request.resourceType() === 'image' && !/\/(favicon|apple-touch-icon)/.test(request.url()) && requests.push(request.url()));
	await page.goto('/tours/blue-cave-hvar-5-islands/', { waitUntil: 'load' });
	await page.waitForTimeout(800);
	expect(requests).toHaveLength(1); // the viewer costs no photo until it opens
	await page.getByRole('button', { name: 'Next photo' }).click();
	const open = page.locator('[data-hero-open]');
	await expect(open).toHaveText(/^\s*2 \/ 4/);
	const dialog = page.locator('.gallery-ui__dialog');
	await open.click();
	await expect(dialog).toBeVisible();
	await expect(dialog.locator('.gallery-ui__position')).toHaveText('2 / 4');
	await expect.poll(() => dialog.locator('.gallery-ui__full').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(open).toBeFocused();
	await page.keyboard.press('Space');
	await expect(dialog).toBeVisible();
});

test('tour: a single photo opens too', async ({ page }) => {
	await page.goto('/tours/blue-lagoon-morning/');
	await page.getByRole('button', { name: 'View photo' }).click();
	await expect(page.locator('.gallery-ui__position')).toHaveText('1 / 1');
});

test('tour: keyboard focus on the photo strip shows a ring', async ({ page }) => {
	await page.goto('/tours/blue-cave-hvar-5-islands/');
	const ring = page.locator('.tour-hero-c__ring');
	await expect(ring).toBeHidden();
	await page.keyboard.press('Tab');
	for (let i = 0; i < 15 && !(await page.locator('[data-hero-track]').evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
	await expect(ring).toBeVisible();
});

test('short wide windows: the chips scroll away, and so does the bar on Destinations', async ({ page }) => {
	await page.setViewportSize({ width: 1000, height: 440 });
	for (const [route, chips] of [['/', '.home-m__chips'], ['/destinations/', '.destinations__chips']]) {
		await page.goto(route);
		await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' })); // one wheel step is capped in Firefox
		await expect.poll(async () => { const b = await box(page, chips); return b.y + b.height; }).toBeLessThanOrEqual(0);
		await expect(page.locator('#site-header')).not.toHaveClass(/is-joined/);
	}
	expect((await box(page, '#site-header')).y).toBeLessThan(0);
});

test('checkout keeps its own bar height', async ({ page }) => {
	await page.goto('/book/blue-cave-hvar-5-islands/group/');
	await expect(page.locator('#site-header')).toHaveCount(0);
	expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--site-header-height').trim())).toBe('62px');
});
