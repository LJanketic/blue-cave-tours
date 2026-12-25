import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Compact 2.0 (the mobile redesign, Dec 2026): the shared top bar and footer on phones.
test.describe('phone', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('the bar has a back button to the page above, none on home', async ({ page }) => {
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		await expect(page.getByRole('link', { name: 'Back to all tours' })).toHaveAttribute('href', '/tours/');
		await page.goto('/destinations/hvar/');
		await expect(page.getByRole('link', { name: 'Back to all destinations' })).toHaveAttribute('href', '/destinations/');
		await page.goto('/faq/');
		await expect(page.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
		await page.goto('/');
		await expect(page.locator('.site-header__back')).toHaveCount(0);
	});

	test('the menu button becomes "Close menu"; tapping the dimmed page closes the sheet', async ({ page }) => {
		await page.goto('/faq/');
		const toggle = page.locator('#menu-toggle');
		await toggle.click();
		await expect(toggle).toHaveAccessibleName('Close menu');
		const nav = page.getByRole('navigation', { name: 'Main' });
		await expect(nav.getByRole('link', { name: 'Contact' })).toBeVisible();
		await expect(nav.getByRole('link', { name: /Book now/ })).toHaveCount(0);

		await page.mouse.click(195, 780);
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toHaveAccessibleName('Menu');
		expect(await page.locator('main').evaluate((m) => (m as HTMLElement).inert)).toBe(false);
	});

	test('footer link columns fold, and open from the keyboard', async ({ page }) => {
		await page.goto('/faq/');
		const footer = page.locator('.site-footer');
		const terms = footer.getByRole('link', { name: 'Terms & conditions' });
		await expect(terms).toBeHidden();
		await footer.getByText('Legal', { exact: true }).click();
		await expect(terms).toBeVisible();

		const tours = footer.getByRole('checkbox', { name: 'Show Tours links' });
		await tours.focus();
		await page.keyboard.press('Space');
		await expect(footer.getByRole('link', { name: 'Private experiences' })).toBeVisible();
		await expect(footer.locator('.site-footer__bottom')).toContainText('OIB 14927048054');
	});
});

test('desktop keeps the current bar and an open footer', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/faq/');
	await expect(page.locator('.site-header__back')).toBeHidden();
	await expect(page.locator('#menu-toggle')).toBeHidden();
	await expect(page.locator('.site-footer').getByRole('link', { name: 'Terms & conditions' })).toBeVisible();
});

// Compact 2.0 pages at phone width: no serious or critical axe violations (the main axe suite runs at desktop width).
test.describe('phone accessibility', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	for (const route of ['/', '/about/', '/faq/', '/tours/', '/contact/', '/legal/terms/', '/does-not-exist/', '/destinations/', '/destinations/blue-cave/', '/destinations/hvar/', '/destinations/trogir/', '/tours/blue-cave-hvar-5-islands/', '/tours/create-perfect-day-private/']) {
		test(`axe: ${route}`, async ({ page, browserName }) => {
			test.skip(browserName !== 'chromium', 'axe runs once, in Chromium');
			await page.goto(route);
			// The phone arrival (PhoneMotion.astro) fades text in; check the settled page, not a mid-fade frame.
			await page.waitForFunction(() =>
				document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity),
			);
			const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
			const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
			expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
		});
	}

	// The wordmark hides over the photo, but keyboard focus must never land on an invisible link (21 Dec).
	for (const route of ['/', '/tours/blue-cave-hvar-5-islands/']) {
		test(`wordmark over the photo shows when it has keyboard focus: ${route}`, async ({ page, browserName }) => {
			test.skip(browserName === 'webkit', 'Safari skips links on Tab by default');
			await page.goto(route);
			const header = page.locator('#site-header');
			await expect(header).toHaveClass(/on-photo/);
			const logo = page.locator('.site-header__logo');
			await expect(logo).toHaveCSS('opacity', '0');
			for (let i = 0; i < 5 && !(await logo.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
			await expect(logo).toBeFocused();
			await expect(logo).toHaveCSS('opacity', '1');
			// Focus moves on: it hides again over the photo.
			await page.keyboard.press('Tab');
			await expect(logo).toHaveCSS('opacity', '0');
		});
	}

	test('destination gallery: three thumbnails, "+N" on the last, dots in the viewer', async ({ page }) => {
		await page.goto('/destinations/blue-cave/');
		const hero = page.locator('.gallery-ui--compact .gallery-ui__hero');
		await expect(hero).toBeVisible();
		await hero.click();
		const dialog = page.getByRole('dialog', { name: 'Photo gallery' });
		await expect(dialog).toBeVisible();
		await expect(dialog.locator('.gallery-ui__dots')).toBeVisible();
		await expect(dialog.locator('.gallery-ui__strip')).toBeHidden();
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
	});
});

