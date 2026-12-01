import { SITE_NAME } from '../../config/site';
import { newId } from '../bookings/ids';
import { deployContext, outbox, type OutboxEmail } from '../bookings/store';
import { PAYMENTS_ARE_DEMO } from '../../config/payments';
import { reserveGlobalLimit } from '../rate-limit';

export type EmailMessage = Pick<OutboxEmail, 'kind' | 'to' | 'replyTo' | 'subject' | 'html' | 'text' | 'relatedId' | 'relatedIds'>;

/**
 * Where admin notifications go: ADMIN_EMAIL, and nothing else. With it unset,
 * admin notifications are saved in the admin but never sent anywhere.
 */
export function adminEmail(): string {
	return process.env.ADMIN_EMAIL?.trim() ?? '';
}

export const DELIVERY_LABELS: Record<OutboxEmail['delivery'], string> = {
	outbox: 'Not sent',
	sent: 'Sent',
	failed: 'Failed',
};

/**
 * While payments are a demo, real delivery is limited to the admin address
 * and EMAIL_DEMO_ALLOWLIST (comma-separated), so the public demo checkout
 * can't be used to send "Booking confirmed" emails to arbitrary people.
 */
function mayDeliverTo(address: string): boolean {
	if (!PAYMENTS_ARE_DEMO) return true;
	const allowed = [adminEmail(), ...(process.env.EMAIL_DEMO_ALLOWLIST ?? '').split(',')]
		.map((a) => a.trim().toLowerCase())
		.filter(Boolean);
	return allowed.includes(address.trim().toLowerCase());
}

/**
 * Resend's shared test sender. It needs no domain, but Resend only delivers it
 * to the email address the Resend account was created with.
 */
export const RESEND_TEST_SENDER = 'onboarding@resend.dev';

/**
 * Real sending is opt-in per Netlify deploy: it needs the Resend key AND
 * EMAIL_SENDING=on. Without both, emails are only saved in the admin outbox,
 * quietly; nothing warns about it.
 *
 * Never on a deploy preview (W0 review S3): previews open the demo checkout to
 * everyone, so anyone could use up the shared Resend quota. netlify.toml sets
 * EMAIL_SENDING=off for previews, but [context] variables there only reach the
 * build, not the function at runtime, so the deploy context inlined at build
 * time is what actually switches it off here.
 */
export function emailSendingOn(): boolean {
	if (deployContext() === 'deploy-preview') return Boolean(process.env.RESEND_API_KEY) && Boolean(previewTestRecipient());
	return Boolean(process.env.RESEND_API_KEY) && process.env.EMAIL_SENDING?.trim().toLowerCase() === 'on';
}

/**
 * Test-recipient mode for deploy previews (W2-D): with EMAIL_TEST_RECIPIENT set
 * in Netlify for the Deploy Previews context, a preview sends every email (to
 * guests and to the admin) to that one address only, its subject marked with
 * who it was for. Anyone can book on a preview, so nothing else is delivered
 * there. Without it, previews send nothing (W0 review S3).
 */
export function previewTestRecipient(): string {
	const address = process.env.EMAIL_TEST_RECIPIENT?.trim() ?? '';
	return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) ? address : '';
}

/**
 * Emails per UTC day, all kinds together. Resend's free plan stops at 100 a day
 * for the whole account, and production and previews share it, so the two caps
 * add up to less than that: production EMAIL_DAILY_CAP (default 85), deploy
 * previews EMAIL_PREVIEW_DAILY_CAP (default 10; anyone can book on a preview).
 * Past the cap the email stays in the outbox, marked failed with the reason,
 * instead of Resend refusing it. Raise them if the plan changes. Only whole
 * numbers count ("2900"); anything else ("2,900", "1e3") falls back to the
 * default rather than to a wrong number. 0 sends nothing.
 */
export function emailDailyCap(): number {
	const preview = deployContext() === 'deploy-preview';
	const raw = (preview ? process.env.EMAIL_PREVIEW_DAILY_CAP : process.env.EMAIL_DAILY_CAP)?.trim() ?? '';
	return /^\d+$/.test(raw) ? Number(raw) : preview ? 10 : 85;
}

/**
 * Time for one email's Resend calls, retry included (W2 review). The paid
 * booking path sends two emails in a row inside one function call, so each
 * must stay well under Netlify's 10 s limit.
 */
const SEND_BUDGET_MS = 5000;
/** Resend's rate limit (429): one retry after Retry-After, at most 1 s, and only while the budget allows. */
const RETRY_AFTER_MAX_MS = 1000;
/** Below this, a retry isn't worth starting. */
const RETRY_MIN_MS = 1500;

function retryDelayMs(res: Response): number {
	const seconds = Number.parseFloat(res.headers.get('retry-after') ?? '');
	return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, RETRY_AFTER_MAX_MS) : RETRY_AFTER_MAX_MS;
}

