import { expect, test, type Locator, type Page } from '@playwright/test';
import { photoTextContrast } from './contrast';

/*
 * Compact 2.0 on phones, and Desktop 2.0 at 820 and 1280 px: the text that sits on photos. The home strip's wordmark, home tour tiles, destination tiles and the tour
 * page's photo hero. Worst case, like the other contrast specs: white text (at its own alpha) against the lightest
 * pixel under its box, text shadows ignored. WCAG 1.4.3 thresholds: 3:1 for large text (≥ 24 px, or ≥ 18.66 px
 * bold), else 4.5:1. Text on solid colour is axe's job (tests/e2e/compact-2.spec.ts).
 *   pnpm test:visual compact-2-photo-contrast --project=chromium
 */

const TEXT = [
	'.home-m__strip-title',
	'.home-tile__name',
	'.home-tile__meta',
	'.home-tile__fee',
	'.home-tile__price',
	'.dt-compact__sub',
	'.dt-compact__name',
	'.dt-compact__line',
	'.tour-hero-c__eyebrow',
	'.tour-hero-c__name',
].join(', ');
/** Labels on dark glass pills: keep the pill, hide only the text. */
const PILLS = '.dt-compact__count, .tour-hero-c__count, .tour-hero-c__open';

async function routes(page: Page): Promise<string[]> {
	const slugs = async (list: string, prefix: string) => {
		await page.goto(list);
		const hrefs = await page.locator(`main a[href^="${prefix}"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href') as string));
		return [...new Set(hrefs.filter((h) => new RegExp(`^${prefix}[^/]+/$`).test(h)))];
	};
	return ['/', ...(await slugs('/destinations/', '/destinations/')), ...(await slugs('/tours/', '/tours/'))];
}

async function measure(el: Locator, pill: boolean): Promise<{ label: string; ratio: number; min: number } | null> {
	if (!(await el.isVisible())) return null;
	await el.scrollIntoViewIfNeeded();
	// A tile half off the side of a row counts as "in view": scroll the row too (to a tile's start, where the row snaps), or the helper reads past the screen edge.
	await el.evaluate((node) => node.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'instant' }));
	// The home photo folds away 200 ms after a scroll comes to rest (it moves the scroll to keep the rows still):
	// let that happen before measuring, or the box and the screenshot can straddle it.
	if (await el.evaluate(() => Boolean(document.querySelector('[data-home-strip]')))) {
		await el.page().waitForTimeout(350);
		await el.evaluate((node) => node.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'instant' }));
		await el.page().waitForTimeout(350);
	}
	const style = await el.evaluate((node) => {
		const s = getComputedStyle(node);
		const rgba = s.color.match(/[\d.]+/g)!.map(Number);
		// Wait for the photo behind (lazy) to load before measuring.
		const host = node.closest('.home-tile, .dt-compact, .tour-hero-c, .home-m__strip');
		const imgs = [...(host?.querySelectorAll('img') ?? [])] as HTMLImageElement[];
		return {
			rgb: rgba.slice(0, 3),
			alpha: rgba[3] ?? 1,
			size: parseFloat(s.fontSize),
			bold: Number(s.fontWeight) >= 700,
			loaded: imgs.every((i) => i.complete),
			text: (node.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40),
			cls: node.className,
		};
	});
	if (!style.loaded) await el.page().waitForFunction((n) => [...(n?.closest('.home-tile, .dt-compact, .tour-hero-c, .home-m__strip')?.querySelectorAll('img') ?? [])].every((i) => (i as HTMLImageElement).complete), await el.elementHandle());
	const label = `${style.cls.split(' ')[0]} "${style.text}"`;
	// The helper measures white text: anything else means the component changed and this spec needs a look.
	expect(style.rgb, `${label} is white`).toEqual([255, 255, 255]);
	const large = style.size >= 24 || (style.bold && style.size >= 18.66);
	// Hide the other text in the same tile/hero while measuring: the display title's tall glyphs (the caron on
	// "BRAČ", line-height .92) reach into the eyebrow's box, and the helper would read them as the photo.
	const neighbours = (hide: boolean) =>
		el.evaluate(
			(node, [sel, h]) => {
				for (const other of node.closest('.home-tile, .dt-compact, .tour-hero-c, .home-m__strip')?.querySelectorAll<HTMLElement>(sel as string) ?? []) {
					if (other !== node && !other.contains(node) && !node.contains(other)) other.style.visibility = h ? 'hidden' : '';
				}
			},
			[`${TEXT}, ${PILLS}`, hide] as const,
		);
	await neighbours(true);
	const ratio = await photoTextContrast(el, style.alpha, pill ? 'transparent' : 'hide', pill ? 'pill' : 'box');
	await neighbours(false);
	return { label, ratio, min: large ? 3 : 4.5 };
}

for (const viewport of [
	{ width: 360, height: 740 },
	{ width: 390, height: 844 },
	{ width: 820, height: 1000 },
	{ width: 1280, height: 900 },
]) {
	test(`text on photos is readable at ${viewport.width}px`, async ({ page }) => {
		test.setTimeout(300_000);
		await page.setViewportSize(viewport);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const checked: string[] = [];
		for (const route of await routes(page)) {
			await page.goto(route);
			await page.evaluate(() => document.fonts.ready);
			for (const [selector, pill] of [[TEXT, false], [PILLS, true]] as const) {
				const all = page.locator(selector);
				for (let i = 0; i < (await all.count()); i++) {
					const result = await measure(all.nth(i), pill);
					if (!result) continue;
					checked.push(route);
					expect.soft(result.ratio, `${route} ${result.label}: ${result.ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(result.min);
				}
			}
		}
		// Guard against a selector rename silently checking nothing.
		expect(new Set(checked).size, 'pages with text on photos').toBeGreaterThan(5);
	});
}
