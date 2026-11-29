/**
 * Cancellation policy: the three figures, and every string built from them, for
 * the booking flow, tour pages, FAQ, emails and the legal pages. Wording follows
 * the operator's Terms & Conditions of 19.10.2026 (sections 4 and 5).
 */

/** Free cancellation up to this many hours before departure. */
export const CANCELLATION_HOURS = 48;

/** After a weather cancellation, the refund is paid within this many days. */
export const WEATHER_REFUND_DAYS = 30;

export const CANCELLATION_SHORT = `Free cancellation up to ${CANCELLATION_HOURS}h before departure`;

/** The tour page's booking card (board 03): the short form of CANCELLATION_SHORT. */
export const CANCELLATION_CARD = `Free cancellation up to ${CANCELLATION_HOURS}h before`;

/**
 * Private experiences: paid in full at booking, free cancellation up to 48 h,
 * like group tours (Mare, 5 Nov 2026; legal/cancellation §3). Pending her
 * one-line confirmation (Q1) before payments go live.
 */
export const CANCELLATION_PRIVATE_SHORT = CANCELLATION_CARD;
export const CANCELLATION_PRIVATE_HREF = '/legal/cancellation/#private';

/** Create Your Perfect Day (a custom day on request): legal/cancellation §3 says its terms are in the quote. */
export const CANCELLATION_CUSTOM_DAY_SHORT = 'Cancellation terms are in your quote';

export const CANCELLATION_WINDOW = `${CANCELLATION_HOURS} hours`;

export const CANCELLATION_FULL_PREFIX = 'Free cancellation up to ';
export const CANCELLATION_FULL_SUFFIX = ` before departure. Cancellations within ${CANCELLATION_HOURS} hours are non-refundable. If we cancel for bad weather, technical issues or force majeure, you choose: free rescheduling, an alternative tour, or a full refund (paid within ${WEATHER_REFUND_DAYS} days).`;

/**
 * The full policy as plain text, built from PREFIX/WINDOW/SUFFIX. The FAQ and
 * emails render this string; the booking review page renders the same three
 * parts with the window in bold (board 06a).
 */
export const CANCELLATION_FULL = `${CANCELLATION_FULL_PREFIX}${CANCELLATION_WINDOW}${CANCELLATION_FULL_SUFFIX}`;

/**
 * The guest-facing weather line after booking: the payment success page and the
 * confirmation email (ClickUp "Weather update", 6 Nov 2026, Mare's sentence).
 * The figures stay in CANCELLATION_WEATHER and the legal page.
 */
export const WEATHER_UPDATE_NOTE = "We'll contact you before departure if conditions change. If cancelled, you get a full refund or free rescheduling.";

// No notice period: the earlier "at least 4 hours" came from no operator doc (C10).
export const CANCELLATION_WEATHER = `If we cancel for safety reasons, we'll let you know before departure. You choose: move to the next available date, switch to an alternative tour, or take a full refund, paid within ${WEATHER_REFUND_DAYS} days.`;
