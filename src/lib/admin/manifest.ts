import { seatCount } from '../booking';
import { isDeadQuote } from '../bookings/service';
import { onBoard, paidThroughOutdatedDeploy, takesSeats } from '../bookings/capacity';
import { maxGuestsFor, PRIVATE_BOATS_PER_DAY, PRIVATE_TAKES_DEPARTURE } from '../../config/booking';
import { isCharterQuote, type Booking } from '../bookings/store';

export type Departure = {
	key: string;
	tourSlug: string;
	tourTitle: string;
	slot: string;
	/** A private charter: one booking has the whole boat, so it's never shared with a group. */
	private: boolean;
	capacity: number;
	/** Guests on board, demo payments included: the head count for the crew. */
	seatsTaken: number;
	/** Seats the ledger holds (takesSeats): what's no longer for sale. Lower than seatsTaken by demo payments on production and the like. */
	seatsHeld: number;
	adults: number;
	children: number;
	infants: number;
	/** Paid and not cancelled, by surname. */
	passengers: Booking[];
	/** Started but never paid; shown so the boss can chase them. */
	unpaid: Booking[];
	/** Seats taken beyond capacity (0 when the boat isn't overbooked). */
	overBy: number;
	/** The bookings that pushed the departure past capacity, in the order they took their seats. */
	overbookings: Overbooking[];
};

/** A booking that took seats the boat didn't have. */
export type Overbooking = {
	booking: Booking;
	/** How many of this booking's guests are over capacity. */
	seatsOver: number;
	/** Seats taken just before / just after this booking took its seats. */
	seatsBefore: number;
	seatsAfter: number;
	capacity: number;
	/**
	 * A private booking paid when the day's private boats (PRIVATE_BOATS_PER_DAY)
	 * were already taken: it has no boat at all, rather than too few seats.
	 */
	boats?: { takenBefore: number; perDay: number };
};

/**
 * When a booking started counting against the boat: when it was paid, or when
 * staff last put a cancelled booking back. Ties fall back to creation order.
 */
