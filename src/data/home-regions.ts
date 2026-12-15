/**
 * Compact 2.0 home (board MainCompactD, "cxRegions"): on phones, below the
 * tour row, the tours and places are grouped by how far they are from Split.
 *
 * Only the grouping lives here. Every fact shown comes from the catalog: the
 * time is the range of the row's places' own "Travel time by boat" lines
 * (src/data/destinations.ts; places without one don't count), the tours and
 * places are the catalog's. The board's own times ("under 45 min", "a full
 * day out") aren't ours, so they're not used.
 *
 * Every tour on the home slider and every destination belongs to exactly one
 * region (src/data/home-regions.test.ts), so a new tour or place can't drop
 * off the home page unnoticed.
 */
export type HomeRegion = {
	id: string;
	title: string;
	/** Destination slugs, shown as place cards after the tours. */
	destinations: string[];
	/** Tour slugs, in the order shown. */
	tours: string[];
	/** The time after the title: the places' "Travel time by boat" facts as one range, or a plain label. */
	time: 'travel' | { label: string };
};

export const HOME_REGIONS: HomeRegion[] = [
	{
		id: 'close',
		title: 'Close to Split',
		destinations: ['blue-lagoon', 'trogir'],
		tours: ['blue-lagoon-morning', 'blue-lagoon-afternoon', 'split-sunset-cruise'],
		time: 'travel',
	},
	{
		id: 'brac',
		title: 'Brač',
		destinations: ['zlatni-rat'],
		tours: ['golden-horn-brac-hvar'],
		time: 'travel',
	},
	{
		id: 'hvar',
		title: 'Hvar',
		destinations: ['hvar', 'pakleni'],
		tours: ['hvar-red-rocks-pakleni'],
		time: 'travel',
	},
	{
		id: 'vis',
		title: 'Vis & Biševo',
		destinations: ['blue-cave', 'vis'],
		tours: ['blue-cave-hvar-5-islands'],
		time: 'travel',
	},
	{
		id: 'south',
		title: 'One-way south',
		destinations: ['korcula', 'dubrovnik'],
		tours: ['dubrovnik-one-way'],
		time: { label: 'one way' },
	},
];

/** The label of a destination's "Travel time by boat" fact. */
export const TRAVEL_TIME_LABEL = 'Travel time by boat';

/** "~25–30 min", "~1 hour", "~1–1.5 hours", "~1 h 40 min" → [low, high] in minutes; null if the wording is new. */
export function parseTravelTime(value: string): [number, number] | null {
	const text = value.trim().replace(/^~/, '');
	const hm = /^(\d+) h (\d+) min$/.exec(text);
	if (hm) {
		const m = Number(hm[1]) * 60 + Number(hm[2]);
		return [m, m];
	}
	const range = /^(\d+(?:\.\d+)?)(?:–(\d+(?:\.\d+)?))? ?(min|hours?|h)$/.exec(text);
	if (!range) return null;
	const unit = range[3] === 'min' ? 1 : 60;
	const low = Number(range[1]) * unit;
	return [low, range[2] ? Number(range[2]) * unit : low];
}

function formatMinutes(m: number): string {
	if (m < 60) return `${m} min`;
	if (m % 30 === 0) return `${m / 60} h`;
	return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/**
 * One time for a row of places: a single fact as written, several as the
 * range from the quickest to the longest. Null when none has a time.
 */
export function travelTimeRange(values: string[]): string | null {
	if (values.length === 0) return null;
	if (new Set(values).size === 1) return values[0];
	const parsed = values.map(parseTravelTime);
	if (parsed.some((p) => p === null)) return null;
	const low = Math.min(...parsed.map((p) => p![0]));
	const high = Math.max(...parsed.map((p) => p![1]));
	if (low === high) return `~${formatMinutes(low)}`;
	if (high <= 60) return `~${low}–${high} min`;
	return `~${formatMinutes(low)}–${formatMinutes(high)}`;
}