/** A 429 for the day's or month's quota: a retry can't succeed. */
async function quotaExceeded(res: Response): Promise<boolean> {
	try {
		const body = (await res.clone().json()) as { name?: unknown };
		return typeof body.name === 'string' && /quota/i.test(body.name);
	} catch {
		return false;
	}
}

/** The From address: EMAIL_FROM once our domain is verified in Resend, the test sender until then. */
export function emailSender(): { name: string; address: string; isTestSender: boolean } {
	const address = process.env.EMAIL_FROM || RESEND_TEST_SENDER;
	return { name: process.env.EMAIL_FROM_NAME || SITE_NAME, address, isTestSender: address === RESEND_TEST_SENDER };
}

/** Resend's error text (e.g. "You can only send testing emails to your own email address"), kept short. Never includes the key. */
async function resendError(res: Response): Promise<string> {
	let detail = '';
	try {
		const body = (await res.json()) as { message?: unknown };
		if (typeof body.message === 'string') detail = `: ${body.message.slice(0, 200)}`;
	} catch {
		// Not JSON: the status code is all we have.
	}
	return `Resend responded ${res.status}${detail}`;
}

/**
 * Records the email in the outbox (shown in the admin), then delivers it
 * through Resend when sending is switched on in Netlify (see
 * `emailSendingOn`). Otherwise the outbox is the whole delivery: the showcase
 * runs end to end with no account.
 *
 * Never throws. A booking must not fail because an email couldn't be sent.
 */
export async function sendEmail(message: EmailMessage, options: { idempotencyKey?: string } = {}): Promise<OutboxEmail> {
	const email: OutboxEmail = {
		...message,
		id: newId(),
		createdAt: new Date().toISOString(),
		delivery: 'outbox',
	};

	const apiKey = process.env.RESEND_API_KEY;
	const testRecipient = deployContext() === 'deploy-preview' ? previewTestRecipient() : '';
	const deliverTo = testRecipient || message.to;
	if (apiKey && emailSendingOn() && message.to && (testRecipient || mayDeliverTo(message.to))) {
		const sender = emailSender();
		try {
			// Strict: a lost race counts as a hit, so a burst can't run past the cap uncounted (W2 review).
			// A limiter that can't run at all lets it through: storage trouble mustn't stop a booking confirmation.
			const cap = emailDailyCap();
			const slot = cap > 0 ? await reserveGlobalLimit('email', { max: cap, windowMs: 86_400_000 }) : ({ ok: false, reason: 'over' } as const);
			if (!slot.ok && slot.reason !== 'unavailable') {
				email.delivery = 'failed';
				email.deliveryError =
					slot.reason === 'over'
						? `Not sent: the daily email cap (${cap}, ${deployContext() === 'deploy-preview' ? 'EMAIL_PREVIEW_DAILY_CAP' : 'EMAIL_DAILY_CAP'}) was reached`
						: 'Not sent: too many emails at the same moment (daily cap check)';
			} else {
				const started = Date.now();
				const post = (timeoutMs: number) =>
					fetch('https://api.resend.com/emails', {
						method: 'POST',
						headers: {
							Authorization: `Bearer ${apiKey}`,
							'Content-Type': 'application/json',
							// Same outbox record, same email: Resend drops a repeat within 24 hours, so the retry is safe.
							// A caller that may send the same email again from a later run (reminders) passes its own stable key.
							'Idempotency-Key': options.idempotencyKey ?? email.id,
						},
						body: JSON.stringify({
							from: `${sender.name.replace(/[<>"]/g, '')} <${sender.address}>`,
							to: [deliverTo],
							...(message.replyTo ? { reply_to: message.replyTo } : {}),
							subject: testRecipient ? `[Preview, for ${message.to}] ${message.subject}` : message.subject,
							html: message.html,
							text: message.text,
						}),
						signal: AbortSignal.timeout(timeoutMs),
					});
				let res = await post(SEND_BUDGET_MS);
				if (res.status === 429 && !(await quotaExceeded(res))) {
					const delay = retryDelayMs(res);
					const left = SEND_BUDGET_MS - (Date.now() - started) - delay;
					if (left >= RETRY_MIN_MS) {
						await new Promise((resolve) => setTimeout(resolve, delay));
						res = await post(left);
					}
				}
				email.delivery = res.ok ? 'sent' : 'failed';
				if (!res.ok) email.deliveryError = await resendError(res);
			}
		} catch (error) {
			email.delivery = 'failed';
			email.deliveryError = error instanceof Error ? error.message : 'Unknown error';
		}
	}

	try {
		await outbox().put(email);
	} catch (error) {
		console.error('[email] could not record outbox entry', error);
	}
	return email;
}
