import { CANCELLATION_FULL, CANCELLATION_WEATHER } from '../config/cancellation';
import { MAX_GUESTS } from '../lib/booking';
import { maxGuestsFor } from '../config/booking';
import { priceSeasonDates } from '../config/season';
import { ALL_PRIVATE_LISTS, PRIVATE_TOURS } from '../config/private';
import { CHILD_MAX_AGE, INFANT_MAX_AGE, PRICE_LIST } from './prices';

/**
 * How the pricing answer names each pay-now private tour (src/config/private.ts
 * is slug-keyed and has no titles; the catalog stays out of the FAQ island).
 * A tour added there without a name here fails privateBoatSentence, so the
 * tests catch it.
 */
const PRIVATE_BOAT_NAMES: Record<string, string> = {
	'blue-cave-hvar-5-islands': 'Blue Cave',
	'golden-horn-brac-hvar': 'Golden Horn',
	'hvar-red-rocks-pakleni': 'Red Rocks',
	'blue-lagoon-morning': 'Blue Lagoon morning',
	'blue-lagoon-afternoon': 'Blue Lagoon afternoon',
	'dubrovnik-one-way': 'Split to Dubrovnik',
	'split-sunset-cruise': 'Sunset Cruise',
};

const euros = (amount: number) => `€${amount.toLocaleString('en-GB')}`;

/**
 * "A private boat is €1,200 on every fixed-route tour, in any season; Create
 * Your Perfect Day is quoted on request." when every tour has one price, or
 * one clause per tour ("a private Blue Cave boat is €1,500 (low season) or
 * €2,000 (peak); …") when they differ.
 */
