import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { build } from 'esbuild';
import { getAllTours, getTourBySlug } from '../tours';
import type { TourDetail } from '../../types/tour';
import { TOUR_FACTS } from '../../data/tour-facts';
import { bookingReminderEmail } from './reminder';
import { REMINDER_MAX_ATTEMPTS, REMINDER_SEND_FROM, REMINDERS_DONE, reminderDue, sendDueReminders } from '../bookings/reminders';
import { createPendingBooking, finalizePaidBooking, type NewBookingInput } from '../bookings/service';
import { bookings, meta as metaStore, outbox, resetMemoryStore, type Booking } from '../bookings/store';
import { runHourly } from '../hourly';

// The Blobs limiter can't run in tests; this one counts per scope, like the real strict cap.
const limits = vi.hoisted(() => new Map<string, number>());
vi.mock('../rate-limit', () => ({
	reserveGlobalLimit: vi.fn(async (scope: string, options: { max?: number } = {}) => {
		const used = limits.get(scope) ?? 0;
		if (used >= (options.max ?? 5)) return { ok: false, reason: 'over' };
		limits.set(scope, used + 1);
		return { ok: true, release: async () => {} };
	}),
}));

const ORIGIN = 'https://example.test';
const tour = getTourBySlug('blue-cave-hvar-5-islands') as TourDetail;
const TOUR_DATE = '2027-07-15';
// 14 July 2027, Split time (CEST, UTC+2).
const at = (hhmm: string) => new Date(`2027-07-14T${hhmm}:00+02:00`);

const input = (overrides: Partial<NewBookingInput> = {}): NewBookingInput => ({
	date: TOUR_DATE,
	slot: '07:20',
	adults: 2,
	children: 1,
	infants: 0,
	firstName: 'Jane',
	lastName: 'Smith',
	email: 'jane@example.com',
	phone: '',
	notes: null,
	...overrides,
});

async function paidBooking(overrides: Partial<NewBookingInput> = {}): Promise<Booking> {
	const created = await createPendingBooking(tour, input(overrides), new Date('2027-06-01T10:00:00Z'));
	if (!created.ok) throw new Error(created.error);
	await finalizePaidBooking(created.booking.id, 'teya', `T-${created.booking.id}`, ORIGIN, new Date('2027-06-01T10:05:00Z'));
	return (await bookings().get(created.booking.id)) as Booking;
}

beforeEach(() => {
	resetMemoryStore();
	limits.clear();
});

describe('tour facts for the reminder (src/data/tour-facts.ts)', () => {
	it('match the catalog: departures, bring list and meeting point', () => {
		const fromCatalog = Object.fromEntries(getAllTours().map((t) => [t.slug, { departures: t.departures, whatToBring: t.whatToBring, riva: /\briva\b/i.test(t.meetingPoint) }]));
		expect(TOUR_FACTS).toEqual(fromCatalog);
	});
});

describe('the day-before reminder email (boards 09f, 09f-b)', () => {
	it('tells a Blue Cave group guest to be there on time, with the meeting point, the weather line and the bring list', async () => {
		const email = bookingReminderEmail(await paidBooking(), ORIGIN);
		expect(email.kind).toBe('booking_reminder');
		expect(email.to).toBe('jane@example.com');
		expect(email.subject).toBe('See you tomorrow – Blue Cave, Vis & Hvar — Five Islands Tour, Thursday, 15 Jul 2027');
		expect(email.text).toContain('See you tomorrow!');
		expect(email.text).toContain('Departure: 07:20 — Riva promenade, stand 14, Split');
		expect(email.text).toContain('on time for the 07:20 departure');
		expect(email.text).toContain("We'll contact you before departure if conditions change.");
		expect(email.text).toContain('- cash for the cave ticket and lunch');
		expect(email.html).toContain('Open in Google Maps');
		// No sample forecast or other board-only claims.
		expect(email.text).not.toMatch(/28°C|flag/);
	});

	it('words a private one as "your boat", with the pick-up and add-ons', () => {
		const booking = {
			id: 'b1',
			ref: 'HBC-P-1',
			kind: 'private',
			tourSlug: 'golden-horn-brac-hvar',
			tourTitle: 'Golden Horn, Brač & Hvar',
			date: TOUR_DATE,
			slot: '08:00',
			adults: 4,
			children: 2,
			infants: 0,
			firstName: 'Ivan',
			email: 'ivan@example.com',
			pickup: 'Zenta Marina, Split',
			lineItems: [
				{ label: 'Private boat with skipper', unit: 1200, qty: 1, amount: 1200 },
				{ label: 'Champagne welcome', unit: 40, qty: 1, amount: 40 },
				{ label: 'Zenta Marina, Split', unit: 30, qty: 1, amount: 30 },
			],
		} as unknown as Booking;
		const email = bookingReminderEmail(booking, ORIGIN);
		expect(email.text).toContain('Your private trip on the water is almost here, Ivan. Your boat is ready and waiting.');
		expect(email.text).toContain('Pick-up: Zenta Marina, Split');
		expect(email.text).toContain('Add-ons: Champagne welcome');
		expect(email.text).toContain('We pick you up at Zenta Marina, Split');
		expect(email.text).not.toContain('Meeting point:');
	});
});

