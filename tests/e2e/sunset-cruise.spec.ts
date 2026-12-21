import { expect, test, type Page } from '@playwright/test';

/*
 * Split Sunset Cruise (ClickUp "Sunset tura", Mare, 25 Nov 2026): the date sets
 * the departure (18:00 on 1 May), the season is 1 May to 15 September, up to 12
 * guests, €35 a person; privately €500 for the boat, from the Riva only.
 */

const hydrated = (page: Page) => page.waitForFunction(() => document.querySelectorAll('astro-island[ssr]').length === 0);

/** Pages the calendar forward to May 2027 and picks 1 May, the cruise's first day. */
async function pickFirstMay(page: Page) {
	await page.clock.setFixedTime(new Date('2026-11-29T10:00:00Z'));
	const next = page.getByRole('button', { name: 'Next month' });
	for (let i = 0; i < 12 && !(await page.getByRole('paragraph').filter({ hasText: 'May 2027' }).isVisible()); i++) await next.click();
	// April is closed for this tour; 1 May opens.
	await expect(page.locator('.cal__day[aria-label^="Saturday, 1 May 2027"]')).not.toHaveAttribute('aria-disabled', 'true');
	await page.locator('.cal__day[aria-label^="Saturday, 1 May 2027"]').click();
}

test('group: the date sets the time, 12 guests, €35 a person', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-11-29T10:00:00Z'));
	await page.goto('/book/split-sunset-cruise/group/');
	await hydrated(page);
	await expect(page.locator('.flow__departure')).toContainText('pick a date to see it');
	await expect(page.getByText('Up to 12 persons per departure')).toBeVisible();
	await pickFirstMay(page);
	await expect(page.locator('.flow__departure')).toContainText('Departure 18:00, timed to the sunset');
	const summary = page.locator('.summary-card-ui');
	await expect(summary.locator('.summary-card-ui__row').filter({ hasText: 'Departure' })).toContainText('18:00');
	await expect(summary.locator('.summary-card-ui__total')).toContainText('€70');
});

test('private: €500 for the boat, the Riva only, no extras', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-11-29T10:00:00Z'));
	await page.goto('/book/split-sunset-cruise/private/');
	await hydrated(page);
	await pickFirstMay(page);
	await expect(page.locator('.flow__departure')).toContainText('Departure 18:00');
	await expect(page.getByRole('heading', { name: 'Extras' })).toHaveCount(0);
	await expect(page.locator('#private-pickup option')).toHaveCount(1);
	await expect(page.locator('#private-pickup')).toHaveValue('riva');
	await expect(page.locator('.summary-card-ui__total')).toContainText('€500');
});

test('the tour page shows the date-dependent departure and its own season', async ({ page }) => {
	await page.goto('/tours/split-sunset-cruise/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Split Sunset Cruise');
	await expect(page.locator('main')).toContainText('Between 18:00 and 19:00, depending on the date');
	await expect(page.locator('main')).toContainText('1 May to 15 September');
	await expect(page.locator('.tour-hero-c__slide').first()).toHaveAttribute('src', /.+/);
});

test('today closes with today’s own departure, not a later day’s (W2-E review)', async ({ page }) => {
	// 5 May 2027, 17:50 in Split: today's 18:00 cruise closed at 17:45 (later May days leave at 19:00).
	await page.clock.setFixedTime(new Date('2027-05-05T15:50:00Z'));
	for (const flow of ['group', 'private']) {
		await page.goto(`/book/split-sunset-cruise/${flow}/`);
		await hydrated(page);
		await expect(page.locator('.cal__day[aria-label^="Wednesday, 5 May 2027"]'), flow).toHaveAttribute('aria-disabled', 'true');
		await expect(page.locator('.cal__day[aria-label^="Thursday, 6 May 2027"]'), flow).not.toHaveAttribute('aria-disabled', 'true');
	}
});