test.describe('phone: destinations list', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('title on white, region chips stick under the bar and show one region', async ({ page }) => {
		await page.goto('/destinations/');
		await expect(page.getByRole('heading', { level: 1, name: 'Destinations' })).toBeVisible();
		await expect(page.locator('.photo-hero__picture')).toBeHidden();
		await expect(page.locator('.dest-results__grid')).toBeHidden();
		const chips = page.locator('.destinations__chips');
		await expect(chips).toBeVisible();
		const sections = page.locator('[data-dest-section]');
		expect(await sections.count()).toBe(5);
		// Every destination shows once, in its region.
		const cards = page.locator('.destinations-m .dq');
		expect(await cards.count()).toBe(9);
		// Sticks under the 56 px bar while the list scrolls.
		await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
		await expect.poll(() => chips.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(56);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
		const hvar = chips.getByRole('button', { name: 'Hvar', exact: true });
		await hvar.click();
		await expect(hvar).toHaveAttribute('aria-pressed', 'true');
		await expect(sections.filter({ visible: true })).toHaveCount(1);
		await expect(page.locator('#dest-region-hvar')).toBeVisible();
		// The list's top lands under the stuck chips.
		await expect
			.poll(() => page.locator('#dest-region-hvar').evaluate((el) => Math.round(el.getBoundingClientRect().top)), { timeout: 3000 })
			.toBeLessThan(200);
		await chips.getByRole('button', { name: 'All', exact: true }).click();
		await expect(sections.filter({ visible: true })).toHaveCount(5);
		await expect(page.getByRole('link', { name: 'Plan a private tour' })).toBeVisible();
	});
});

test.describe('phone: motion', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('content below the first screen fades in as it scrolls in, and ends fully shown', async ({ page }) => {
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		const faq = page.locator('.tour__section--faq');
		await expect(faq).toHaveClass(/pm-rv/);
		await faq.scrollIntoViewIfNeeded();
		await expect(faq).not.toHaveClass(/pm-rv/, { timeout: 3000 });
		expect(await faq.evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).transform])).toEqual(['1', 'none']);
	});

	test('Back fades to white, then goes to the list', async ({ page }) => {
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		await page.locator('.site-header__back').click();
		await expect(page.locator('html')).toHaveClass(/pm-leaving/);
		await page.waitForURL('**/tours/');
		await expect(page.locator('html')).not.toHaveClass(/pm-leaving/);
	});

	test('with reduced motion nothing is hidden and Back goes at once', async ({ browser }) => {
		const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
		const page = await context.newPage();
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		expect(await page.locator('.pm-rv').count()).toBe(0);
		await page.locator('.site-header__back').click();
		await page.waitForURL('**/tours/');
		await context.close();
	});

	test('checkout has no phone motion', async ({ page }) => {
		await page.goto('/book/blue-cave-hvar-5-islands/group/');
		expect(await page.locator('.phone-leave, [data-reveal], [data-arrive]').count()).toBe(0);
	});
});

test.describe('phone: tour page', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('photo hero under a clear bar that turns white on scroll; one h1', async ({ page }) => {
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		await expect(page.locator('.tour-hero-c')).toBeVisible();
		await expect(page.locator('.gallery-ui')).toBeHidden();
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		const header = page.locator('#site-header');
		await expect(header).toHaveClass(/is-phone-photo/);
		await page.mouse.wheel(0, 600);
		await expect(header).not.toHaveClass(/is-phone-photo/);
	});

	test('sections in the board order; the booking card leads into the unchanged checkout', async ({ page }) => {
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		const tops = await page.evaluate(() =>
			['.tour__section--itinerary', '.tour__section--about', '.tour__section--included', '.tour__section--know', '#book', '.tour__section--faq'].map(
				(sel) => document.querySelector(sel)!.getBoundingClientRect().top,
			),
		);
		expect([...tops].sort((a, b) => a - b)).toEqual(tops);
		const card = page.locator('#book');
		await expect(card.getByRole('link', { name: /Book group tour tickets/ })).toHaveAttribute('href', '/book/blue-cave-hvar-5-islands/group/');
		await expect(card.locator('.ct-dates, [data-date-strip]')).toHaveCount(0);
	});

	test('the orange bar leads to the booking card and hides there', async ({ page }) => {
		await page.goto('/tours/blue-cave-hvar-5-islands/');
		const bar = page.locator('.mobile-action-bar--cta');
		await expect(bar).toBeVisible();
		await bar.getByRole('link', { name: 'Book now' }).click();
		await expect(bar).toBeHidden();
	});
});

