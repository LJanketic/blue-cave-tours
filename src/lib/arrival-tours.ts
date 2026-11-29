import { tours } from '../data/tour-catalog';

/**
 * The tours whose guests come for the departure itself rather than 15 minutes
 * early (`arriveOnTime`, Mare 8 Nov 2026), for the legal pages. Kept out of
 * arrival.ts so the booking islands that use it don't pull in the catalog.
 */
export function arriveOnTimeTours(): { title: string; time: string }[] {
	return tours.flatMap((tour) => tour.departures.filter((d) => d.arriveOnTime).map((d) => ({ title: tour.title, time: d.time })));
}
