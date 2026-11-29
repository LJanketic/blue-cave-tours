import { PHOTO } from './tour-photos';
import { seasonLabel } from '../config/season';

export type GeoFact = {
	label: string;
	value: string;
};

export type NearbyStop = {
	slug: string;
	name: string;
	distance: string;
	icon: string;
};

export type DestinationAttr = {
	/** Tabler icon suffix, e.g. `swimming` → `ti-swimming` */
	icon: string;
	label: string;
};

/** Optional "tip"-styled highlight pill shown on the detail hero overlay. */
export type DestinationTipTag = {
	/** Tabler icon suffix, e.g. `sun` → `ti-sun` */
	icon: string;
	label: string;
};

export type DestinationCategory = 'island' | 'coastal-town' | 'cave-nature' | 'swimming';

/** A Google Maps search link, the same URL format as MEETING_POINT_MAP_URL; opens the Maps app on phones. */
function mapSearchUrl(query: string): string {
	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export type Destination = {
	slug: string;
	name: string;
	region: string;
	/** Tabler icon suffix, e.g. `droplet` → `ti-droplet` */
	icon: string;
	shortDescription: string;
	intro: string;
	tags: string[];
	/** One line for the homepage bento; built from the tags until the owner writes one. */
	tagline: string;
	/** Destinations-page filters. */
	categories: DestinationCategory[];
	/** Homepage bento position; unset tiles follow in catalog order. */
	bentoOrder?: number;
	mapUrl: string;
	/** Optional single "tip" pill highlighted on the detail hero image. */
	tipTag?: DestinationTipTag;
	attrs: DestinationAttr[];
	highlights: { icon: string; text: string }[];
	/** Month scores Jan–Dec: 0 off-season, 1 good, 2 very good, 3 peak */
	bestTimeMonths: [number, number, number, number, number, number, number, number, number, number, number, number];
	bestTimeNote: string;
	geo: GeoFact[];
	nearby: NearbyStop[];
	insiderTips: [string, string, string];
	imagePhotoId: keyof typeof PHOTO;
	featured: boolean;
	tourSlugs: string[];
};

export const destinations: Destination[] = [
	{
		slug: 'blue-cave',
		bentoOrder: 1,
		name: 'Blue Cave (Biševo)',
		region: 'Central Dalmatia · Vis archipelago',
		tagline: 'Cave · Swimming · Must-see',
		categories: ['cave-nature', 'swimming'],
		mapUrl: mapSearchUrl('Blue Cave, Biševo, Croatia'),
		icon: 'droplet',
		shortDescription:
			'The famous sea cave on Biševo where sunlight turns the water an unreal electric blue, the headline stop on our cave-focused routes.',
		intro:
			'The Blue Cave on Biševo island is one of the Adriatic’s best-known natural sights. On calm mornings, sunlight refracts through an underwater opening and floods the chamber with luminous blue light. We reach it by speedboat from Split, timing the visit around official opening hours and sea conditions, because the cave is worth the planning.',
		tags: ['Cave', 'Swimming', 'Must-see'],
		tipTag: { icon: 'clock', label: 'Best in the morning calm' },
		attrs: [
			{ icon: 'droplet', label: 'Sea cave' },
			{ icon: 'ticket', label: 'Ticket on-site' },
			{ icon: 'cloud-storm', label: 'Weather-dependent' },
		],
		highlights: [
			{ icon: 'droplet', text: 'Iconic blue light inside the cave chamber' },
			{ icon: 'building-fortress', text: 'Reached by speedboat straight from Split' },
			{ icon: 'leaf', text: 'Best experienced in morning calm' },
			{ icon: 'glass-full', text: 'Part of our flagship island-hopping days' },
			{ icon: 'beach', text: 'Professional crew handles timing and logistics' },
			{ icon: 'moon-stars', text: 'Combine with Vis bays on the same tour' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote:
			'May through September offers the most reliable calm seas for cave entry. July and August are busiest. Book early for morning slots.',
		geo: [
			{ label: 'Distance from Split', value: '~50 km by sea' },
			{ label: 'Travel time by boat', value: '~1 h 40 min' }, // Mare, 6 Nov 2026 (Q12)
			{ label: 'Island', value: 'Biševo, near Vis' },
			{ label: 'How we get there', value: 'Speedboat via Vis channel' },
		],
		nearby: [
			{ slug: 'vis', name: 'Vis island', distance: '~20 min', icon: 'building-lighthouse' },
			{ slug: 'hvar', name: 'Hvar town', distance: '~1 hour', icon: 'building-castle' },
			{ slug: 'pakleni', name: 'Pakleni islands', distance: '~1.5 hours', icon: 'beach' },
		],
		insiderTips: [
			'Arrive early in the season (May–June) for fewer queues at the cave entrance. The light is just as vivid.',
			'Bring a light layer; the cave interior is cooler than the open deck even on hot days.',
			'Cave tickets are often paid on-site in cash. Your crew will explain amounts and timing before you arrive.',
		],
		imagePhotoId: 'blueCave',
		featured: true,
		tourSlugs: ['blue-cave-hvar-5-islands', 'create-perfect-day-private'],
	},
	{
		slug: 'vis',
		bentoOrder: 6,
		name: 'Vis island',
		region: 'Central Dalmatia · Outer islands',
		tagline: 'Island · Swimming · Hidden bays',
		categories: ['island', 'swimming'],
		mapUrl: mapSearchUrl('Vis island, Croatia'),
		icon: 'building-lighthouse',
		shortDescription:
			'Remote, unhurried Vis: gateway to the Blue Cave, home to Stiniva Cove, and one of the Adriatic’s most authentic island atmospheres.',
		intro:
			'Vis sits further from the mainland than Hvar or Brač, which kept it quieter for decades. Today it’s the anchor for Blue Cave visits and some of the clearest swim stops on our routes. Think Stiniva’s emerald cove, hidden bays, and a town that still feels like a working island rather than a postcard set.',
		tags: ['Island', 'Swimming', 'Hidden bays'],
		tipTag: { icon: 'beach', label: 'Home to Stiniva Cove' },
		attrs: [
			{ icon: 'building-lighthouse', label: 'Remote island' },
			{ icon: 'swimming', label: 'Swim stops' },
			{ icon: 'droplet', label: 'Blue Cave gateway' },
		],
		highlights: [
			{ icon: 'droplet', text: 'Stiniva Cove, one of Croatia’s most famous beaches' },
			{ icon: 'building-fortress', text: 'Crystal-clear water away from mainland crowds' },
			{ icon: 'leaf', text: 'Authentic Vis town with local restaurants' },
			{ icon: 'glass-full', text: 'Natural stopover on cave-focused full-day tours' },
			{ icon: 'beach', text: 'Excellent snorkelling in sheltered coves' },
			{ icon: 'moon-stars', text: 'Panoramic coastal cruising en route from Split' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote:
			'June and September balance warm water with calmer crossings. Peak summer is stunning but plan for longer travel legs on busy days.',
		geo: [
			{ label: 'Distance from Split', value: '~45 km by sea' },
			{ label: 'Travel time by boat', value: '~1.5 hours' },
			{ label: 'Island size', value: '~90 km²' },
			{ label: 'How we get there', value: 'Open-sea crossing from Split' },
		],
		nearby: [
			{ slug: 'blue-cave', name: 'Blue Cave, Biševo', distance: '~20 min', icon: 'droplet' },
			{ slug: 'hvar', name: 'Hvar island fields', distance: '~45 min', icon: 'building-castle' },
			{ slug: 'pakleni', name: 'Pakleni islands', distance: '~1 hour', icon: 'beach' },
		],
		insiderTips: [
			'Stiniva is best photographed from the boat. The beach itself is a steep walk down if you go ashore.',
			'Vis town has excellent lunch spots; ask the crew which restaurants are open on the day you visit.',
			'The open-sea leg can feel lively on windy days. Sit aft or in the cabin if you’re prone to seasickness.',
		],
		imagePhotoId: 'stiniva',
		featured: false,
		tourSlugs: ['blue-cave-hvar-5-islands', 'create-perfect-day-private'],
	},
	{
		slug: 'hvar',
		bentoOrder: 2,
		name: 'Hvar island',
		region: 'Central Dalmatia · Hvar archipelago',
		tagline: 'Island · Culture · Swimming',
		categories: ['island', 'swimming'],
		mapUrl: mapSearchUrl('Hvar, Croatia'),
		icon: 'sun',
		shortDescription:
			'Croatia’s sunniest island: lavender hills, Venetian architecture, and a harbour that buzzes from morning espresso to late evening.',
		intro:
			'Hvar town is the Adriatic at its most glamorous: a hilltop fortress, marble streets, and yachts lined along the riva. Our tours give you time ashore or in the harbour depending on the schedule, enough to wander, swim nearby, and feel the island’s energy without rushing the open-sea legs that get you there.',
		tags: ['Island', 'Culture', 'Swimming'],
		tipTag: { icon: 'sun', label: 'Sunniest island in Croatia' },
		attrs: [
			{ icon: 'building-castle', label: 'Historic town' },
			{ icon: 'building-fortress', label: 'Fortress views' },
			{ icon: 'anchor', label: 'Lively harbour' },
		],
		highlights: [
			{ icon: 'droplet', text: 'Venetian-era old town and waterfront promenade' },
			{ icon: 'building-fortress', text: 'Fortica fortress with panoramic views' },
			{ icon: 'leaf', text: 'Sunniest island in Croatia, reliable summer weather' },
			{ icon: 'glass-full', text: 'Gateway to the Pakleni island chain' },
			{ icon: 'beach', text: 'Excellent local wine and seafood ashore' },
			{ icon: 'moon-stars', text: 'Iconic stop on our Hvar, Red Rocks & Pakleni tour' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote:
			'May, June, and September offer warm seas with fewer crowds than July–August. Lavender fields peak in early summer.',
		geo: [
			{ label: 'Distance from Split', value: '~40 km by sea' },
			{ label: 'Travel time by boat', value: '~1–1.5 hours' },
			{ label: 'Island length', value: '~68 km' },
			{ label: 'How we get there', value: 'Speedboat via Hvar channel' },
		],
		nearby: [
			{ slug: 'pakleni', name: 'Pakleni islands', distance: '~15 min', icon: 'beach' },
			{ slug: 'blue-cave', name: 'Blue Cave, Biševo', distance: '~1 hour', icon: 'droplet' },
			{ slug: 'vis', name: 'Vis island', distance: '~45 min', icon: 'building-lighthouse' },
		],
		insiderTips: [
			'The fortress walk takes about twenty minutes from the main square. Go late afternoon for the best light.',
			'Arriving by boat puts you right in the old town; ferry passengers walk further from the main action.',
			'If the town feels busy, the crew often knows quieter swim spots on the Pakleni side. Just ask.',
		],
		imagePhotoId: 'hvar',
		featured: true,
		tourSlugs: [
			'blue-cave-hvar-5-islands',
			'golden-horn-brac-hvar',
			'hvar-red-rocks-pakleni',
			'dubrovnik-one-way',
			'create-perfect-day-private',
		],
	},
	{
		slug: 'pakleni',
		bentoOrder: 4,
		name: 'Pakleni islands',
		region: 'Central Dalmatia · Hvar archipelago',
		tagline: 'Swimming · Snorkelling · Island chain',
		categories: ['island', 'swimming'],
		mapUrl: mapSearchUrl('Pakleni Islands, Croatia'),
		icon: 'beach',
		shortDescription:
			'A chain of small islands off Hvar: turquoise bays, pine-shaded coves, and the best swimming near Hvar without the harbour crowds.',
		intro:
			'The Pakleni (Paklinski) islands are where locals take their boats on weekends: shallow turquoise water, rocky coves, and pine trees down to the shore. Our Hvar-focused routes anchor here for extended swim breaks, the kind of stop where you forget about the clock until the crew calls everyone back aboard.',
		tags: ['Swimming', 'Snorkelling', 'Island chain'],
		tipTag: { icon: 'droplet', label: 'Best swimming near Hvar' },
		attrs: [
			{ icon: 'droplet', label: 'Turquoise bays' },
			{ icon: 'swimming', label: 'Swim stops' },
			{ icon: 'map-pin', label: 'Near Hvar' },
		],
		highlights: [
			{ icon: 'droplet', text: 'Some of the clearest water in the Hvar archipelago' },
			{ icon: 'building-fortress', text: 'Multiple bays: Palmižana, Vinogradišće, and more' },
			{ icon: 'leaf', text: 'Perfect snorkelling in calm, shallow coves' },
			{ icon: 'glass-full', text: 'Natural complement to Hvar town on full-day tours' },
			{ icon: 'beach', text: 'Pine shade and limestone cliffs framing every bay' },
			{ icon: 'moon-stars', text: 'Less crowded than Hvar’s main harbour beaches' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote:
			'Water warms from May onward. Morning visits on peak-season days mean calmer anchorages before afternoon boat traffic builds.',
		geo: [
			{ label: 'Distance from Split', value: '~40 km by sea' },
			{ label: 'Travel time from Split', value: '~1.5 hours' },
			{ label: 'From Hvar town', value: '~2–5 km, 10–20 min by boat' },
			{ label: 'How we get there', value: 'Short hop from Hvar channel' },
		],
		nearby: [
			{ slug: 'hvar', name: 'Hvar town', distance: '~15 min', icon: 'building-castle' },
			{ slug: 'blue-lagoon', name: 'Blue Lagoon', distance: '~45 min', icon: 'swimming' },
			{ slug: 'vis', name: 'Vis island', distance: '~1 hour', icon: 'building-lighthouse' },
		],
		insiderTips: [
			'Palmižana has a marina restaurant if you want a long lunch. Tell the crew when you board if you’re interested.',
			'Reef-safe sunscreen helps protect the shallow bays where everyone swims and snorkels.',
			'The water looks inviting everywhere. Follow the crew’s pick for the day’s safest anchorage.',
		],
		imagePhotoId: 'pakleni',
		featured: false,
		tourSlugs: [
			'blue-cave-hvar-5-islands',
			'golden-horn-brac-hvar',
			'hvar-red-rocks-pakleni',
			'create-perfect-day-private',
		],
	},
	{
		slug: 'blue-lagoon',
		bentoOrder: 3,
		name: 'Blue Lagoon',
		region: 'Central Dalmatia · Drvenik Veli area',
		tagline: 'Swimming · Half-day · Snorkelling',
		categories: ['swimming'],
		mapUrl: mapSearchUrl('Blue Lagoon, Drvenik Veli, Croatia'),
		icon: 'swimming',
		shortDescription:
			'Shallow turquoise lagoon near Drvenik Veli, the centrepiece of our half-day tours and a swim stop on selected full-day routes.',
		intro:
			'The Blue Lagoon near Drvenik Veli is exactly what the name promises: shallow, luminous water over white sand, ringed by small islets. It’s close enough to Split for a relaxed half-day but feels worlds away from the city. Our morning and afternoon slots maximise swim time without the long open-sea legs of a full island-hopping day.',
		tags: ['Swimming', 'Half-day', 'Snorkelling'],
		tipTag: { icon: 'clock', label: 'Great for a relaxed half-day' },
		attrs: [
			{ icon: 'swimming', label: 'Shallow lagoon' },
			{ icon: 'clock', label: 'Half-day tours' },
			{ icon: 'users', label: 'Family-friendly' },
		],
		highlights: [
			{ icon: 'droplet', text: 'Calm, shallow water ideal for swimming and snorkelling' },
			{ icon: 'building-fortress', text: 'Morning and afternoon departure options' },
			{ icon: 'leaf', text: 'Short boat ride from Split, maximum time in the water' },
			{ icon: 'glass-full', text: 'Perfect introduction to Adriatic boat touring' },
			{ icon: 'moon-stars', text: 'Consistently clear water in summer months' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote:
			'June through September is prime lagoon season. Morning tours offer softer light; afternoon slots suit late risers.',
		geo: [
			{ label: 'Distance from Split', value: '~15 km by sea' },
			{ label: 'Travel time by boat', value: '~25–30 min' }, // Mare, 6 Nov 2026 (Q12)
			{ label: 'Area', value: 'Drvenik Veli' },
			{ label: 'How we get there', value: 'Coastal run from Split harbour' },
		],
		nearby: [
			{ slug: 'pakleni', name: 'Pakleni islands', distance: '~45 min', icon: 'beach' },
			{ slug: 'hvar', name: 'Hvar island', distance: '~1 hour', icon: 'building-castle' },
		],
		insiderTips: [
			'Half-day tours mean less packing. Still bring sunscreen, towel, and a water bottle.',
			'Morning slots tend to have fewer boats in the lagoon; afternoons are quieter on weekdays.',
			'Want a full day instead? The Blue Cave, Hvar & 5 islands and Golden Horn tours go further out to the islands.',
		],
		imagePhotoId: 'blueLagoon',
		featured: true,
		tourSlugs: ['blue-lagoon-morning', 'blue-lagoon-afternoon'],
	},
	{
		slug: 'zlatni-rat',
		bentoOrder: 5,
		// The slug stays (links, redirects); the name follows the 20 Oct handoff.
		name: 'Brač & Zlatni Rat',
		region: 'Central Dalmatia · Brač island',
		tagline: 'Beach · Swimming · Iconic shape',
		categories: ['cave-nature', 'swimming'],
		mapUrl: mapSearchUrl('Zlatni Rat beach, Bol, Croatia'),
		icon: 'beach',
		shortDescription:
			'The iconic Golden Horn Beach on Brač Island, known for its striking shape and crystal-clear water, the centrepiece of our Golden Horn, Brač and Hvar tour.',
		intro:
			'Zlatni Rat, the "Golden Horn," is Brač Island’s famous shifting-shape beach, its tip curving with the current and wind. Fine white pebbles slope into clear, shallow water that makes it one of the most photographed beaches on the Adriatic. Our Golden Horn, Brač and Hvar tour stops here for around two hours before continuing on to Pakleni and Hvar Town.',
		tags: ['Beach', 'Swimming', 'Iconic shape'],
		tipTag: { icon: 'beach', label: 'Croatia’s famous shifting-shape beach' },
		attrs: [
			{ icon: 'beach', label: 'Pebble beach' },
			{ icon: 'swimming', label: 'Shallow, clear water' },
			{ icon: 'map-pin', label: 'Brač island' },
		],
		highlights: [
			{ icon: 'droplet', text: 'One of Croatia’s best-known beaches' },
			{ icon: 'building-fortress', text: 'Shallow, clear water good for swimming at any age' },
			{ icon: 'leaf', text: 'Fine white pebbles rather than sand or rock' },
			{ icon: 'glass-full', text: 'Centrepiece stop on our Golden Horn, Brač and Hvar tour' },
			{ icon: 'beach', text: 'Roughly two hours ashore before continuing to Pakleni and Hvar' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote:
			'May through September offers the warmest, calmest swimming. The beach can get busy in July and August, especially around midday.',
		geo: [
			{ label: 'Distance from Split', value: '~40 km by sea' },
			{ label: 'Travel time by boat', value: '~1 hour' }, // Mare, 6 Nov 2026 (Q12)
			{ label: 'Island', value: 'Brač' },
			{ label: 'How we get there', value: 'Speedboat direct from Split' },
		],
		nearby: [
			{ slug: 'pakleni', name: 'Pakleni islands', distance: '~30–60 min', icon: 'beach' },
			{ slug: 'hvar', name: 'Hvar town', distance: '~1 hour', icon: 'building-castle' },
		],
		insiderTips: [
			'The beach tip changes shape with the current and wind. No two visits look the same.',
			'Bring water shoes; the pebbles can be warm underfoot at midday.',
			'Our crew times the stop to avoid the busiest midday crowds where the schedule allows.',
		],
		imagePhotoId: 'goldenHorn',
		featured: false,
		tourSlugs: ['golden-horn-brac-hvar'],
	},
	{
		slug: 'trogir',
		name: 'Trogir',
		region: 'Split-Trogir riviera · Čiovo channel',
		tagline: 'Old town · Coastal town · Half-day',
		categories: ['coastal-town'],
		mapUrl: mapSearchUrl('Trogir, Croatia'),
		icon: 'building-castle',
		shortDescription:
			'The historic streets of Trogir Old Town, a stroll stop on our half-day Blue Lagoon tours, occasionally swapped for Maslinica on Šolta depending on the day.',
		intro:
			'Trogir’s old town sits on a small island connected by bridges to the mainland and to Čiovo, its stone streets and Venetian architecture earning it UNESCO World Heritage status. Our morning and afternoon Blue Lagoon tours call here for free time ashore after the swim stop, close enough to Split for an easy half-day addition.',
		tags: ['Old town', 'Coastal town', 'Half-day'],
		tipTag: { icon: 'building-castle', label: 'UNESCO old town' },
		attrs: [
			{ icon: 'building-castle', label: 'Historic old town' },
			{ icon: 'anchor', label: 'Waterfront promenade' },
			{ icon: 'clock', label: 'Half-day stop' },
		],
		highlights: [
			{ icon: 'droplet', text: 'UNESCO World Heritage old town on a small island' },
			{ icon: 'building-fortress', text: 'Venetian-era stone streets and waterfront promenade' },
			{ icon: 'leaf', text: 'Free-time stop on our Blue Lagoon morning and afternoon tours' },
			{ icon: 'glass-full', text: 'Easy, compact town, comfortable to explore in an hour' },
			{ icon: 'beach', text: 'Occasionally swapped for Maslinica on Šolta depending on the day' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote:
			'Pleasant to walk year-round; May, June, and September are quieter than peak summer afternoons.',
		geo: [
			{ label: 'Distance from Split', value: '~25 km by sea' },
			{ label: 'Travel time by boat', value: '~45–60 min' },
			{ label: 'Location', value: 'Split-Trogir riviera, Čiovo channel' },
			{ label: 'How we get there', value: 'Coastal run from Split' },
		],
		nearby: [
			{ slug: 'blue-lagoon', name: 'Blue Lagoon', distance: '~60 min', icon: 'swimming' },
		],
		insiderTips: [
			'The old town is small enough to see on foot in under an hour, so there’s time for a coffee too.',
			'Ask the crew if the day’s stop is Trogir or Maslinica. The route depends on conditions.',
			'The waterfront promenade is the easiest place to regroup before reboarding.',
		],
		imagePhotoId: 'trogir',
		featured: false,
		tourSlugs: ['blue-lagoon-morning', 'blue-lagoon-afternoon'],
	},
	{
		slug: 'korcula',
		name: 'Korčula',
		region: 'South Dalmatia · Korčula island',
		tagline: 'Old town · History · Lunch stop',
		categories: ['island', 'coastal-town'],
		mapUrl: mapSearchUrl('Korčula, Croatia'),
		icon: 'building-castle',
		shortDescription:
			'The walled old town of Korčula, with time ashore for lunch, a stop on our one-way Dubrovnik tour as we continue south from Hvar.',
		intro:
			'Korčula’s walled old town juts into the sea on its own small peninsula, its fan-shaped street plan and stone walls giving it a reputation as a smaller, quieter cousin of Dubrovnik. Our one-way Dubrovnik transfer stops here for free time and lunch before continuing south for a second swim stop.',
		tags: ['Old town', 'History', 'Lunch stop'],
		tipTag: { icon: 'building-castle', label: 'Walled old town' },
		attrs: [
			{ icon: 'building-castle', label: 'Walled old town' },
			{ icon: 'anchor', label: 'Harbour town' },
			{ icon: 'map-pin', label: 'South Dalmatia' },
		],
		highlights: [
			{ icon: 'droplet', text: 'Walled old town on its own small peninsula' },
			{ icon: 'building-fortress', text: 'Fan-shaped medieval street plan, easy to explore on foot' },
			{ icon: 'leaf', text: 'Free time and a lunch stop on our Dubrovnik one-way tour' },
			{ icon: 'glass-full', text: 'Quieter alternative to Dubrovnik’s old town crowds' },
			{ icon: 'beach', text: 'Scenic approach by sea between Hvar and Dubrovnik' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote: 'Part of a long one-way day, so timing follows the tour’s overall schedule rather than a season preference.',
		geo: [
			{ label: 'Distance from Split', value: '~110 km by sea' },
			{ label: 'Position on route', value: 'Between Hvar and Dubrovnik' },
			{ label: 'Travel time from Split', value: '~2 hours' }, // Mare, 6 Nov 2026 (Q12)
			{ label: 'Island', value: 'Korčula' },
			{ label: 'How we get there', value: 'Speedboat, one-way Dubrovnik tour' },
		],
		nearby: [
			{ slug: 'hvar', name: 'Hvar town', distance: 'earlier on the route', icon: 'building-castle' },
			{ slug: 'dubrovnik', name: 'Dubrovnik', distance: 'later on the route', icon: 'building-castle' },
		],
		insiderTips: [
			'This is a lunch stop on a long one-way day. Plan a quick, easy meal near the old town gate.',
			'The town walls make for a short, scenic walk if time is tight before reboarding.',
			'Only visited on the one-way Split–Dubrovnik tour, not on any round-trip tour.',
		],
		imagePhotoId: 'korcula',
		featured: false,
		tourSlugs: ['dubrovnik-one-way'],
	},
	{
		slug: 'dubrovnik',
		name: 'Dubrovnik',
		region: 'South Dalmatia · Dubrovnik-Neretva',
		tagline: 'City · One-way transfer · History',
		categories: ['coastal-town'],
		mapUrl: mapSearchUrl('Dubrovnik, Croatia'),
		icon: 'building-castle',
		shortDescription:
			'The endpoint of our one-way tour from Split, a full day’s scenic cruise via Hvar and Korčula, arriving in Dubrovnik by early evening.',
		intro:
			'Dubrovnik’s walled old town, with its limestone streets and city walls looking out over the Adriatic, is the endpoint of our longest route, a one-way trip that threads south past Hvar and Korčula before arriving by early evening. There’s no return leg; this is a scenic, one-way transfer for guests continuing their trip from Dubrovnik.',
		tags: ['City', 'One-way transfer', 'History'],
		tipTag: { icon: 'building-castle', label: 'One-way from Split' },
		attrs: [
			{ icon: 'building-castle', label: 'Historic walled city' },
			{ icon: 'map-pin', label: 'South Dalmatia' },
			{ icon: 'anchor', label: 'Arrival point, no return leg' },
		],
		highlights: [
			{ icon: 'droplet', text: 'Endpoint of our one-way Split-to-Dubrovnik tour' },
			{ icon: 'building-fortress', text: 'Full day’s scenic cruise via Hvar Old Town and Korčula' },
			{ icon: 'leaf', text: 'Two swim or snorkelling stops along the way' },
			{ icon: 'glass-full', text: 'Arrival by early evening, ready to continue your trip' },
			{ icon: 'beach', text: 'No return leg, a one-way transfer rather than a round trip' },
		],
		bestTimeMonths: [0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 0, 0],
		bestTimeNote: `Runs on request ${seasonLabel()}: group dates and times on request, private timing arranged with you.`,
		geo: [
			{ label: 'Distance from Split', value: '~220 km by sea (via Hvar & Korčula)' },
			{ label: 'Travel time', value: '~10 hours, one-way' },
			{ label: 'Region', value: 'Dubrovnik-Neretva' },
			{ label: 'How we get there', value: 'Speedboat, one-way' },
		],
		nearby: [
			{ slug: 'korcula', name: 'Korčula', distance: 'earlier on the route', icon: 'building-castle' },
			{ slug: 'hvar', name: 'Hvar town', distance: 'earlier on the route', icon: 'building-castle' },
		],
		insiderTips: [
			'This route isn’t booked online: ask us for the group price or a private experience quote.',
			'Arrange onward accommodation in Dubrovnik in advance. There’s no return leg to Split.',
			'The full day covers real distance; bring layers for the cooler evening arrival.',
		],
		imagePhotoId: 'dubrovnik',
		featured: false,
		tourSlugs: ['dubrovnik-one-way'],
	},
];

/**
 * Destination pages taken down, each with a 301 in public/_redirects
 * (destinations-redirects.test.ts keeps the two in sync). 'split': the
 * departure point, not a stop (20 Oct handoff); the meeting point lives on
 * the Contact page.
 */
export const REMOVED_DESTINATION_SLUGS = ['split'] as const;