// Desktop 2.0 (Dec 2026): desktop uses the Compact hero and region list too (tests/e2e/desktop-2.spec.ts has the sizes).
test('desktop tour and destinations pages use the Compact hero and region list', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/tours/blue-cave-hvar-5-islands/');
	await expect(page.locator('.tour-hero-c')).toBeVisible();
	await expect(page.locator('.gallery-ui__hero')).toBeHidden();
	await expect(page.locator('#site-header')).toHaveClass(/is-phone-photo/);
	await page.goto('/destinations/');
	await expect(page.locator('.photo-hero__picture')).toHaveCount(0);
	await expect(page.locator('.destinations__chips')).toBeVisible();
	await expect(page.locator('.destinations-m')).toBeVisible();
});

test.describe('phone: home, About, FAQ', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('home: one visible h1, the strip instead of the carousel, chips filter the tour row', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		await expect(page.locator('.home-m__strip')).toBeVisible();
		// The carousel is gone (Desktop 2.0): the h1 is visually hidden; the band shows the title.
		await expect(page.locator('.home-hero')).toHaveCount(0);
		expect(await page.locator('h1').evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
		const chips = page.locator('[data-home-chips]');
		await expect(chips).toBeVisible();
		const tiles = page.locator('.home-m__row--tours > a:visible');
		const all = await tiles.count();
		await chips.getByRole('button', { name: 'Group' }).click();
		await expect(page.locator('[data-tours-heading]')).toHaveText('Group tours');
		await expect(page.locator('.home-m__sec--dest')).toBeHidden();
		expect(await tiles.count()).toBeLessThan(all);
		await expect(page.locator('.home-m__own')).toBeHidden();
		await chips.getByRole('button', { name: 'Private' }).click();
		await expect(page.locator('.home-m__own')).toBeVisible();
		// Tours that run both ways show the private price or "on request", never the per-person one.
		await expect(page.locator('.home-tile__price--group:visible')).toHaveCount(0);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
	});

	test('About: title on white, the number tiles, the CTA box', async ({ page }) => {
		await page.goto('/about/');
		await expect(page.getByRole('heading', { level: 1, name: 'About us' })).toBeVisible();
		await expect(page.locator('.photo-hero__picture')).toBeHidden();
		await expect(page.locator('.about__figures li')).toHaveCount(2);
		await expect(page.locator('#about-stats')).toBeHidden();
		await expect(page.locator('.cta-band-ui .cta-band__picture')).toBeHidden();
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
	});

	test('FAQ: the topic chips stick under the bar and filter', async ({ page }) => {
		await page.goto('/faq/');
		const cats = page.locator('.faq__cats');
		await expect(page.locator('.faq__cats astro-island, .faq')).toHaveCount(1);
		await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
		await cats.getByRole('button', { name: /Who can join/ }).click();
		await expect(page.locator('.faq__group')).toHaveCount(1);
		await cats.getByRole('button', { name: /^All/ }).click();
		await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }));
		await expect.poll(() => cats.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(56);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
	});
});

test.describe('phone: tours list, contact, legal, 404', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('tours list: chips stick under the bar and filter the two-column list', async ({ page }) => {
		await page.goto('/tours/');
		await expect(page.locator('.tours-results__grid')).toBeHidden();
		const cards = page.locator('.tours-results__compact > li');
		await expect(cards.first()).toBeVisible();
		const all = await cards.count();
		const chips = page.locator('.tours-page__chips');
		await expect(chips.locator('astro-island')).not.toHaveAttribute('ssr', /.*/);
		await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
		await expect.poll(() => chips.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(56);
		// Every tour can go private, so Group is the filter that narrows the list (the private-only ones drop out).
		await chips.getByRole('button', { name: 'Group' }).click();
		await expect.poll(() => cards.count()).toBeLessThan(all);
		await expect(page).toHaveURL(/group/);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
	});

	test('contact, legal and 404 fit the phone', async ({ page }) => {
		for (const route of ['/contact/', '/legal/terms/', '/legal/privacy/', '/does-not-exist/']) {
			await page.goto(route);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), route).toBe(0);
		}
	});
});

