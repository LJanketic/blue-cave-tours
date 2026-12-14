import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Listings through a snapshot (store.ts, listWithSnapshot) against a stand-in for Netlify Blobs whose listings
 * carry etags that change on every write, as Blobs documents. The other store tests run on the in-memory
 * fallback, which never takes this path.
 */
const blobs = vi.hoisted(() => {
	type Entry = { data: unknown; etag: string };
	const stores = new Map<string, Map<string, Entry>>();
	const state = {
		etags: 0,
		/** Record reads per store (snapshot reads not counted: they're per store name 'list-cache'). */
		gets: new Map<string, number>(),
		reading: 0,
		maxReading: 0,
		failCacheWrite: false,
		/** Runs once, just after the next listing of 'bookings': a write landing mid-listing. */
		afterList: null as null | (() => void),
	};
	const bucket = (name: string) => {
		if (!stores.has(name)) stores.set(name, new Map());
		return stores.get(name) as Map<string, Entry>;
	};
	const write = (name: string, key: string, data: unknown) => bucket(name).set(key, { data: structuredClone(data), etag: `"e${++state.etags}"` });
	return { stores, state, bucket, write };
});

vi.mock('@netlify/blobs', () => ({
	getStore: ({ name }: { name: string }) => {
		const entries = blobs.bucket(name);
		return {
			get: async (key: string) => {
				blobs.state.gets.set(name, (blobs.state.gets.get(name) ?? 0) + 1);
				blobs.state.maxReading = Math.max(blobs.state.maxReading, ++blobs.state.reading);
				await new Promise((resolve) => setTimeout(resolve, 1));
				blobs.state.reading--;
				const entry = entries.get(key);
				return entry ? structuredClone(entry.data) : null;
			},
			getWithMetadata: async (key: string) => {
				const entry = entries.get(key);
				return entry ? { data: structuredClone(entry.data), etag: entry.etag } : null;
			},
			setJSON: async (key: string, value: unknown, options: { onlyIfMatch?: string; onlyIfNew?: boolean } = {}) => {
				if (name === 'list-cache' && blobs.state.failCacheWrite) throw new Error('Blobs unavailable');
				const current = entries.get(key);
				if (options.onlyIfMatch && current?.etag !== options.onlyIfMatch) return { modified: false };
				if (options.onlyIfNew && current) return { modified: false };
				blobs.write(name, key, value);
				return { modified: true };
			},
			list: async () => {
				const listed = { blobs: [...entries].map(([key, entry]) => ({ key, etag: entry.etag })) };
				if (name === 'bookings' && blobs.state.afterList) {
					const run = blobs.state.afterList;
					blobs.state.afterList = null;
					run();
				}
				return listed;
			},
			delete: async (key: string) => {
				entries.delete(key);
			},
		};
	},
}));

const { bookings, enquiries, LIST_READ_CONCURRENCY } = await import('./store');
type Booking = Awaited<ReturnType<ReturnType<typeof bookings>['list']>>[number];

const booking = (n: number, extra: Partial<Booking> = {}) =>
	({ id: `b${String(n).padStart(4, '0')}`, ref: `HBC-${n}`, firstName: 'Ana', lastName: `Guest${n}`, date: '2027-06-01', kind: 'group', ...extra }) as unknown as Booking;
const seed = (count: number) => {
	for (let n = 1; n <= count; n++) blobs.write('bookings', booking(n).id, booking(n));
};
const reads = () => blobs.state.gets.get('bookings') ?? 0;
const snapshot = () => blobs.bucket('list-cache').get('bookings')?.data as { entries: Record<string, { etag: string; record: Booking }> } | undefined;

beforeEach(() => {
	blobs.stores.clear();
	blobs.state.gets.clear();
	blobs.state.maxReading = 0;
	blobs.state.failCacheWrite = false;
	blobs.state.afterList = null;
});

describe('listing through a snapshot', () => {
	it('reads every record once, then none while nothing changes', async () => {
		seed(120);
		expect((await bookings().list()).length).toBe(120);
		expect(reads()).toBe(120);
		expect(Object.keys(snapshot()?.entries ?? {})).toHaveLength(120);

		blobs.state.gets.clear();
		const again = await bookings().list();
		expect(again.length).toBe(120);
		expect(reads()).toBe(0);
	});

	it('reads only what changed, and returns the new version', async () => {
		seed(50);
		await bookings().list();
		blobs.state.gets.clear();
		await bookings().update('b0007', (b) => ({ ...b, lastName: 'Renamed' }));
		blobs.write('bookings', 'b0051', booking(51));

		const listed = await bookings().list();
		expect(reads()).toBe(2);
		expect(listed.find((b) => b.id === 'b0007')?.lastName).toBe('Renamed');
		expect(listed.map((b) => b.id)).toContain('b0051');
	});

	it('drops deleted records from the result and the snapshot', async () => {
		seed(10);
		await bookings().list();
		await bookings().delete('b0003');
		const listed = await bookings().list();
		expect(listed.map((b) => b.id)).not.toContain('b0003');
		expect(snapshot()?.entries.b0003).toBeUndefined();
	});

	it('never serves a record the listing says changed, even when it changed mid-listing', async () => {
		seed(5);
		await bookings().list();
		// The listing sees the old etag; the write lands before the read.
		blobs.state.afterList = () => blobs.write('bookings', 'b0002', booking(2, { lastName: 'Mid' }));
		await bookings().update('b0002', (b) => ({ ...b, lastName: 'Before' }));
		expect((await bookings().list()).find((b) => b.id === 'b0002')?.lastName).toBe('Mid');
		// Kept under the older etag: the next listing reads it again rather than trust it.
		blobs.state.gets.clear();
		expect((await bookings().list()).find((b) => b.id === 'b0002')?.lastName).toBe('Mid');
		expect(reads()).toBe(1);
	});

	it('reads everything when the snapshot is missing or not one it knows', async () => {
		seed(8);
		blobs.write('list-cache', 'bookings', { version: 99, entries: {} });
		expect((await bookings().list()).length).toBe(8);
		expect(reads()).toBe(8);
	});

	it('still lists when the snapshot cannot be saved', async () => {
		seed(6);
		blobs.state.failCacheWrite = true;
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		expect((await bookings().list()).length).toBe(6);
		expect(warn).toHaveBeenCalled();
		warn.mockRestore();
	});

	it(`reads at most ${LIST_READ_CONCURRENCY} records at once, in listing order`, async () => {
		seed(200);
		const listed = await bookings().list();
		expect(blobs.state.maxReading).toBeLessThanOrEqual(LIST_READ_CONCURRENCY);
		expect(listed.map((b) => b.id)).toEqual([...blobs.bucket('bookings').keys()]);
	});

	it('normalizes records from the snapshot like fresh ones', async () => {
		blobs.write('bookings', 'old', { ...booking(1), id: 'old', kind: undefined, infants: undefined });
		await bookings().list();
		const [fromSnapshot] = await bookings().list();
		expect(fromSnapshot).toMatchObject({ kind: 'group', infants: 0 });
	});

	it('keeps each collection in its own snapshot', async () => {
		seed(3);
		blobs.write('enquiries', 'q1', { id: 'q1', kind: 'contact', status: 'new' });
		await bookings().list();
		await enquiries().list();
		expect(Object.keys(snapshot()?.entries ?? {})).toHaveLength(3);
		expect(Object.keys((blobs.bucket('list-cache').get('enquiries')?.data as { entries: object }).entries)).toEqual(['q1']);
	});
});
