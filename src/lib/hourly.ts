import { HOURLY_BUDGET_MS, sendDueReminders } from './bookings/reminders';
import { sendWaitingDigest } from './bookings/waiting';

/**
 * The site's main address, for the admin links in the digest. Netlify gives
 * functions URL at runtime (the main address: the custom domain once there
 * is one) and the same value as context.site.url; PUBLIC_SITE_URL only if
 * it was set for functions in the Netlify UI. Null when none is a URL.
 */
export function hourlySiteOrigin(env: Record<string, string | undefined>, siteUrl?: string): string | null {
	for (const candidate of [env.URL, siteUrl, env.PUBLIC_SITE_URL]) {
		if (candidate && URL.canParse(candidate)) return new URL(candidate).origin;
	}
	return null;
}

/**
 * What the scheduled function (netlify/functions/hourly.mts) does each hour:
 * - emails the admin the bookings waiting for confirmation, when one started
 *   waiting since the last digest and that hour's digest hasn't gone yet
 *   (sendWaitingDigest);
 * - from 17:00 Split, emails each guest whose tour is tomorrow their
 *   day-before reminder, once (sendDueReminders, W2-E).
 * Most hours that is a Blobs read or two and nothing else. One failing doesn't
 * stop the other.
 */
export async function runHourly(siteOrigin: string, now: Date = new Date()): Promise<{ digestSent: boolean; remindersSent: number }> {
	// One budget for the whole run, digest included: the reminders stop starting sends in time (PR #31 review).
	const deadline = Date.now() + HOURLY_BUDGET_MS;
	const digestSent = await sendWaitingDigest(siteOrigin, now).catch((err) => {
		console.error('[hourly] waiting-for-confirmation digest failed', err);
		return false;
	});
	console.log('[hourly] waiting-for-confirmation digest', digestSent ? 'sent' : 'not due');
	const remindersSent = await sendDueReminders(siteOrigin, now, deadline).catch((err) => {
		console.error('[hourly] day-before reminders failed', err);
		return 0;
	});
	console.log('[hourly] day-before reminders sent:', remindersSent);
	return { digestSent, remindersSent };
}
