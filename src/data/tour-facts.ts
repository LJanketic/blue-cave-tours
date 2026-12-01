import type { Departure } from '../types/tour';

/**
 * The few tour facts the day-before reminder needs (W2-E), copied from the
 * catalog (src/data/tour-catalog.ts). The reminder is sent by the hourly
 * scheduled function, which Netlify bundles without Astro, and the catalog
 * imports astro:assets for its photos, so it can't be used there.
 * src/lib/email/reminder.test.ts fails when this drifts from the catalog:
 * after changing a tour's departures, bring list or meeting point, update it.
 */
export type TourFacts = {
	departures: Departure[];
	whatToBring: string[];
	riva: boolean;
};

export const TOUR_FACTS: Readonly<Record<string, TourFacts>> = {
	'blue-cave-hvar-5-islands': {
		departures: [{ time: '07:20', arriveOnTime: true }],
		whatToBring: ['Swimwear', 'towel', 'sunscreen', 'cash for the cave ticket and lunch', 'light jacket for cooler sea breezes'],
		riva: true,
	},
	'golden-horn-brac-hvar': {
		departures: [{ time: '09:00', checkIn: '08:45' }],
		whatToBring: ['Swimwear', 'towel', 'sunscreen', 'cash for lunch', 'light jacket for cooler sea breezes'],
		riva: true,
	},
	'hvar-red-rocks-pakleni': {
		departures: [{ time: '09:00' }],
		whatToBring: ['Swimwear', 'towel', 'sunscreen', 'cash for lunch', 'light jacket for cooler sea breezes'],
		riva: true,
	},
	'blue-lagoon-morning': {
		departures: [{ time: '09:30', checkIn: '09:15' }],
		whatToBring: ['Swimwear', 'towel', 'sunscreen', 'cash for lunch', 'light jacket for cooler sea breezes'],
		riva: true,
	},
	'blue-lagoon-afternoon': {
		departures: [{ time: '14:30', checkIn: '14:15' }],
		whatToBring: ['Swimwear', 'towel', 'sunscreen', 'cash for lunch', 'light jacket for cooler sea breezes'],
		riva: true,
	},
	'dubrovnik-one-way': {
		departures: [{ time: '08:00' }],
		whatToBring: ['Swimwear', 'towel', 'sunscreen', 'cash for lunch', 'light jacket for cooler sea breezes'],
		riva: true,
	},
	'split-sunset-cruise': {
		departures: [{ time: '18:00', dates: [['05-01', '05-15'], ['09-01', '09-15']] }, { time: '18:15', dates: [['08-21', '08-31']] }, { time: '18:30', dates: [['08-11', '08-20']] }, { time: '18:45', dates: [['08-01', '08-10']] }, { time: '19:00', dates: [['05-16', '07-31']] }],
		whatToBring: ['Swimwear', 'towel', 'sunscreen', 'light jacket for cooler sea breezes'],
		riva: true,
	},
	'create-perfect-day-private': {
		departures: [],
		whatToBring: ['Swimsuit and towel', 'Sunscreen and sunglasses', 'Hat or cap', 'Camera or smartphone', 'Cash or card for lunch and extras', 'Light jacket for cooler sea breezes', 'Water shoes or sandals (optional)', 'Small bag or backpack for personal items'],
		riva: true,
	},
};
