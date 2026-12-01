import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { build } from 'esbuild';
import { getAllTours, getTourBySlug } from '../tours';
import type { TourDetail } from '../../types/tour';
import { TOUR_FACTS } from '../../data/tour-facts';
import { bookingReminderEmail } from './reminder';
import { REMINDER_MAX_ATTEMPTS, REMINDER_SEND_FROM, REMINDERS_DONE, reminderDue, sendDueReminders } from '../bookings/reminders';
import { createPendingBooking, finalizePaidBooking, type NewBookingInput } from '../bookings/service';
import { bookings, meta, outbox, resetMemoryStore, type Booking } from '../bookings/store';
import { runHourly } from '../hourly';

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

beforeEach(() => resetMemoryStore());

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
		expect(email.text).toContain('Your private day on the water is almost here, Ivan. Your boat is ready and waiting.');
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
		expect(await sendDueReminders(ORIGIN, at('17:00'))).toBe(1);
	});

	it('marks the date done, so later runs that evening skip the scan', async () => {
		await paidBooking();
		expect(await sendDueReminders(ORIGIN, at('17:00'))).toBe(1);
		expect((await meta().get(REMINDERS_DONE))?.value).toBe(TOUR_DATE);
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