describe('sending the reminders (hourly, W2-E)', () => {
	it(`waits until ${REMINDER_SEND_FROM} Split time the day before, then sends each one once`, async () => {
		const booking = await paidBooking();
		expect(await sendDueReminders(ORIGIN, at('16:59'))).toBe(0);
		expect(await sendDueReminders(ORIGIN, at('17:00'))).toBe(1);
		expect(await sendDueReminders(ORIGIN, at('18:00'))).toBe(0);
		const stored = (await bookings().get(booking.id)) as Booking;
		expect(stored.reminderSentAt).toBe(at('17:00').toISOString());
		const reminders = (await outbox().list()).filter((email) => email.kind === 'booking_reminder');
		expect(reminders).toHaveLength(1);
		expect(stored.emailIds).toContain(reminders[0].id);
	});

	it('skips unpaid, cancelled, demo-data and other-day bookings', async () => {
		const paid = await paidBooking();
		const created = await createPendingBooking(tour, input({ email: 'unpaid@example.com' }), new Date('2027-06-01T10:00:00Z'));
		if (!created.ok) throw new Error(created.error);
		const tomorrow = '2027-07-15';
		expect(reminderDue(paid, tomorrow)).toBe(true);
		expect(reminderDue(created.booking, tomorrow)).toBe(false);
		expect(reminderDue({ ...paid, status: 'cancelled' }, tomorrow)).toBe(false);
		expect(reminderDue({ ...paid, sample: true }, tomorrow)).toBe(false);
		expect(reminderDue({ ...paid, date: '2027-07-16' }, tomorrow)).toBe(false);
		expect(reminderDue({ ...paid, reminderSentAt: 'x' }, tomorrow)).toBe(false);
		// No real seat: paid onto a full departure (staff still to sort it out), or through an outdated deploy (PR #31 review).
		expect(reminderDue({ ...paid, overbookedAtPayment: '2027-06-01T10:05:00Z' }, tomorrow)).toBe(false);
		expect(reminderDue({ ...paid, paymentGate: undefined, paymentProvider: 'teya', paidAt: '2027-06-01T10:05:00Z' }, tomorrow)).toBe(false);
		expect(await sendDueReminders(ORIGIN, at('17:00'))).toBe(1);
	});

	it('skips a DEMO- payment on production: it holds no seat (PR #31 review)', async () => {
		vi.stubEnv('CONTEXT', 'production');
		try {
			const paid = await paidBooking();
			expect(reminderDue({ ...paid, paymentRef: 'DEMO-TEYA-1' }, TOUR_DATE)).toBe(false);
			expect(reminderDue(paid, TOUR_DATE)).toBe(true);
		} finally {
			vi.unstubAllEnvs();
		}
	});

	it('marks the date done, so later runs that evening skip the scan', async () => {
		await paidBooking();
		expect(await sendDueReminders(ORIGIN, at('17:00'))).toBe(1);
		expect((await metaStore().get(REMINDERS_DONE))?.value).toBe(TOUR_DATE);
		// A booking paid later that evening has its fresh confirmation instead.
		await paidBooking({ email: 'late@example.com' });
		expect(await sendDueReminders(ORIGIN, at('20:00'))).toBe(0);
	});

	it('takes over the claim of a run that died mid-send, but never a live one', async () => {
		const booking = await paidBooking();
		await bookings().put({ ...booking, reminderClaimedAt: at('17:00').toISOString() });
		expect(reminderDue((await bookings().get(booking.id)) as Booking, TOUR_DATE, at('17:10'))).toBe(false);
		expect(await sendDueReminders(ORIGIN, at('18:00'))).toBe(1);
		expect((await bookings().get(booking.id))?.reminderClaimedAt).toBeUndefined();
	});

	describe('when Resend refuses', () => {
		beforeEach(() => {
			vi.stubEnv('RESEND_API_KEY', 're_test');
			vi.stubEnv('EMAIL_SENDING', 'on');
			vi.stubEnv('CONTEXT', 'production');
			vi.stubEnv('ADMIN_EMAIL', 'jane@example.com');
		});
		afterEach(() => {
			vi.unstubAllEnvs();
			vi.unstubAllGlobals();
		});

		it(`retries a temporary failure next hour, at most ${REMINDER_MAX_ATTEMPTS} times`, async () => {
			const booking = await paidBooking();
			const fetchMock = vi.fn(async () => new Response('{"message":"down"}', { status: 500 }));
			vi.stubGlobal('fetch', fetchMock);
			for (const hour of ['17:00', '18:00', '19:00', '20:00', '21:00']) await sendDueReminders(ORIGIN, at(hour));
			expect(fetchMock).toHaveBeenCalledTimes(REMINDER_MAX_ATTEMPTS);
			const stored = (await bookings().get(booking.id)) as Booking;
			expect(stored.reminderSentAt).toBeUndefined();
			expect(stored.reminderAttempts).toBe(REMINDER_MAX_ATTEMPTS);
		});

		it('stops the run on a refused key or domain (401/403) without using a try, and sends once it is fixed (PR #31 review)', async () => {
			vi.stubGlobal('fetch', vi.fn(async () => new Response('{"id":"x"}', { status: 200 })));
			const booking = await paidBooking();
			vi.stubGlobal('fetch', vi.fn(async () => new Response('{"message":"API key is invalid"}', { status: 401 })));
			await sendDueReminders(ORIGIN, at('17:00'));
			let stored = (await bookings().get(booking.id)) as Booking;
			expect(stored.reminderAttempts ?? 0).toBe(0);
			expect((await metaStore().get(REMINDERS_DONE))?.value).toBeUndefined();
			vi.stubGlobal('fetch', vi.fn(async () => new Response('{"id":"x"}', { status: 200 })));
			expect(await sendDueReminders(ORIGIN, at('18:00'))).toBe(1);
			stored = (await bookings().get(booking.id)) as Booking;
			expect(stored.reminderSentAt).toBe(at('18:00').toISOString());
		});

		it('sends a retry with the same Idempotency-Key, so a send that timed out is not delivered twice (PR #31 review)', async () => {
			vi.stubGlobal('fetch', vi.fn(async () => new Response('{"id":"x"}', { status: 200 })));
			await paidBooking();
			const keys: string[] = [];
			vi.stubGlobal(
				'fetch',
				vi.fn(async (_url: string, init: RequestInit) => {
					keys.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
					throw new Error('The operation was aborted due to timeout');
				}),
			);
			await sendDueReminders(ORIGIN, at('17:00'));
			await sendDueReminders(ORIGIN, at('18:00'));
			expect(keys).toHaveLength(2);
			expect(keys[0]).toMatch(/^reminder-/);
			expect(keys[1]).toBe(keys[0]);
		});

		it('never marks a reminder sent that the demo-mode recipient gate held back (PR #31 review)', async () => {
			const fetchMock = vi.fn(async () => new Response('{"id":"x"}', { status: 200 }));
			vi.stubGlobal('fetch', fetchMock);
			const booking = await paidBooking({ email: 'stranger@example.com' });
			fetchMock.mockClear();
			expect(await sendDueReminders(ORIGIN, at('17:00'))).toBe(0);
			expect(fetchMock).not.toHaveBeenCalled();
			const stored = (await bookings().get(booking.id)) as Booking;
			expect(stored.reminderSentAt).toBeUndefined();
			expect(stored.reminderAttempts).toBe(REMINDER_MAX_ATTEMPTS);
		});

		it('uses at most half the daily email cap (1 of 2), leaving the rest for confirmations, and tries the others next hour (PR #31 review)', async () => {
			vi.stubEnv('EMAIL_DAILY_CAP', '2');
			vi.stubEnv('EMAIL_DEMO_ALLOWLIST', 'second@example.com');
			const fetchMock = vi.fn(async () => new Response('{"id":"x"}', { status: 200 }));
			vi.stubGlobal('fetch', fetchMock);
			const first = await paidBooking();
			const second = await paidBooking({ email: 'second@example.com' });
			// The confirmations went out earlier in the day: only the reminders count from here.
			limits.clear();
			fetchMock.mockClear();
			expect(await sendDueReminders(ORIGIN, at('17:00'))).toBe(1);
			expect(fetchMock).toHaveBeenCalledTimes(1);
			const stored = await Promise.all([first, second].map(async (b) => (await bookings().get(b.id)) as Booking));
			const waiting = stored.find((b) => !b.reminderSentAt) as Booking;
			// Not given up: no try used, the date not marked done.
			expect(waiting.reminderAttempts ?? 0).toBe(0);
			expect(waiting.reminderClaimedAt).toBeUndefined();
			expect((await metaStore().get(REMINDERS_DONE))?.value).toBeUndefined();
		});

		it('gives up at once on a permanent refusal (an invalid address), so the daily cap is not used up', async () => {
			await paidBooking();
			const fetchMock = vi.fn(async () => new Response('{"message":"Invalid to address"}', { status: 422 }));
			vi.stubGlobal('fetch', fetchMock);
			for (const hour of ['17:00', '18:00', '19:00']) await sendDueReminders(ORIGIN, at(hour));
			expect(fetchMock).toHaveBeenCalledTimes(1);
		});
	});

	it('runs from the hourly function next to the digest', async () => {
		await paidBooking();
		expect(await runHourly(ORIGIN, at('17:05'))).toEqual({ digestSent: false, remindersSent: 1 });
	});
});

describe('the scheduled functions bundle without Astro (Netlify builds them with esbuild)', () => {
	it.each(['hourly', 'nightly'])('%s.mts', async (name) => {
		const result = await build({
			entryPoints: [new URL(`../../../netlify/functions/${name}.mts`, import.meta.url).pathname],
			bundle: true,
			platform: 'node',
			format: 'esm',
			write: false,
			logLevel: 'silent',
			external: ['@netlify/blobs'],
		});
		expect(result.errors).toEqual([]);
		expect(result.outputFiles[0].text).not.toContain('astro:assets');
	});
});
