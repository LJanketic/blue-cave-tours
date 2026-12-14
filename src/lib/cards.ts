import type { Destination } from '../data/destinations';
import type { TourDetail } from '../types/tour';
import { privateOnlyFromPrice, showsBestseller } from './tour-display';

/*
 * What a card island needs, and nothing more (spec §6.2.3): the props of a
 * hydrated island are serialised into the page, so they stay slim. No catalog
 * import here, so islands can import the types.
 */

/**
 * A card photo for a Vue island (TourImage.astro can't render there). Island
 * props are serialised into the page, so it's only the srcset (its first
 * candidate is the fallback src) and the alt text: card boxes have a fixed
 * height, so width and height aren't needed against layout shift.
 */
export type CardPhoto = { srcset: string; alt: string };

/** The fallback `src` of a card photo: its srcset's first candidate. */
export function cardPhotoSrc(photo: CardPhoto): string {
	return photo.srcset.split(' ')[0];
}

export type CardBadge = { label: string; tone: 'brand' | 'private' | 'premium' | 'tip' | 'neutral' };

export type TourCardDTO = {
	slug: string;
	title: string;
	/**
	 * Adult "From" price: always the low-season price, whatever the date or
	 * today's season. Left out when the tour is quoted on request.
	 */
	fromPrice?: number;
	priceUnit: TourDetail['priceUnit'];
	durationShort: string;
	durationHours: number;
	/** Left out when false. */
	featured?: boolean;
	/** At most one, already resolved (§6.2.2); left out when there's none. */
	badge?: CardBadge;
	types: TourDetail['types'];
	/** Only the tags a filter uses (half-day, sunset). */
	tags: TourDetail['tags'];
	destinationSlugs: string[];
	/** "+ Blue Cave ticket, paid on site" (mandatory) or an optional fee's line; see feeLabel. */
	feeLabel?: string;
	/** The tagline, lower-cased, searched with the title for ?q= links. */
	searchText: string;
	photo: CardPhoto | null;
};

/** The card's one badge, by priority: Best seller (with evidence) · Our pick · New · Private (private-only tours). */
export function tourCardBadge(tour: Pick<TourDetail, 'badge' | 'types'>, evidence?: string | null): CardBadge | null {
	if (showsBestseller(tour, evidence)) return { label: 'Best seller', tone: 'brand' };
	if (tour.badge === 'pick') return { label: 'Our pick', tone: 'brand' };
	if (tour.badge === 'new') return { label: 'New', tone: 'neutral' };
	if (tour.types.length === 1 && tour.types[0] === 'private') return { label: 'Private', tone: 'private' };
	return null;
}

/**
 * The fee line next to a price. Mandatory on-site fees come first, with a "+"
 * (consumer law, C-23); optional ones follow as plain text, without the "+",
 * since their shortText says they're optional ("Blue Cave entry optional,
 * ticket paid on site"). Most guests add them, so they stay visible.
 */
export function feeLabel(tour: Pick<TourDetail, 'additionalFees'>): string | undefined {
	const mandatory = tour.additionalFees.filter((fee) => fee.mandatory).map((fee) => fee.shortText);
	const optional = tour.additionalFees.filter((fee) => !fee.mandatory).map((fee) => fee.shortText);
	const parts = [mandatory.length ? `+ ${mandatory.join(', ')}` : '', optional.join(', ')].filter(Boolean);
	return parts.length ? parts.join(' · ') : undefined;
}

/**
 * Only the mandatory part of feeLabel ("+ Blue Cave ticket, paid on site"): the
 * tour page's aside shows it under the price (consumer law, C-23), while
 * optional fees stay in the "Additional fees" tile.
 */
export function mandatoryFeeLabel(tour: Pick<TourDetail, 'additionalFees'>): string | undefined {
	return feeLabel({ additionalFees: tour.additionalFees.filter((fee) => fee.mandatory) });
}

/** The card's "From" price: the adult low-season price, or a private-only tour's boat price. */
function fromPriceField(tour: TourDetail): { fromPrice?: number } {
	const price = tour.prices ? tour.prices.low.adult : privateOnlyFromPrice(tour);
	return price === null ? {} : { fromPrice: price };
}

/**
 * The card's data for the islands. Island props are inlined in the page
 * (§6.2.3: ≤ 6 KB for the whole catalog), so empty fields are left out.
 */
export function toTourCardDTO(tour: TourDetail, destinationSlugs: string[], photo: CardPhoto | null): TourCardDTO {
	const badge = tourCardBadge(tour);
	const fee = feeLabel(tour);
	return {
		slug: tour.slug,
		title: tour.title,
		...fromPriceField(tour),
		priceUnit: tour.priceUnit,
		durationShort: tour.durationShort,
		durationHours: tour.durationHours,
		...(tour.featured ? { featured: true } : {}),
		...(badge ? { badge } : {}),
		types: tour.types,
		tags: tour.tags.filter((tag) => FILTER_TAGS.has(tag)),
		destinationSlugs,
		...(fee ? { feeLabel: fee } : {}),
		searchText: tour.tagline.toLowerCase(),
		photo,
	};
}

const FILTER_TAGS = new Set<TourDetail['tags'][number]>(['half-day', 'sunset']);

export type DestinationCardDTO = {
	slug: string;
	name: string;
	region: string;
	shortDescription: string;
	attrs: Destination['attrs'];
	categories: Destination['categories'];
	tourCount: number;
	photo: CardPhoto | null;
	/** The operator's boat time from Split ("~1 h 40 min"), when the destination has one. Compact 2.0 cards. */
	travelTime?: string;
};

export function toDestinationCardDTO(destination: Destination, tourCount: number, photo: CardPhoto | null): DestinationCardDTO {
	return {
		slug: destination.slug,
		name: destination.name,
		region: destination.region,
		shortDescription: destination.shortDescription,
		attrs: destination.attrs,
		categories: destination.categories,
		tourCount,
		photo,
		...(travelTimeOf(destination) && { travelTime: travelTimeOf(destination) }),
	};
}

/** The destination's "Travel time…" fact, if it has one. */
function travelTimeOf(destination: Destination): string | undefined {
	return destination.geo.find((fact) => /^travel time/i.test(fact.label))?.value;
}
