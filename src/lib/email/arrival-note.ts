import type { Booking } from '../bookings/store';
import type { Departure } from '../../types/tour';
import { arrivalFor, DEFAULT_MINUTES_EARLY } from '../arrival';

/**
 * When and where the guest should be, in the owner's wording, for the
 * confirmation email and the day-before reminder (one sentence for both).
 * Same rule as the confirmation page (src/lib/arrival.ts): Blue Cave guests
 * come for the departure itself; a check-in at another offset is spelled out.
 * Catalog-free (the departures are passed in), so the hourly function can use it.
 */
export function arrivalNote(booking: Pick<Booking, 'kind' | 'slot' | 'pickup'>, departures: readonly Departure[] | undefined): string {
	const arrival = arrivalFor(departures, booking.slot);
	const onTimeAt = arrival?.minutesEarly === 0 ? arrival.time : null;
	const early = arrival && arrival.minutesEarly > 0 && arrival.minutesEarly !== DEFAULT_MINUTES_EARLY ? `by ${arrival.time}, ${arrival.minutesEarly} minutes before departure` : null;
	if (booking.pickup) return `The boat and skipper are yours for the day. We pick you up at ${booking.pickup}, and confirm the pick-up time with you before your departure.`;
	if (booking.kind === 'private') {
		return `The boat and skipper are yours for the day. Please be at the meeting point ${onTimeAt ? `on time for your ${onTimeAt} departure` : (early ?? '15 minutes before departure')}, so you get every minute of your day.`;
	}
	return `As you'll be joining a group, please be at the meeting point ${onTimeAt ? `on time for the ${onTimeAt} departure` : (early ?? 'at least 15 minutes before departure')}. The boat can't wait, and we don't want to keep your fellow travelers waiting.`;
}
