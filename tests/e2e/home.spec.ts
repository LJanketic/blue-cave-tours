import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** Homepage behaviour (spec §6.1, §11.3, §11.13). */

// Desktop 2.0 (Dec 2026): the carousel and popular-tours row are gone at every width; the Compact page is the home.
test('without JavaScript: the strip and rows show, FAQ answers are readable', async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto('/');
	await expect(page.locator('.home-m__photo img')).toHaveAttribute('src', /.+/);
	await expect(page.locator('.home-m__sec--tours .home-tile').first()).toBeVisible();
	await expect(page.locator('.faq-acc__answer').first()).toBeVisible();
	await context.close();
});

test('the homepage FAQ opens and closes', async ({ page }) => {
	await page.goto('/');
	const trigger = page.getByRole('button', { name: 'What’s included in the price?' });
	await trigger.scrollIntoViewIfNeeded();
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await trigger.click();
	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator(`#${await trigger.getAttribute('aria-controls')}`)).toBeVisible();
});

test('one h1 with the search wording; the band shows the title', async ({ page }) => {
	await page.goto('/');
	// The document's own h1s (a locator would also pierce the dev toolbar's shadow DOM).
	expect(await page.evaluate(() => document.querySelectorAll('h1').length)).toBe(1);
	const h1 = page.getByRole('heading', { level: 1 });
	await expect(h1).toHaveText('Blue Cave & island hopping · Split, Croatia');
	await expect(page.locator('.home-m__h')).toBeVisible();
	await expect(page.locator('.home-m__title')).toHaveAttribute('aria-hidden', 'true');
});

test('home has no serious axe issues on desktop', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

for (const width of [320, 390, 768, 1280, 1920]) {
	test(`no sideways page scroll at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/');
		// Scroll through, so every island and lazy image has loaded.
		const height = await page.evaluate(() => document.documentElement.scrollHeight);
		for (let y = 0; y < height; y += 700) await page.evaluate((top) => window.scrollTo(0, top), y);
		await page.waitForTimeout(300);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
	});
}

test('home has no serious axe issues on phones', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
