import { EMAIL_SIGN_OFF, MEETING_POINT_LABEL, MEETING_POINT_MAP_URL, SITE_EMAIL, SITE_NAME, SITE_PHONE_DISPLAY } from '../../config/site';
import { WEATHER_UPDATE_NOTE } from '../../config/cancellation';
import { durationLabel } from '../../config/charter';
import { ALL_PRIVATE_LISTS } from '../../config/private';
import { TOUR_FACTS } from '../../data/tour-facts';
import { formatBookingDate, guestSummaryFromCounts } from '../booking';
import type { Booking } from '../bookings/store';
import { arrivalNote } from './arrival-note';
import { escapeHtml, layout, LINK_COLOR, paragraph, rowsText, section, type Row } from './layout';
import type { EmailMessage } from './send';

/*
 * The day-before reminder (W2-E), after Ivan's design boards 09f (group) and
 * 09f-b (private): "See you tomorrow!", the booking, when to be there, the
 * weather line and what to bring. Only facts the site already has: the
 * arrival rule of the confirmation email, the tour's own bring list and the
 * operator's weather sentence, not the board's sample forecast or flag.
 *
 * Catalog-free (src/data/tour-facts.ts), because the hourly scheduled
 * function sends it and Netlify bundles that without Astro.
 */

/** "Add-ons" on the private reminder: the extras among the booking's line items, by label. */
function extrasLabel(booking: Booking): string {
	const extras = new Set(ALL_PRIVATE_LISTS.extras.map((extra) => extra.label));
	return (booking.lineItems ?? []).filter((item) => extras.has(item.label)).map((item) => item.label).join(', ');
}

export function bookingReminderEmail(booking: Booking, siteOrigin: string): EmailMessage {
	const facts = TOUR_FACTS[booking.tourSlug];
	const privateTrip = booking.kind === 'private';
	const date = formatBookingDate(booking.date);
	const meeting = facts?.riva === false ? null : MEETING_POINT_LABEL;
	const departure = booking.slot ? (meeting && !booking.pickup ? `${booking.slot} — ${meeting}` : booking.slot) : 'Time confirmed by email';
	const note = arrivalNote(booking, facts?.departures);
	const bring = facts?.whatToBring ?? [];
	const website = siteOrigin.replace(/^https?:\/\//, '');

	const rows: Row[] = [
		['Booking ref', booking.ref],
		['Tour', booking.tourTitle],
		['Date', date],
		['Departure', departure],
		...(privateTrip && booking.durationHours ? ([['Duration', durationLabel(booking.durationHours)]] as Row[]) : []),
		...(booking.pickup ? ([['Pick-up', booking.pickup]] as Row[]) : meeting ? ([['Meeting point', meeting, { href: MEETING_POINT_MAP_URL, hint: 'Open in Google Maps' }]] as Row[]) : []),
		['Guests', guestSummaryFromCounts(booking.adults, booking.children, booking.infants)],
		...(privateTrip && extrasLabel(booking) ? ([['Add-ons', extrasLabel(booking)]] as Row[]) : []),
	];
	const lede = privateTrip
		? `Your private trip on the water is almost here, ${booking.firstName}. Your boat is ready and waiting.`
		: `Your ${booking.tourTitle} day is almost here, ${booking.firstName}. Here's everything you need.`;

	const subject = `See you tomorrow – ${booking.tourTitle}, ${date}`;
	const signature =
		`${escapeHtml(EMAIL_SIGN_OFF)} · ${escapeHtml(SITE_NAME)} · Split, Croatia<br>` +
		`<a href="${escapeHtml(siteOrigin)}" style="color:${LINK_COLOR}">${escapeHtml(website)}</a> · ${escapeHtml(SITE_PHONE_DISPLAY)} · ${escapeHtml(SITE_EMAIL)}<br>` +
		`You're receiving this email because you booked a tour at ${escapeHtml(website)}.`;
	const bringHtml = bring.length ? paragraph(`<strong>What to bring</strong><br>${bring.map((item) => `✓ ${escapeHtml(item)}`).join('<br>')}`) : '';
	const html = layout(
		'See you tomorrow!',
		escapeHtml(lede),
		section(privateTrip ? 'Your private tour' : 'Your tour', rows) + paragraph(escapeHtml(note)) + paragraph(escapeHtml(WEATHER_UPDATE_NOTE)) + bringHtml + paragraph('<strong>See you aboard!</strong>'),
		{ title: subject, footer: signature },
	);
	const text = [
		'See you tomorrow!',
		'',
		lede,
		'',
		rowsText(rows),
		'',
		note,
		'',
		WEATHER_UPDATE_NOTE,
		'',
		...(bring.length ? ['What to bring:', ...bring.map((item) => `- ${item}`), ''] : []),
		'See you aboard!',
		'',
		`${EMAIL_SIGN_OFF} · ${SITE_NAME} · Split, Croatia`,
		`${website} · ${SITE_PHONE_DISPLAY} · ${SITE_EMAIL}`,
	].join('\n');

	return { kind: 'booking_reminder', to: booking.email, replyTo: null, subject, html, text, relatedId: booking.id };
}
