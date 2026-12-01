import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const limit = vi.hoisted(() => ({ result: { ok: true } as { ok: true; release?: () => Promise<void> } | { ok: false; reason: 'over' | 'contended' | 'unavailable' } }));
vi.mock('../rate-limit', () => ({ reserveGlobalLimit: vi.fn(async () => limit.result) }));

import { emailDailyCap, emailSendingOn, previewTestRecipient, sendEmail, type EmailMessage } from './send';
import { resetMemoryStore } from '../bookings/store';

const message: EmailMessage = { kind: 'booking_confirmation', to: 'guest@example.com', replyTo: '', subject: 'Booking confirmed', html: '<p>x</p>', text: 'x', relatedId: 'b1' };

function resendReply(status: number, headers: Record<string, string> = {}) {
	return new Response(JSON.stringify(status === 200 ? { id: 'r1' } : { message: 'Too many requests' }), { status, headers });
}

beforeEach(() => {
	resetMemoryStore();
	limit.result = { ok: true };
});
afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

describe('real email on deploy previews (W0 review S3)', () => {
	it('never sends from a deploy preview, even with a Resend key and EMAIL_SENDING=on', () => {
		vi.stubEnv('RESEND_API_KEY', 're_test');
		vi.stubEnv('EMAIL_SENDING', 'on');
		vi.stubEnv('CONTEXT', 'production');
		expect(emailSendingOn()).toBe(true);
		vi.stubEnv('CONTEXT', 'deploy-preview');
		expect(emailSendingOn()).toBe(false);
	});
});

describe('test-recipient mode on deploy previews (W2-D)', () => {
	it('sends every preview email to EMAIL_TEST_RECIPIENT only, subject marked with who it was for', async () => {
		vi.stubEnv('RESEND_API_KEY', 're_test');
		vi.stubEnv('CONTEXT', 'deploy-preview');
		vi.stubEnv('EMAIL_TEST_RECIPIENT', 'tester@example.com');
		const fetchMock = vi.fn(async () => resendReply(200));
		vi.stubGlobal('fetch', fetchMock);

		const sent = await sendEmail(message);
		expect(sent.delivery).toBe('sent');
		expect(sent.to).toBe('guest@example.com');
		const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
		expect(body.to).toEqual(['tester@example.com']);
		expect(body.subject).toBe('[Preview, for guest@example.com] Booking confirmed');
	});

	it('ignores a malformed address, and only applies on previews', () => {
		vi.stubEnv('EMAIL_TEST_RECIPIENT', 'not an address');
		expect(previewTestRecipient()).toBe('');
		vi.stubEnv('RESEND_API_KEY', 're_test');
		vi.stubEnv('CONTEXT', 'deploy-preview');
		expect(emailSendingOn()).toBe(false);
	});
});

describe('Resend limits (W2-D)', () => {
	beforeEach(() => {
		vi.stubEnv('RESEND_API_KEY', 're_test');
		vi.stubEnv('EMAIL_SENDING', 'on');
		vi.stubEnv('CONTEXT', 'production');
		vi.stubEnv('ADMIN_EMAIL', 'guest@example.com');
	});

	it('retries once after a 429, with the same idempotency key', async () => {
		const fetchMock = vi.fn().mockResolvedValueOnce(resendReply(429, { 'retry-after': '0.01' })).mockResolvedValueOnce(resendReply(200));
		vi.stubGlobal('fetch', fetchMock);
		const sent = await sendEmail(message);
		expect(sent.delivery).toBe('sent');
		expect(fetchMock).toHaveBeenCalledTimes(2);
		const key = (call: unknown[]) => ((call[1] as RequestInit).headers as Record<string, string>)['Idempotency-Key'];
		expect(key(fetchMock.mock.calls[0])).toBe(key(fetchMock.mock.calls[1]));
	});

	it('marks it failed after a second 429', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => resendReply(429, { 'retry-after': '0.01' })));
		const sent = await sendEmail(message);
		expect(sent.delivery).toBe('failed');
		expect(sent.deliveryError).toContain('429');
	});

	it('keeps the email in the outbox, not sent, past the daily cap', async () => {
		limit.result = { ok: false, reason: 'over' };
		const fetchMock = vi.fn(async () => resendReply(200));
		vi.stubGlobal('fetch', fetchMock);
		const sent = await sendEmail(message);
		expect(fetchMock).not.toHaveBeenCalled();
		expect(sent.delivery).toBe('failed');
		expect(sent.deliveryError).toContain('daily email cap (85, EMAIL_DAILY_CAP)');
	});

	it('counts a lost race as a hit (strict cap), but sends when the limiter cannot run', async () => {
		const fetchMock = vi.fn(async () => resendReply(200));
		vi.stubGlobal('fetch', fetchMock);
		limit.result = { ok: false, reason: 'contended' };
		expect((await sendEmail(message)).delivery).toBe('failed');
		limit.result = { ok: false, reason: 'unavailable' };
		expect((await sendEmail(message)).delivery).toBe('sent');
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('does not retry a 429 for the daily quota', async () => {
		const fetchMock = vi.fn(async () => new Response(JSON.stringify({ name: 'daily_quota_exceeded', message: 'quota' }), { status: 429, headers: { 'retry-after': '0.01' } }));
		vi.stubGlobal('fetch', fetchMock);
		expect((await sendEmail(message)).delivery).toBe('failed');
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('reads EMAIL_DAILY_CAP as a whole number only, falling back to 85; 0 sends nothing', async () => {
		expect(emailDailyCap()).toBe(85);
		vi.stubEnv('EMAIL_DAILY_CAP', '2900');
		expect(emailDailyCap()).toBe(2900);
		for (const bad of ['2,900', '1e3', '1.5k', 'lots', '-5']) {
			vi.stubEnv('EMAIL_DAILY_CAP', bad);
			expect(emailDailyCap(), bad).toBe(85);
		}
		vi.stubEnv('EMAIL_DAILY_CAP', '0');
		const fetchMock = vi.fn(async () => resendReply(200));
		vi.stubGlobal('fetch', fetchMock);
		expect((await sendEmail(message)).delivery).toBe('failed');
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('gives deploy previews their own small cap, EMAIL_PREVIEW_DAILY_CAP (default 10)', () => {
		vi.stubEnv('CONTEXT', 'deploy-preview');
		expect(emailDailyCap()).toBe(10);
		vi.stubEnv('EMAIL_PREVIEW_DAILY_CAP', '3');
		expect(emailDailyCap()).toBe(3);
	});
});

describe('payment mode in the scheduled functions (W2-E review)', () => {
	it('falls back to the runtime PAYMENTS_MODE where the build inlined none', async () => {
		vi.resetModules();
		vi.stubEnv('PAYMENTS_MODE', 'live');
		const fresh = await import('../../config/payments');
		expect(fresh.PAYMENTS_MODE).toBe('live');
		vi.unstubAllEnvs();
		vi.resetModules();
	});
});
