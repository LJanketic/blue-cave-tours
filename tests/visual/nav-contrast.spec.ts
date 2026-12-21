import { expect, test } from '@playwright/test';
import { photoTextContrast } from './contrast';

/*
 * Desktop 2.0: the white nav links and wordmark over a photo, against the lightest pixel behind them (text shadows
 * ignored): links ≥ 4.5:1, the 22 px bold wordmark ≥ 3:1. Every slide of every tour hero, and the photo heads.
 *   pnpm test:visual nav-contrast --project=chromium
 */
for (const width of [820, 1280, 1920]) {
	test(`the bar over photos is readable at ${width}px`, async ({ page }) => {
		test.setTimeout(300_000);
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/tours/');
		const hrefs = await page.locator('main a[href^="/tours/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href') as string));
		const tours = [...new Set(hrefs.filter((href) => /^\/tours\/[^/?]+\/$/.test(href)))];
		expect(tours.length).toBeGreaterThan(5);

		let slidesSeen = 0;
		for (const route of ['/', '/tours/', '/about/', ...tours]) {
			await page.goto(route);
			await expect(page.locator('#site-header')).toHaveClass(/on-photo/);
			const track = page.locator('[data-hero-track]');
			const slides = (await track.count()) ? Math.max(1, await track.locator('img').count()) : 1;
			for (let slide = 0; slide < slides; slide++) {
				if (slide > 0) await track.evaluate((el, i) => el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' }), slide);
				await page.waitForFunction(
					(i) => {
						const own = document.querySelectorAll<HTMLImageElement>('[data-hero-track] img');
						const imgs = own.length ? [own[i]] : [...document.querySelectorAll<HTMLImageElement>('.home-m__photo img, .photo-hero__img')];
						return imgs.every((img) => img.hasAttribute('src') && img.complete && img.naturalWidth > 0);
					},
					slide,
				);
				await page.waitForTimeout(400); // the bar's colour fades
				slidesSeen++;
				for (const link of await page.locator('.site-header__link').all()) {
					const ratio = await photoTextContrast(link);
					expect.soft(ratio, `${route} photo ${slide + 1} "${(await link.innerText()).trim()}": ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
				}
				// Home shows its own title in the wordmark's place (compact-2-photo-contrast.spec.ts).
				if (route !== '/') {
					const ratio = await photoTextContrast(page.locator('.site-header__logo'));
					expect.soft(ratio, `${route} photo ${slide + 1} wordmark: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
				}
			}
		}
		expect(slidesSeen).toBeGreaterThan(tours.length + 3);
	});
}
