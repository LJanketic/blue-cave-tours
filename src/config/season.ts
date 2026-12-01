/**
 * The sailing season (D-15): tours run daily between these dates, inclusive.
 * MM-DD, so the same rule holds every year. Calendar days outside it are disabled,
 * and so are days past the booking horizon (bookableUntil).
 * ClickUp "Kad starta sezona" (Vedro via Mare, 25 Nov 2026): at least one boat
 * is in the sea from 01.03. to 01.11., so 1 November is the last sailing day
 * (the operator's 22 Oct note already counted it as low season). The boats are
 * out of the water from 2 November to the end of February.
 */
export const SEASON_START = '03-01';
export const SEASON_END = '11-01';

/**
 * Low season (operator, Oct 2026): low prices apply to tour dates inside these
 * MM-DD ranges, inclusive. Together with PEAK_SEASON they cover the sailing
 * season exactly, day by day. The single source of truth for seasonal pricing;
 * the price is chosen by the tour date, not the day of purchase.
 */
export const LOW_SEASON: [string, string][] = [
	['03-01', '05-31'],
	['09-15', '11-01'],
];

/** Peak season (operator, Oct 2026): peak prices apply to tour dates inside these MM-DD ranges, inclusive. */
export const PEAK_SEASON: [string, string][] = [['06-01', '09-14']];

export type Season = 'low' | 'peak';

/** An amount (e.g. an adult price) in each price season. Record<Season, number>, spelt as a mapped type because Vue can't resolve Record in defineProps. */
export type SeasonAmount = { [S in Season]: number };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** True when an ISO date (YYYY-MM-DD) falls inside the season. */
export function isInSeason(isoDate: string): boolean {
	const monthDay = isoDate.slice(5, 10);
	return monthDay >= SEASON_START && monthDay <= SEASON_END;
}

/**
 * Booking horizon: a season opens for online booking this many months before
 * its first day (SEASON_START). With 12, the 2027 season (1 March to 1
 * November 2027) has been open since 1 March 2026, and the 2028 season opens on
 * 1 March 2027. Prices are by MM-DD, not by year (src/data/prices.ts), so a
 * season opened early sells at today's prices: lower this if next year's
 * prices may change before they're entered.
 */
export const SEASON_OPENS_MONTHS_AHEAD = 12;

/**
 * The last day that can be booked online, given Split's today (YYYY-MM-DD):
 * the end of the latest season that has opened (SEASON_OPENS_MONTHS_AHEAD).
 * On 23 November 2026 that's 1 November 2027, so 2028 dates are refused.
 */
export function bookableUntil(today: string, seasonStart: string = SEASON_START, seasonEnd: string = SEASON_END): string {
	const [year, month] = today.split('-').map(Number);
	const monthsAhead = month - 1 + SEASON_OPENS_MONTHS_AHEAD;
	const opensYear = year + Math.floor(monthsAhead / 12);
	// Today plus the lead time, as YYYY-MM-DD (the day may not exist, e.g. 02-30: it only has to sort right).
	const opensBy = `${opensYear}-${String((monthsAhead % 12) + 1).padStart(2, '0')}-${today.slice(8, 10)}`;
	let season = opensYear;
	while (`${season}-${seasonStart}` > opensBy) season--;
	return `${season}-${seasonEnd}`;
}

/** True when an ISO date is no later than the booking horizon (bookableUntil). */
export function withinHorizon(isoDate: string, today: string, season: { start: string; end: string } = { start: SEASON_START, end: SEASON_END }): boolean {
	return isoDate <= bookableUntil(today, season.start, season.end);
}

/**
 * The price season of an ISO date (YYYY-MM-DD): peak inside a PEAK_SEASON range,
 * low otherwise. Closed winter days count as low, the season of the next open
 * day (1 March), so the "from" price on prerendered pages stays honest in winter.
 */
export function seasonFor(isoDate: string): Season {
	const monthDay = isoDate.slice(5, 10);
	return PEAK_SEASON.some(([from, to]) => monthDay >= from && monthDay <= to) ? 'peak' : 'low';
}

function dayMonth(monthDay: string, short = false): string {
	const [month, day] = monthDay.split('-').map(Number);
	const name = MONTHS[month - 1];
	return `${day} ${short ? name.slice(0, 3) : name}`;
}

/** A tour's own season: "1 May to 15 September". */
export function seasonRangeLabel(start: string, end: string): string {
	return `${dayMonth(start)} to ${dayMonth(end)}`;
}

/** When a dated departure runs: "1 May–15 May, 1 Sep–15 Sep". */
export function datesLabel(ranges: readonly [string, string][]): string {
	return ranges.map(([from, to]) => `${dayMonth(from, true)}–${dayMonth(to, true)}`).join(', ');
}

/** "1 March to 1 November". */
export function seasonLabel(): string {
	return `${dayMonth(SEASON_START)} to ${dayMonth(SEASON_END)}`;
}

/**
 * "March to October": the season by month, for short copy such as tour
 * availability. A season that ends on the 1st (1 November) is named by the
 * month before, so one extra day doesn't read as a whole extra month; the
 * exact dates are in seasonLabel().
 */
export function seasonMonths(): string {
	const month = (monthDay: string) => MONTHS[Number(monthDay.slice(0, 2)) - 1];
	const endMonth = SEASON_END.endsWith('-01') ? MONTHS[(Number(SEASON_END.slice(0, 2)) + 10) % 12] : month(SEASON_END);
	return `${month(SEASON_START)} to ${endMonth}`;
}

/**
 * The price season's dates: "1 March to 31 May and 15 September to 1 November";
 * with `short`, "1 Mar–31 May, 15 Sep–1 Nov".
 */
export function priceSeasonDates(season: Season, short = false): string {
	const ranges = (season === 'low' ? LOW_SEASON : PEAK_SEASON).map(([from, to]) =>
		short ? `${dayMonth(from, true)}–${dayMonth(to, true)}` : `${dayMonth(from)} to ${dayMonth(to)}`,
	);
	return ranges.join(short ? ', ' : ' and ');
}