function seatOrder(a: Booking, b: Booking): number {
	const at = (x: Booking) => x.seatsSince ?? x.paidAt ?? x.createdAt;
	// A booking paid when the boat had just sold out (capacity.ts) lost that race: it goes last, so it's the one named.
	const late = (x: Booking) => (x.overbookedAtPayment && !x.seatsSince ? 1 : 0);
	return late(a) - late(b) || at(a).localeCompare(at(b)) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

/**
 * Replays the passengers in the order they took their seats, so the booking
 * that crossed capacity (and every one after it) is named, e.g. 13 of 14
 * taken, then a booking for 4 arrives: that booking is 3 seats over.
 */
function findOverbookings(passengers: Booking[], capacity: number): Overbooking[] {
	const result: Overbooking[] = [];
	let taken = 0;
	// Only what holds seats in the ledger (takesSeats): a demo payment on production sails on the list but leaves its seats for sale.
	for (const booking of passengers.filter(takesSeats).sort(seatOrder)) {
		const seatsBefore = taken;
		taken += seatCount(booking);
		if (taken > capacity) {
			result.push({ booking, seatsOver: taken - Math.max(seatsBefore, capacity), seatsBefore, seatsAfter: taken, capacity });
		}
	}
	return result;
}

/**
 * The day's private boats (PRIVATE_BOATS_PER_DAY), handed out in the order the
 * private bookings took them: a booking paid on the site once they were all
 * taken has no boat, and is named like an overbooking. Charter quotes take a
 * boat but are never flagged: staff quoted them knowing the fleet.
 */
function findBoatlessPrivate(departures: Departure[]): void {
	const perDay = PRIVATE_BOATS_PER_DAY;
	// As in the ledger: demo data, demo payments on production and outdated deploys take no boat.
	const held = departures
		// A private sunset takes its own departure's seats, not one of the day's private boats (PRIVATE_TAKES_DEPARTURE).
		.filter((d) => d.private && !PRIVATE_TAKES_DEPARTURE.has(d.tourSlug))
		.flatMap((d) => d.passengers.filter(takesSeats).map((booking) => ({ booking, departure: d })));
	let takenBefore = 0;
	for (const { booking, departure } of held.sort((a, b) => seatOrder(a.booking, b.booking))) {
		if (takenBefore >= perDay && !isCharterQuote(booking)) {
			const seats = seatCount(booking);
			departure.overBy = seats;
			departure.overbookings = [{ booking, seatsOver: seats, seatsBefore: 0, seatsAfter: seats, capacity: 0, boats: { takenBefore, perDay } }];
		}
		takenBefore++;
	}
}

/** One card per tour + departure time on the given date, earliest first. */
export function departuresOn(date: string, all: Booking[]): Departure[] {
	const byKey = new Map<string, Departure>();
	for (const booking of all) {
		// A replaced, withdrawn or expired charter quote is no boat at all.
		if (booking.date !== date || isDeadQuote(booking)) continue;
		// A private charter is its own boat: its own card, never counted against the group departure.
		const isPrivate = booking.kind === 'private';
		const key = isPrivate ? `private:${booking.id}|${booking.slot}` : `${booking.tourSlug}|${booking.slot}`;
		let departure = byKey.get(key);
		if (!departure) {
			departure = {
				key,
				tourSlug: booking.tourSlug,
				tourTitle: booking.tourTitle,
				slot: booking.slot,
				private: isPrivate,
				// Seats sold online per departure (12 on the sunset cruise), pending the operator (Q15, src/config/booking.ts).
				capacity: maxGuestsFor(booking.tourSlug),
				seatsTaken: 0,
				seatsHeld: 0,
				adults: 0,
				children: 0,
				infants: 0,
				passengers: [],
				unpaid: [],
				overBy: 0,
				overbookings: [],
			};
			byKey.set(key, departure);
		}
		// On the boat, demo data included: the manifest shows who sails, the ledger (capacity.ts) what's for sale.
		if (onBoard(booking)) {
			departure.passengers.push(booking);
			departure.seatsTaken += seatCount(booking);
			if (takesSeats(booking)) departure.seatsHeld += seatCount(booking);
			departure.adults += booking.adults;
			departure.children += booking.children;
			departure.infants += booking.infants;
		} else if (booking.paymentStatus !== 'paid' && booking.status === 'pending_payment') {
			departure.unpaid.push(booking);
		}
	}
	const departures = [...byKey.values()].filter((d) => d.passengers.length || d.unpaid.length);
	for (const d of departures) {
		// A private boat has no seats to sell: its capacity is its own party, so "seats free" never counts it.
		if (d.private) d.capacity = d.seatsTaken || seatCount(d.unpaid[0] ?? { adults: 0, children: 0 });
		// Over capacity by the seats the ledger holds, not the head count.
		d.overBy = Math.max(0, d.seatsHeld - d.capacity);
		d.overbookings = findOverbookings(d.passengers, d.capacity);
	}
	findBoatlessPrivate(departures);
	for (const d of departures) d.passengers.sort((a, b) => a.lastName.localeCompare(b.lastName));
	return departures.sort((a, b) => (a.slot || '99').localeCompare(b.slot || '99') || a.tourTitle.localeCompare(b.tourTitle));
}

/** Every booking that overbooked its departure, by booking id, across all dates. */
export function overbookingsById(all: Booking[]): Map<string, Overbooking> {
	const byId = new Map<string, Overbooking>();
	for (const date of new Set(all.map((b) => b.date))) {
		for (const departure of departuresOn(date, all)) {
			for (const o of departure.overbookings) byId.set(o.booking.id, o);
		}
	}
	return byId;
}

/** Overbooked departures from `fromDate` on, soonest first. */
export function overbookedDepartures(all: Booking[], fromDate: string): { date: string; departure: Departure }[] {
	const dates = [...new Set(all.map((b) => b.date))].filter((d) => d >= fromDate).sort();
	return dates.flatMap((date) => departuresOn(date, all).filter((d) => d.overBy > 0).map((departure) => ({ date, departure })));
}

/**
 * Paid bookings recorded by an outdated deploy (B3, capacity.ts GATE_CUTOVER)
 * that haven't been cancelled, soonest trip first. They hold no seats in the
 * ledger, so staff check each payment before the trip.
 */
export function outdatedDeployPayments(all: Booking[]): Booking[] {
	return all.filter((b) => onBoard(b) && paidThroughOutdatedDeploy(b)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

/** Digits-only number for wa.me links, or null when there's nothing dialable. */
export function whatsappNumber(phone: string): string | null {
	const digits = phone.replace(/[^\d]/g, '');
	return digits.length >= 7 ? digits : null;
}