export function privateBoatSentence(tours: typeof PRIVATE_TOURS = PRIVATE_TOURS, allTours: typeof PRIVATE_TOURS = ALL_PRIVATE_LISTS.tours): string {
	const entries = Object.entries(tours);
	// "Every fixed-route tour" only when every private tour is on sale: in live mode the unconfirmed ones are quotes.
	const everyTour = entries.length > 1 && Object.keys(allTours).every((slug) => Object.hasOwn(tours, slug));
	for (const [slug] of entries) {
		if (!PRIVATE_BOAT_NAMES[slug]) throw new Error(`No FAQ name for the private tour ${slug} (src/data/faq.ts PRIVATE_BOAT_NAMES)`);
	}
	if (!entries.length) return 'Private experiences are quoted on request.';
	const [first] = entries.map(([, { boat }]) => boat);
	const oneFlatPrice = first.low === first.peak && entries.every(([, { boat }]) => boat.low === first.low && boat.peak === first.peak);
	if (oneFlatPrice && everyTour) {
		return `A private boat is ${euros(first.low)} on every fixed-route tour, in any season; Create Your Perfect Day is quoted on request.`;
	}
	// Every price flat, and most tours share one: "€1,200 on every fixed-route tour except the Sunset Cruise (€500)".
	if (everyTour && entries.every(([, { boat }]) => boat.low === boat.peak)) {
		const counts = new Map<number, number>();
		for (const [, { boat }] of entries) counts.set(boat.low, (counts.get(boat.low) ?? 0) + 1);
		const [common, commonCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
		if (commonCount > 1) {
			const others = entries.filter(([, { boat }]) => boat.low !== common).map(([slug, { boat }]) => `the ${PRIVATE_BOAT_NAMES[slug]} (${euros(boat.low)})`);
			return `A private boat is ${euros(common)} on every fixed-route tour except ${others.join(' and ')}, in any season; Create Your Perfect Day is quoted on request.`;
		}
	}
	const list = entries
		.map(([slug, { boat }]) =>
			boat.low === boat.peak
				? `a private ${PRIVATE_BOAT_NAMES[slug]} boat is ${euros(boat.low)}`
				: `a private ${PRIVATE_BOAT_NAMES[slug]} boat is ${euros(boat.low)} (low season) or ${euros(boat.peak)} (peak)`,
		)
		.join('; ');
	return `${list.charAt(0).toUpperCase()}${list.slice(1)}; other private experiences are quoted on request.`;
}

/**
 * The pricing answer, generated from the price data and the season dates
 * (src/data/prices.ts, src/config/season.ts), so it can't drift from what the
 * booking flow charges.
 */
export function pricingAnswer(): string {
	const lines = PRICE_LIST.map(({ label, prices }) => {
		const one = prices.low.adult;
		if ([prices.low.child, prices.peak.adult, prices.peak.child].every((amount) => amount === one)) return `${label}: ${euros(one)} per person in every season.`;
		return `${label}: ${euros(prices.low.adult)} per adult and ${euros(prices.low.child)} per child in low season, ${euros(prices.peak.adult)} and ${euros(prices.peak.child)} in peak season.`;
	});
	return [
		`Group tour prices are per person (children up to ${CHILD_MAX_AGE} pay the child price; infants up to ${INFANT_MAX_AGE} travel free) and depend on the season of your tour date, not the day you book.`,
		`Low season is ${priceSeasonDates('low')}; peak season is ${priceSeasonDates('peak')}.`,
		...lines,
		privateBoatSentence(),
		'When you pick a date in the booking flow, you see the price for that date before you pay.',
	].join(' ');
}

export type FaqCategory = 'booking' | 'changes' | 'guests' | 'bring';

export type FaqItem = {
	category: FaqCategory;
	question: string;
	answer: string;
	link?: { href: string; label: string };
};

export const FAQ_CATEGORIES: { id: FaqCategory; label: string; icon: string }[] = [
	{ id: 'booking', label: 'Booking & price', icon: 'receipt' },
	{ id: 'changes', label: 'Changes & cancellations', icon: 'refresh' },
	{ id: 'guests', label: 'Who can join', icon: 'users' },
	{ id: 'bring', label: 'What to bring', icon: 'list-check' },
];

export const FAQ_ITEMS: FaqItem[] = [
	{
		category: 'booking',
		question: 'What’s included in the price?',
		answer:
			'The boat tour, a professional skipper, fuel, bottled water, snorkelling masks, safety equipment, insurance and VAT. Lunch, restaurant drinks and entrance tickets (such as the Blue Cave ticket) are not included. The sunset cruise lists its own on its tour page.',
	},
	{
		category: 'booking',
		question: 'Do I need to book in advance?',
		answer: `We recommend it, especially in peak season (${priceSeasonDates('peak')}): each departure takes at most ${MAX_GUESTS} persons (${maxGuestsFor('split-sunset-cruise')} on the sunset cruise).`,
		link: { href: '/tours/', label: 'Browse tours' },
	},
	{
		category: 'booking',
		question: 'Do you offer private tours?',
		answer:
			'Yes. Every tour can also be booked privately, and you can design a fully custom day on a private boat, with a flexible itinerary and a more personal experience.',
		link: { href: '/tours/create-perfect-day-private/', label: 'Create your perfect day at sea' },
	},
	{
		category: 'changes',
		question: 'What’s your cancellation policy?',
		answer: `${CANCELLATION_FULL} The same applies to private experiences, which are paid in full at booking. A custom day planned on request follows the terms in its quote.`,
		link: { href: '/legal/cancellation/', label: 'Cancellation policy' },
	},
	{
		category: 'changes',
		question: 'Can the itinerary change, and what if the Blue Cave is closed?',
		answer: `Yes. Sea conditions or weather may mean adjusting stops, skipping a location (such as the Blue Cave if it’s closed due to waves), or rescheduling. Your skipper always puts safety first. ${CANCELLATION_WEATHER}`,
	},
	{
		category: 'changes',
		question: 'What if I’m running late?',
		answer:
			'Please be at the meeting point at least 15 minutes before departure (for the Blue Cave tour, on time for the 07:20 departure). The boat can’t wait, and a late arrival counts as a no-show, without a refund. If you’re delayed, contact us right away.',
		link: { href: '/contact/', label: 'Contact us' },
	},
	{
		category: 'guests',
		question: 'Are the tours suitable for children?',
		answer: 'Yes, children are welcome. Very young children need proper adult supervision on board. For longer tours, please consider the duration and sea conditions for younger kids.',
	},
	{
		category: 'guests',
		question: 'What about pregnancy, back or neck issues, or mobility needs?',
		answer:
			'Because of the boat’s movement at sea, our tours aren’t recommended for pregnant women, guests with back or neck problems, or anyone with a serious medical condition. Some boats can take pushchairs or wheelchairs. Contact us before booking with any health or mobility concerns, so we can arrange the right boat for your needs.',
		link: { href: '/contact/', label: 'Contact us' },
	},
	{
		category: 'guests',
		question: 'Are pets allowed?',
		answer: 'Not on group tours. On request, pets may be allowed on private tours.',
	},
	{
		category: 'bring',
		question: 'What should I bring?',
		answer: 'Swimsuit, towel, sunscreen, sunglasses, hat, camera, and cash or card for lunch or extras.',
	},
	{
		category: 'bring',
		question: 'Can I bring luggage?',
		answer: 'Yes, there’s safe storage space on board.',
	},
	// Listed last so the homepage's four-question preview stays as it was; the
	// FAQ page groups by category, so it shows at the end of "Booking & price".
	{
		category: 'booking',
		question: 'How much do the tours cost? Do prices change by season?',
		answer: pricingAnswer(),
		link: { href: '/tours/', label: 'Browse tours' },
	},
];
