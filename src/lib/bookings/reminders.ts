import { sendEmail } from '../email/send';
import { bookingReminderEmail } from '../email/reminder';
import { onBoard } from './capacity';
import { businessDate, businessTime } from './dates';
import { bookings, meta, type Booking } from './store';

/**
 * Day-before reminders (W2-E, Ivan's boards 09f and 09f-b): from this time
 * (Split), the hourly function emails every guest whose tour is tomorrow. A
 * booking paid later that evening has its confirmation fresh in the inbox, so
 * once a date's reminders are all done the later runs don't look again.
 */
export const REMINDER_SEND_FROM = '17:00';

/** Tries per booking; a permanent refusal (an invalid address, our daily cap) stops earlier. */
export const REMINDER_MAX_ATTEMPTS = 3;

/** A claim this old belongs to a run that died before sending: the next run may take it over. */
const CLAIM_TTL_MS = 15 * 60_000;

/** Sending stops after this long, well inside a scheduled function's time limit; the rest go next hour. */
const RUN_BUDGET_MS = 20_000;

/** In `meta`: the tour date whose reminders are all done, so later runs that evening skip the scan. */
export const REMINDERS_DONE = 'reminders-done-for';

/** Due tomorrow, on the boat (paid or confirmed offline), not demo data, not reminded or given up on, not claimed by a live run. */
export function reminderDue(booking: Booking, tomorrow: string, now: Date = new Date()): boolean {
	if (booking.date !== tomorrow || !onBoard(booking) || booking.sample || !booking.email) return false;
	if (booking.reminderSentAt || (booking.reminderAttempts ?? 0) >= REMINDER_MAX_ATTEMPTS) return false;
	return !booking.reminderClaimedAt || now.getTime() - Date.parse(booking.reminderClaimedAt) > CLAIM_TTL_MS;
}

/**
 * A refusal that another try won't fix: Resend's 4xx other than 429 (an
 * invalid address, an unverified sender), or our own daily cap (send.ts).
 */
function permanentFailure(error: string | undefined): boolean {
	if (!error) return false;
	if (/daily email cap/i.test(error)) return true;
	const status = Number(/Resend responded (\d{3})/.exec(error)?.[1]);
	return status >= 400 && status < 500 && status !== 429;
}

/**
 * Sends the due reminders, once per booking. Each booking is claimed first
 * (compare-and-swap, so two runs can't both send it) and marked sent only after
 * the email went out (or was recorded, while sending is off). A failure is
 * retried next hour up to REMINDER_MAX_ATTEMPTS, unless it's permanent; a run
 * that dies mid-send leaves only a claim, which the next run takes over.
 * Returns how many went out. Never throws for one booking.
 */
export async function sendDueReminders(siteOrigin: string, now: Date = new Date()): Promise<number> {
	if (businessTime(now) < REMINDER_SEND_FROM) return 0;
	const tomorrow = businessDate(now, 1);
	if ((await meta().get(REMINDERS_DONE))?.value === tomorrow) return 0;
	const due = (await bookings().list()).filter((booking) => reminderDue(booking, tomorrow, now));
	const started = Date.now();
	const at = now.toISOString();
	let sent = 0;
	let unfinished = false;
	for (const booking of due) {
		if (Date.now() - started > RUN_BUDGET_MS) {
			unfinished = true;
			break;
		}
		try {
			const claimed = await bookings().update(booking.id, (current) => (reminderDue(current, tomorrow, now) ? { ...current, reminderClaimedAt: at } : null));
			if (!claimed.written || !claimed.record) continue;
			const email = await sendEmail(bookingReminderEmail(claimed.record, siteOrigin));
			if (email.delivery === 'failed') {
				const attempts = (claimed.record.reminderAttempts ?? 0) + 1;
				const giveUp = permanentFailure(email.deliveryError) || attempts >= REMINDER_MAX_ATTEMPTS;
				await bookings().update(booking.id, (current) => ({
					...current,
					reminderClaimedAt: undefined,
					reminderAttempts: giveUp ? REMINDER_MAX_ATTEMPTS : attempts,
					emailIds: [...(current.emailIds ?? []), email.id],
				}));
				if (!giveUp) unfinished = true;
				console.error(`[booking ${booking.id}] reminder not delivered${giveUp ? ', not retried' : ', retried next hour'}: ${email.deliveryError ?? ''}`);
				continue;
			}
			await bookings().update(booking.id, (current) => ({ ...current, reminderSentAt: at, reminderClaimedAt: undefined, emailIds: [...(current.emailIds ?? []), email.id] }));
			sent++;
		} catch (err) {
			unfinished = true;
			console.error(`[booking ${booking.id}] reminder failed`, err);
		}
	}
	if (!unfinished) await meta().put({ id: REMINDERS_DONE, value: tomorrow });
	return sent;
}
