import { emailDailyCap, emailSendingOn, sendEmail } from '../email/send';
import { reserveGlobalLimit } from '../rate-limit';
import { bookingReminderEmail } from '../email/reminder';
import { takesSeats } from './capacity';
import { businessDate, businessTime } from './dates';
import { bookings, meta, type Booking } from './store';

/**
 * Day-before reminders (W2-E, Ivan's boards 09f and 09f-b): from this time
 * (Split), the hourly function emails every guest whose tour is tomorrow. A
 * booking paid later that evening has its confirmation fresh in the inbox, so
 * once a date's reminders are all done the later runs don't look again.
 */
export const REMINDER_SEND_FROM = '17:00';

/** Tries per booking; a permanent refusal (an invalid address) stops earlier. */
export const REMINDER_MAX_ATTEMPTS = 3;

/** A claim this old belongs to a run that died before sending: the next run may take it over. */
const CLAIM_TTL_MS = 15 * 60_000;

/**
 * The whole scheduled run (digest included) stops starting sends after this,
 * from the moment runHourly began. A send takes up to 5 s plus a few Blob
 * writes, so the last one still ends well inside Netlify's 30 s limit.
 */
export const HOURLY_BUDGET_MS = 22_000;
/** A send isn't started with less than this left before the deadline. */
const SEND_RESERVE_MS = 8_000;

/**
 * Reminders a UTC day may send, so the shared EMAIL_DAILY_CAP always keeps room
 * for booking confirmations and admin notices (PR #31 review): half the cap.
 */
export function reminderDailyCap(): number {
	return Math.floor(emailDailyCap() / 2);
}

/** In `meta`: the tour date whose reminders are all done, so later runs that evening skip the scan. */
export const REMINDERS_DONE = 'reminders-done-for';

/**
 * Due tomorrow, holding a real seat (paid or confirmed offline; not demo data,
 * a demo payment on production, a payment through an outdated deploy, or a
 * booking paid onto a full departure that staff still have to sort out), not
 * reminded or given up on, not claimed by a live run.
 */
export function reminderDue(booking: Booking, tomorrow: string, now: Date = new Date()): boolean {
	if (booking.date !== tomorrow || !takesSeats(booking) || booking.overbookedAtPayment || !booking.email) return false;
	if (booking.reminderSentAt || (booking.reminderAttempts ?? 0) >= REMINDER_MAX_ATTEMPTS) return false;
	return !booking.reminderClaimedAt || now.getTime() - Date.parse(booking.reminderClaimedAt) > CLAIM_TTL_MS;
}

/** How a failed send is handled: one booking given up, the whole run stopped until next hour, or one more try next hour. */
export function failureKind(error: string | undefined): 'address' | 'stop' | 'retry' {
	if (!error) return 'retry';
	// Our own daily cap, or Resend's key/domain refusing everything: nothing else will go this hour, and it's not the guest's fault.
	if (/daily email cap|too many emails at the same moment/i.test(error)) return 'stop';
	const status = Number(/Resend responded (\d{3})/.exec(error)?.[1]);
	if (status === 401 || status === 403 || status === 429) return 'stop';
	// An invalid address: another try won't fix it.
	if (status === 422 || (status === 400 && /address|recipient|to\b/i.test(error))) return 'address';
	return 'retry';
}

/**
 * Sends the due reminders, once per booking. Each booking is claimed first
 * (compare-and-swap, so two runs can't both send it) and marked sent only
 * after Resend accepted it, or after it was recorded in the outbox while
 * sending is switched off. The Idempotency-Key is the booking's own, so a
 * send that timed out or a run that died after sending can't email twice.
 * Failures retry next hour up to REMINDER_MAX_ATTEMPTS; the cap, a refused
 * key or domain stop the run without using up a try. Returns how many went
 * out. Never throws for one booking.
 */
export async function sendDueReminders(siteOrigin: string, now: Date = new Date(), deadline: number = Date.now() + HOURLY_BUDGET_MS): Promise<number> {
	if (businessTime(now) < REMINDER_SEND_FROM) return 0;
	const tomorrow = businessDate(now, 1);
	if ((await meta().get(REMINDERS_DONE))?.value === tomorrow) return 0;
	const due = (await bookings().list()).filter((booking) => reminderDue(booking, tomorrow, now));
	const at = now.toISOString();
	const sendingOn = emailSendingOn();
	let sent = 0;
	let unfinished = false;
	for (const booking of due) {
		if (Date.now() + SEND_RESERVE_MS > deadline) {
			unfinished = true;
			break;
		}
		try {
			const claimed = await bookings().update(booking.id, (current) => (reminderDue(current, tomorrow, now) ? { ...current, reminderClaimedAt: at } : null));
			if (!claimed.written || !claimed.record) {
				// Another run holds it: if that send fails, a later run must still look.
				unfinished = true;
				continue;
			}
			const release = (extra: Partial<Booking> = {}) =>
				bookings().update(booking.id, (current) => ({ ...current, reminderClaimedAt: undefined, ...extra }));
			if (sendingOn) {
				const slot = await reserveGlobalLimit('email-reminders', { max: reminderDailyCap(), windowMs: 86_400_000 });
				if (!slot.ok && slot.reason !== 'unavailable') {
					await release();
					unfinished = true;
					console.error(`[reminders] reminder share of the daily email cap (${reminderDailyCap()}) reached; the rest wait for next hour`);
					break;
				}
			}
			const email = await sendEmail(bookingReminderEmail(claimed.record, siteOrigin), { idempotencyKey: `reminder-${booking.id}-${booking.date}` });
			if (email.delivery === 'failed') {
				const kind = failureKind(email.deliveryError);
				if (kind === 'stop') {
					await release({ emailIds: [...(claimed.record.emailIds ?? []), email.id] });
					unfinished = true;
					console.error(`[reminders] stopped, retried next hour: ${email.deliveryError ?? ''}`);
					break;
				}
				const attempts = (claimed.record.reminderAttempts ?? 0) + 1;
				const giveUp = kind === 'address' || attempts >= REMINDER_MAX_ATTEMPTS;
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
			if (email.delivery === 'outbox' && sendingOn) {
				// Sending is on, yet it wasn't sent: the demo-mode recipient gate (send.ts mayDeliverTo). Not marked sent.
				await bookings().update(booking.id, (current) => ({
					...current,
					reminderClaimedAt: undefined,
					reminderAttempts: REMINDER_MAX_ATTEMPTS,
					emailIds: [...(current.emailIds ?? []), email.id],
				}));
				console.error(`[booking ${booking.id}] reminder not delivered: payments are in demo mode in this function (set PAYMENTS_MODE for All scopes)`);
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