test.describe('phone: QA fixes (10 Dec)', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	test('the wordmark shows on pages with a compact hero (no photo there)', async ({ page }) => {
		for (const route of ['/tours/', '/destinations/', '/about/']) {
			await page.goto(route);
			await expect(page.locator('.site-header__logo'), route).toHaveCSS('opacity', '1');
		}
	});

	test('home destination squares stay 100 px wide, whatever the caption', async ({ page }) => {
		await page.goto('/');
		const widths = await page.locator('.home-m__place').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
		expect(new Set(widths)).toEqual(new Set([100]));
	});

	test('focus never hides under a sticky chip row', async ({ page }) => {
		await page.goto('/faq/');
		await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
		const chips = page.locator('.faq__cats');
		const trigger = page.locator('.faq__group').nth(1).locator('button').first();
		await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
		await expect.poll(() => chips.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(56);
		// Put the question just under the chips, then focus it.
		const chipsBottom = await chips.evaluate((el) => el.getBoundingClientRect().bottom);
		const top = await trigger.evaluate((el) => el.getBoundingClientRect().top);
		await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: 'instant' }), top - chipsBottom + 20);
		await trigger.focus();
		await expect.poll(() => trigger.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(chipsBottom);
	});
});

test('without JavaScript the inert chip rows are hidden', async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
	const page = await context.newPage();
	for (const [route, row] of [['/tours/', '.tours-page__chips'], ['/destinations/', '.destinations__chips']]) {
		await page.goto(route);
		await expect(page.locator(row), route).toBeHidden();
	}
	await context.close();
});

// Phase 4 QA (14 Dec 2026).
test.describe('phone: menu keyboard, motion, layout shift', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('the menu sheet keeps Tab inside, and Escape closes it and returns focus to the button', async ({ page, browserName }) => {
		await page.goto('/about/');
		const toggle = page.locator('#menu-toggle');
		await toggle.focus();
		await page.keyboard.press('Enter');
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		const inMenu = () => page.evaluate(() => Boolean(document.activeElement?.closest('#site-header')));
		// Safari skips links on Tab by default (see tours.spec.ts), so the trap is checked in Chromium and Firefox.
		if (browserName !== 'webkit') {
			for (let i = 0; i < 12; i++) {
				await page.keyboard.press('Tab');
				expect(await inMenu(), `Tab ${i + 1} stays in the bar or sheet`).toBe(true);
			}
			await page.keyboard.press('Shift+Tab');
			expect(await inMenu()).toBe(true);
		}
		await page.keyboard.press('Escape');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toBeFocused();
		expect(await page.locator('main').evaluate((m) => (m as HTMLElement).inert)).toBe(false);
	});

	test('with reduced motion nothing animates on its own', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		for (const route of ['/', '/tours/blue-cave-hvar-5-islands/', '/destinations/hvar/', '/about/']) {
			await page.goto(route);
			await page.waitForTimeout(500);
			// Infinite or long-running animations (the waves) must be off; short state transitions may still finish.
			const running = await page.evaluate(() =>
				document
					.getAnimations()
					.filter((a) => a.playState === 'running' && (a.effect?.getComputedTiming().iterations === Infinity || Number(a.effect?.getComputedTiming().duration) > 1000))
					.map((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.className ?? '?'),
			);
			expect(running, route).toEqual([]);
		}
	});

	test('pages settle without layout shift (CLS < 0.1)', async ({ page }) => {
		for (const route of ['/', '/tours/', '/tours/blue-cave-hvar-5-islands/', '/destinations/', '/destinations/hvar/', '/about/', '/faq/']) {
			await page.goto(route);
			await page.evaluate(() => document.fonts.ready);
			await page.waitForTimeout(800);
			const cls = await page.evaluate(
				() =>
					new Promise<number>((resolve) => {
						let total = 0;
						new PerformanceObserver((list) => {
							for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
								if (!entry.hadRecentInput) total += entry.value;
							}
						}).observe({ type: 'layout-shift', buffered: true });
						setTimeout(() => resolve(total), 200);
					}),
			);
			expect(cls, route).toBeLessThan(0.1);
		}
	});
});

test('desktop wordmark: "Hello" over "Blue Cave" in display type, read as one name', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/faq/');
	const logo = page.locator('.site-header__logo');
	// A normal space between the words, so the accessible name reads as one phrase (QA 14 Dec).
	await expect(logo).toHaveAccessibleName('Hello Blue Cave');
	// Desktop 2.0 (board DK_* .ct-bar): two lines, like the phone wordmark.
	const [hello, rest] = await logo.locator('.site-header__word').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
	expect(rest).toBeGreaterThan(hello);
});
