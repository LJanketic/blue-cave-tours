<script setup lang="ts">
/*
 * Private experience step 2 (plan P): the whole boat for one tour, paid on the
 * site. Date, departure (the tour's time; later in 15-minute steps once the
 * operator sets a latest departure), guests, extras (once any are priced),
 * pick-up and contact details, with a live price. "Review booking"
 * keeps everything in the sealed booking cookie (/api/bookings/draft), as the
 * group flow does; the server prices it again from src/config/private.ts.
 *
 * A pick-up off the list can't be priced here, so it becomes a request
 * instead: "Send request" posts to /api/charter-request and staff reply with
 * a quote and a payment link (the existing charter flow). A tour with no boat
 * price (quoteOnly) is always such a request; one with no fixed departure
 * lets the guest pick a start time in the charter window.
 *
 * Without JavaScript the page shows a plain form instead (private.astro).
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { MAX_GUESTS, departureLabel as formatDeparture, departuresOn, guestSummaryFromCounts, parseIsoDate } from '../../lib/booking';
import { bookingClosed, businessDate, dayClosed } from '../../lib/bookings/dates';
import { formatEuro, lineItemsTotal, privateLineItems, seasonPriceLabel } from '../../lib/price';
import { isInSeason, seasonFor, withinHorizon } from '../../config/season';
import { CHARTER_DEFAULT_TIME, CHARTER_EARLIEST_TIME, CHARTER_LATEST_TIME, CHARTER_TIME_RE } from '../../config/charter';
import { CANCELLATION_CARD } from '../../config/cancellation';
import { DEFAULT_PICKUP_ID, OTHER_PICKUP_ID, OTHER_PICKUP_MAX, privatePickup, type PrivateLists } from '../../config/private';
import { EMAIL_RE, HONEYPOT_FIELD, PHONE_RE } from '../../lib/contact-validation';
import { setStepBarRequest } from '../../client/step-bar';
import type { AgeBands, Departure } from '../../types/tour';
import BookingCalendar from './booking/BookingCalendar.vue';
import GuestSteppers from './booking/GuestSteppers.vue';
import FormField from '../ui/FormField.vue';
import SummaryCard from '../booking/SummaryCard.vue';
import Button from '../ui/Button.vue';

const props = defineProps<{
	tourSlug: string;
	tourTitle: string;
	/**
	 * Departure times the boat can leave at, earliest first (privateDepartureTimes).
	 * One time: the tour's fixed departure. None (a tour with no fixed departure,
	 * quote only): the guest picks a start time between the charter limits.
	 */
	times: string[];
	/** No boat price for this tour (src/config/private.ts): the whole booking is a quote request. */
	quoteOnly?: boolean;
	/** Check-in for the tour's usual departure, shown when that's the only time. */
	checkIn?: string;
	ageBands: AgeBands;
	/** YYYY-MM-DD the page was built on (Split time), so hydration matches the HTML. */
	renderedOn: string;
	seasonStart: string;
	seasonEnd: string;
	/** For a pick-up off the list: the charter route of this tour, and the length to ask for. */
	charterRoute: string;
	charterHours: number;
	cancellationHref: string;
	turnstileSiteKey: string;
	/**
	 * What may be sold (PRIVATE_LISTS), passed from the server. PAYMENTS_MODE
	 * isn't a PUBLIC_ variable, so the browser can't work this out itself and
	 * would fall back to the demo lists, unconfirmed extras included.
	 */
	lists: PrivateLists;
	/** The tour's own departure: the default choice and the one marked "usual". Defaults to the first time. */
	usualTime?: string;
	/**
	 * A tour whose time moves with the date (the sunset cruise, Departure.dates):
	 * the date's departure is the one time offered, and `times` is unused.
	 */
	datedDepartures?: Departure[];
	/** Offer "Other pickup location" (a request); off when the tour leaves from one point only. */
	otherPickup?: boolean;
	/** Guests on the boat (maxGuestsFor); defaults to MAX_GUESTS. */
	maxGuests?: number;
}>();

const maxGuests = computed(() => props.maxGuests ?? MAX_GUESTS);
const dated = Boolean(props.datedDepartures?.length);

const NOTES_MAX = 500;

const date = ref<string | null>(null);
/** No fixed departure: a free start time, as on the charter form. */
/** The times the boat can leave at: the date's own for a dated tour (none until a date is picked), else the props. */
const times = computed(() => (dated ? (date.value ? departuresOn(props.datedDepartures ?? [], date.value).map((d) => d.time) : []) : props.times));
const freeTime = computed(() => !dated && props.times.length === 0);
const usual = computed(() => (props.usualTime && times.value.includes(props.usualTime) ? props.usualTime : times.value[0]));
const slot = ref(dated ? '' : ((props.usualTime && props.times.includes(props.usualTime) ? props.usualTime : props.times[0]) ?? CHARTER_DEFAULT_TIME));
const adults = ref(2);
const children = ref(0);
const infants = ref(0);
const extras = ref<string[]>([]);
const pickup = ref(DEFAULT_PICKUP_ID);
const pickupPlace = ref('');
const firstName = ref('');
const lastName = ref('');
const email = ref('');
const phone = ref('');
const notes = ref('');
const startedAt = ref(0);
const calendar = ref<InstanceType<typeof BookingCalendar> | null>(null);

/** A pick-up off the list, or a tour with no boat price: a request for a quote, not a booking. */
const isOtherPickup = computed(() => pickup.value === OTHER_PICKUP_ID);
const isRequest = computed(() => Boolean(props.quoteOnly) || isOtherPickup.value);
const freeTimeOk = computed(() => CHARTER_TIME_RE.test(slot.value) && slot.value >= CHARTER_EARLIEST_TIME && slot.value <= CHARTER_LATEST_TIME);

/*
 * The current moment, known only in the browser (the page is prerendered).
 * Null until mounted, then refreshed every 30 seconds so a page left open
 * closes departures as their cut-off passes. The server re-checks on submit.
 */
const now = ref<Date | null>(null);
let clock: ReturnType<typeof setInterval> | undefined;
const isClosed = (time: string) => !freeTime.value && now.value !== null && date.value !== null && bookingClosed(date.value, time, now.value);
const today = computed(() => (now.value ? businessDate(now.value) : props.renderedOn));
/** A request needs a day's notice (validateCharterRequest), so the calendar closes today for it, as the charter form does. */
/** The times that run on a day: a dated tour's departure that day (the sunset cruise), else the fixed list. */
const timesOn = (day: string) => (isRequest.value ? ['00:00'] : dated ? departuresOn(props.datedDepartures ?? [], day).map((d) => d.time) : props.times);
/** For the calendar's "is today still open": today's own departure, never another day's (W2-E review). */
const calendarTimes = computed(() => timesOn(today.value));
const dateNotice = ref('');

const dateLabel = computed(() => {
	const d = date.value ? parseIsoDate(date.value) : null;
	return d ? d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Not chosen yet';
});

const timeOptions = computed(() => times.value.filter((time) => !isClosed(time)).map((time) => ({ value: time, label: time === usual.value ? `${time} (usual departure)` : time })));
const latest = computed(() => times.value[times.value.length - 1] ?? '');
/** "Leave later if you like, up to 10:00" or, with an earlier start allowed, "Leave any time from 07:30 to 11:00". */
const timeHint = computed(() =>
	times.value[0] && times.value[0] < usual.value
		? `Leave any time from ${times.value[0]} to ${latest.value}, in 15-minute steps.`
		: `Leave later if you like, up to ${latest.value}, in 15-minute steps.`,
);
/** No latest departure set (src/config/private.ts): the boat leaves at the tour's usual time, shown, not chosen. */
const fixedTime = computed(() => times.value.length === 1 || (dated && !date.value));
const freeTimeHint = `Between ${CHARTER_EARLIEST_TIME} and ${CHARTER_LATEST_TIME}`;
const departureText = computed(() => {
	if (dated && !slot.value) return 'set by your date, timed to the sunset';
	return slot.value ? formatDeparture([{ time: usual.value, checkIn: props.checkIn }], slot.value) : 'Not chosen yet';
});
// A dated tour (the sunset cruise): the chosen date sets the time.
watch(date, () => {
	if (dated) slot.value = times.value[0] ?? '';
});

/*
 * The price follows the tour date's season; before a date is chosen it's
 * today's (the build date until mounted, so hydration matches). An 'other'
 * pick-up has no price, so the boat and extras are shown and the total is a quote.
 */
const priceDate = computed(() => date.value ?? today.value);
const items = computed(() => privateLineItems(props.tourSlug, priceDate.value, extras.value, isRequest.value ? DEFAULT_PICKUP_ID : pickup.value, props.lists) ?? []);
const total = computed(() => lineItemsTotal(items.value));
const dateSeason = computed(() => (date.value ? seasonFor(date.value) : null));
const boatPrice = computed(() => items.value[0]?.amount ?? null);

/** Board 05: one dropdown, each point with its fee ("Zenta Marina, Split · +€30"). */
const pickupOptions = [
	...props.lists.pickups.map((p) => ({ value: p.id, label: `${p.label} · ${p.price ? `+${formatEuro(p.price)}` : 'Included'}` })),
	...(props.otherPickup === false ? [] : [{ value: OTHER_PICKUP_ID, label: 'Other pickup location · On request' }]),
];
/** What the chosen point means for the price, under the dropdown. */
const pickupNote = computed(() => {
	if (isOtherPickup.value) return 'Must be arranged with the captain beforehand. We\'ll send you a quote.';
	const point = privatePickup(pickup.value, props.lists);
	return point?.price ? `${point.desc ? `${point.desc}. ` : ''}+${formatEuro(point.price)}, added to your total.` : 'Meeting point included in the price.';
});

const notesText = computed(() =>
	props.quoteOnly
		? 'Private boat prices for this tour are quoted per request. Nothing is charged now.'
		: isOtherPickup.value
			? 'A pick-up off our list is priced in your quote. Nothing is charged now.'
			: 'The price is for the whole boat with skipper, whatever the number of guests.',
);

const pickupLabel = computed(() => (isOtherPickup.value ? pickupPlace.value.trim() || 'Other pickup location' : (privatePickup(pickup.value, props.lists)?.label ?? '')));

const summaryRows = computed(() => {
	const rows = [
		{ label: 'Tour', value: props.tourTitle },
		{ label: 'Date', value: dateLabel.value },
		{ label: 'Departure', value: departureText.value },
		{ label: 'Guests', value: guestSummaryFromCounts(adults.value, children.value, infants.value) },
		{ label: 'Pick-up', value: pickupLabel.value },
	];
	// A request is priced in the quote, so no season line for it.
	if (dateSeason.value && !isRequest.value) rows.push({ label: 'Price', value: seasonPriceLabel(dateSeason.value) });
	for (const item of items.value) rows.push({ label: item.label, value: formatEuro(item.amount) });
	// A quote-only tour says "We'll send you a quote" once, in the total.
	if (isOtherPickup.value && !props.quoteOnly) rows.push({ label: 'Pick-up price', value: 'In your quote' });
	return rows;
});

/*
 * Keep the departure bookable as time passes: a new date, or the chosen time
 * closing, moves to the first open time and says so. A day with every time
 * closed is dropped (the calendar greys it out).
 */
watch([date, now], ([day]) => {
	if (!day || !now.value) return;
	if (dayClosed(day, timesOn(day), now.value)) {
		date.value = null;
		dateNotice.value = 'Booking for that day has closed. Please choose another date.';
		return;
	}
	if (isClosed(slot.value)) {
		const next = times.value.find((t) => !isClosed(t)) ?? '';
		dateNotice.value = slot.value && next ? `Booking for ${slot.value} has closed, so we picked ${next}. You can choose a later time.` : '';
		slot.value = next;
		return;
	}
	dateNotice.value = '';
});

/** What still blocks the button, said next to it. */
const missing = computed(() => {
	const out: string[] = [];
	if (!date.value) out.push('a date');
	else if (isRequest.value && date.value <= today.value) out.push("a date from tomorrow on (requests need a day's notice)");
	else if (freeTime.value ? !freeTimeOk.value : !slot.value || isClosed(slot.value)) out.push(freeTime.value ? `a departure time between ${CHARTER_EARLIEST_TIME} and ${CHARTER_LATEST_TIME}` : 'a departure time that is still open');
	if (isOtherPickup.value && !pickupPlace.value.trim()) out.push('where to pick you up');
	if (!firstName.value.trim()) out.push('your first name');
	if (!lastName.value.trim()) out.push('your last name');
	if (!email.value.trim()) out.push('your email');
	else if (!EMAIL_RE.test(email.value.trim())) out.push('a valid email');
	if (isRequest.value) {
		if (!phone.value.trim()) out.push('your phone number');
		else if (!PHONE_RE.test(phone.value.trim())) out.push('a phone number with digits only (+ and spaces are fine)');
	}
	return out;
});
const canSubmit = computed(() => missing.value.length === 0);

const ERROR_MESSAGES: Record<string, string> = {
	'session-expired': 'Your booking session expired. Please check your details and continue again.',
	busy: 'Too many attempts from your connection. Please wait a few minutes and try again.',
	extras: 'One of your extras is no longer offered. Please choose your extras again.',
	pickup: 'Your pick-up point is no longer on our list. Please choose it again.',
};
/** The charter request's field names, as this form calls them. */
const REQUEST_FIELDS: Record<string, string> = { time: 'slot', route: 'slot', duration: 'slot' };
const fieldErrors = ref<Record<string, string>>({});
/** A typed time outside the charter hours marks the field itself, not only the hint by the button. */
const slotError = computed(() => fieldErrors.value.slot || (freeTime.value && slot.value && !freeTimeOk.value ? `Choose a time between ${CHARTER_EARLIEST_TIME} and ${CHARTER_LATEST_TIME}.` : undefined));
const submitError = ref('');
const sending = ref(false);

/*
 * Turnstile, only for a request and only when a site key is set: the script is
 * loaded the first time request mode turns on, and the widget rendered
 * explicitly into its container (which exists only in request mode).
 */
type TurnstileApi = {
	render: (el: HTMLElement, options: { sitekey: string; theme: string }) => string;
	getResponse: (id?: string) => string | undefined;
	reset: (id?: string) => void;
	remove: (id?: string) => void;
};
const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const turnstileBox = ref<HTMLElement | null>(null);
let turnstileId: string | undefined;
let turnstileLoad: Promise<TurnstileApi | undefined> | undefined;
const turnstileApi = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

function loadTurnstile(): Promise<TurnstileApi | undefined> {
	turnstileLoad ??= new Promise((resolve) => {
		if (turnstileApi()) return resolve(turnstileApi());
		const script = document.createElement('script');
		script.src = TURNSTILE_SRC;
		script.async = true;
		script.onload = () => resolve(turnstileApi());
		script.onerror = () => resolve(undefined);
		document.head.append(script);
	});
	return turnstileLoad;
}

async function syncTurnstile(on: boolean) {
	if (!props.turnstileSiteKey) return;
	if (!on) {
		if (turnstileId !== undefined) turnstileApi()?.remove(turnstileId);
		turnstileId = undefined;
		return;
	}
	const api = await loadTurnstile();
	await nextTick();
	if (!api || !turnstileBox.value || !isRequest.value || turnstileId !== undefined) return;
	turnstileId = api.render(turnstileBox.value, { sitekey: props.turnstileSiteKey, theme: 'light' });
}
watch(isRequest, (on) => void syncTurnstile(on));
// A quote-only tour's bar is already rendered as a request; only a pay-now tour can switch.
watch(isRequest, (on) => {
	if (!props.quoteOnly) setStepBarRequest(on);
});

const turnstileToken = () => (turnstileId !== undefined ? (turnstileApi()?.getResponse(turnstileId) ?? '') : '');
const resetTurnstile = () => {
	if (turnstileId !== undefined) turnstileApi()?.reset(turnstileId);
};

async function post(url: string, body: Record<string, unknown>) {
	const res = await fetch(url, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
		body: JSON.stringify(body),
	});
	const json = (await res.json().catch(() => ({}))) as { ok?: boolean; redirect?: string; error?: string; errors?: Record<string, string> };
	return { ok: res.ok, json };
}

async function submit() {
	if (!canSubmit.value || !date.value || sending.value) return;
	sending.value = true;
	submitError.value = '';
	fieldErrors.value = {};
	const guests = { adults: adults.value, children: children.value, infants: infants.value };
	const contact = { firstName: firstName.value, lastName: lastName.value, email: email.value, phone: phone.value, notes: notes.value };
	try {
		if (isRequest.value) {
			const { ok, json } = await post('/api/charter-request', {
				route: props.charterRoute,
				tourSlug: props.tourSlug,
				date: date.value,
				time: slot.value,
				duration: props.charterHours,
				...guests,
				...contact,
				// A listed spot other than the Riva goes by name, so the quote can include it.
				pickup: isOtherPickup.value ? pickupPlace.value : pickup.value === DEFAULT_PICKUP_ID ? '' : (privatePickup(pickup.value, props.lists)?.label ?? ''),
				extras: extras.value,
				[HONEYPOT_FIELD]: '',
				_startedAt: startedAt.value,
				turnstileToken: turnstileToken(),
			});
			if (ok && json.ok) {
				window.location.href = '/private-charter/sent/';
				return;
			}
			fieldErrors.value = Object.fromEntries(Object.entries(json.errors ?? {}).map(([field, message]) => [REQUEST_FIELDS[field] ?? field, message]));
			submitError.value = json.error ?? 'We could not send your request. Please try again.';
			resetTurnstile();
			return;
		}
		const { ok, json } = await post('/api/bookings/draft', {
			kind: 'private',
			tourId: props.tourSlug,
			date: date.value,
			slot: slot.value,
			...guests,
			...contact,
			extras: extras.value,
			pickup: pickup.value,
		});
		if (ok && json.redirect) {
			window.location.href = json.redirect;
			return;
		}
		fieldErrors.value = json.errors ?? {};
		submitError.value = json.error ?? 'We could not save your details. Please try again.';
	} catch {
		submitError.value = 'You seem to be offline. Please check your connection and try again.';
	} finally {
		sending.value = false;
	}
}

/** Coming back from the review page: refill from the booking cookie, if it holds this tour's private booking. */
async function restore() {
	const code = new URLSearchParams(window.location.search).get('error');
	if (code && ERROR_MESSAGES[code]) submitError.value = ERROR_MESSAGES[code];
	try {
		const res = await fetch('/api/bookings/draft', { headers: { Accept: 'application/json' } });
		if (res.status !== 200) return;
		const d = (await res.json()) as Record<string, unknown>;
		if (d.tourSlug !== props.tourSlug || d.kind !== 'private') return;
		if (typeof d.date === 'string' && d.date >= businessDate() && isInSeason(d.date) && withinHorizon(d.date, businessDate(), { start: props.seasonStart, end: props.seasonEnd })) {
			date.value = d.date;
			calendar.value?.showSelected();
		}
		if (typeof d.slot === 'string' && (dated || props.times.includes(d.slot))) slot.value = d.slot;
		const a = Number(d.adults);
		const c = Number(d.children) || 0;
		const i = Number(d.infants) || 0;
		if (a >= 1 && a + c + i <= maxGuests.value) {
			adults.value = a;
			children.value = c;
			infants.value = i;
		}
		if (Array.isArray(d.extras)) extras.value = props.lists.extras.filter((x) => (d.extras as unknown[]).includes(x.id)).map((x) => x.id);
		if (typeof d.pickup === 'string' && privatePickup(d.pickup, props.lists)) pickup.value = d.pickup;
		for (const [key, target] of [['firstName', firstName], ['lastName', lastName], ['email', email], ['phone', phone], ['notes', notes]] as const) {
			if (typeof d[key] === 'string') target.value = d[key] as string;
		}
	} catch {
		// No draft, or offline: start empty.
	}
}

onMounted(() => {
	now.value = new Date();
	startedAt.value = Date.now();
	clock = setInterval(() => {
		now.value = new Date();
	}, 30_000);
	// A quote-only tour is a request from the start, so the watch above never fires for it.
	if (isRequest.value) void syncTurnstile(true);
	void restore();
});

onUnmounted(() => clearInterval(clock));
</script>

<template>
	<form class="flow" method="post" action="/api/bookings/draft" novalidate @submit.prevent="submit">
		<section class="flow__card" aria-labelledby="date-heading">
			<h2 id="date-heading" class="flow__title"><i class="ti ti-calendar" aria-hidden="true"></i> Choose a date</h2>
			<p class="flow__sub">The boat and skipper are yours.</p>
			<BookingCalendar
				ref="calendar"
				v-model="date"
				:rendered-on="renderedOn"
				:season-start="seasonStart"
				:season-end="seasonEnd"
				:now="now"
				:departures="calendarTimes"
			/>
			<p v-if="fieldErrors.date" class="flow__error" role="alert">{{ fieldErrors.date }}</p>
			<p class="flow__status" role="status">{{ dateNotice }}</p>

			<div class="flow__departure">
				<FormField
					v-if="freeTime"
					id="private-time"
					v-model="slot"
					label="Preferred departure"
					name="slot"
					type="time"
					:min="CHARTER_EARLIEST_TIME"
					:max="CHARTER_LATEST_TIME"
					step="300"
					required
					:hint="freeTimeHint"
					:error="slotError"
				/>
				<p v-else-if="fixedTime" class="flow__line"><i class="ti ti-clock" aria-hidden="true"></i> Departure {{ departureText }}</p>
				<FormField
					v-else
					id="private-time"
					v-model="slot"
					label="Departure time"
					name="slot"
					as="select"
					:options="timeOptions"
					required
					:hint="timeHint"
					:error="fieldErrors.slot"
				/>
			</div>
		</section>

		<section class="flow__card" aria-labelledby="guests-heading">
			<h2 id="guests-heading" class="flow__title"><i class="ti ti-users" aria-hidden="true"></i> How many guests?</h2>
			<p class="flow__sub">Up to {{ maxGuests }} persons on the boat, infants included. The price is for the whole boat.</p>
			<GuestSteppers
				v-model:adults="adults"
				v-model:children="children"
				v-model:infants="infants"
				:age-bands="ageBands"
				:adult-price="null"
				:child-price="null"
				:max="maxGuests"
				cap-unit="on the boat"
				:infants-free="false"
			/>
			<p v-if="dateSeason && boatPrice !== null" class="flow__season"><i class="ti ti-sun" aria-hidden="true"></i> {{ seasonPriceLabel(dateSeason) }} for your date: {{ formatEuro(boatPrice) }} for the boat</p>
			<p v-if="fieldErrors.adults" class="flow__error" role="alert">{{ fieldErrors.adults }}</p>
		</section>

		<!-- Only once the operator has priced an extra (src/config/private.ts). -->
		<section v-if="lists.extras.length" class="flow__card" aria-labelledby="extras-heading">
			<h2 id="extras-heading" class="flow__title"><i class="ti ti-star" aria-hidden="true"></i> Add extras <span class="flow__optional">— optional</span></h2>
			<p class="flow__sub">Per-booking add-ons, all prepared before you arrive.</p>
			<fieldset class="extras">
				<legend class="sr-only">Extras</legend>
				<label v-for="extra in lists.extras" :key="extra.id" class="extras__card" :class="{ 'is-on': extras.includes(extra.id) }">
					<span v-if="extra.icon" class="extras__icon" aria-hidden="true"><i :class="`ti ti-${extra.icon}`"></i></span>
					<span class="extras__text">
						<span class="extras__label">{{ extra.label }}</span>
						<span class="extras__sub">{{ extra.desc }}</span>
					</span>
					<span class="extras__price">+{{ formatEuro(extra.price) }}</span>
					<input v-model="extras" type="checkbox" name="extras" :value="extra.id" class="extras__input" />
				</label>
			</fieldset>
			<p v-if="fieldErrors.extras" class="flow__error" role="alert">{{ fieldErrors.extras }}</p>
		</section>

		<section class="flow__card" aria-labelledby="pickup-heading">
			<h2 id="pickup-heading" class="flow__title"><i class="ti ti-map-pin" aria-hidden="true"></i> Pickup</h2>
			<p class="flow__sub">Meet us at the Riva, or choose where we pick you up.</p>
			<FormField id="private-pickup" v-model="pickup" class="flow__pickup" label="Pickup point" name="pickup" as="select" :options="pickupOptions" :hint="pickupNote" />
			<div v-if="isOtherPickup" class="flow__other">
				<FormField
					id="private-pickup-place"
					v-model="pickupPlace"
					label="Where should we pick you up?"
					name="pickupPlace"
					:maxlength="OTHER_PICKUP_MAX"
					required
					hint="We'll check it and send you a quote with a payment link. Nothing is charged now."
				/>
			</div>
			<p v-if="fieldErrors.pickup" class="flow__error" role="alert">{{ fieldErrors.pickup }}</p>
		</section>

		<section class="flow__card" aria-labelledby="details-heading">
			<h2 id="details-heading" class="flow__title"><i class="ti ti-user" aria-hidden="true"></i> Your details</h2>
			<p class="flow__sub">We'll send your confirmation and any updates here.</p>
			<div class="flow__fields">
				<FormField id="private-first" v-model="firstName" label="First name" name="firstName" autocomplete="given-name" placeholder="Ivan" required :error="fieldErrors.firstName" />
				<FormField id="private-last" v-model="lastName" label="Last name" name="lastName" autocomplete="family-name" placeholder="Kovač" required :error="fieldErrors.lastName" />
				<FormField id="private-email" v-model="email" label="Email" name="email" type="email" autocomplete="email" placeholder="ivan@example.com" required :error="fieldErrors.email" />
				<FormField
					id="private-phone"
					v-model="phone"
					label="Phone"
					name="phone"
					type="tel"
					autocomplete="tel"
					:required="isRequest"
					placeholder="+385 91 234 5678"
					:error="fieldErrors.phone"
				/>
				<FormField
					id="private-notes"
					v-model="notes"
					class="flow__full"
					label="Special requests"
					name="notes"
					as="textarea"
					:maxlength="NOTES_MAX"
					placeholder="Accessibility needs, celebrations, anything we should know…"
					:error="fieldErrors.notes"
				/>
			</div>
			<div v-if="turnstileSiteKey && isRequest" ref="turnstileBox" class="flow__turnstile"></div>
		</section>

		<SummaryCard title="Your private experience" :rows="summaryRows" :total="isRequest ? { label: 'Total', value: 'We\'ll send you a quote' } : { label: 'Total (incl. VAT)', value: formatEuro(total) }">
			<p class="flow__notes">{{ notesText }}</p>
		</SummaryCard>

		<div class="flow__actions">
			<Button type="submit" size="lg" block icon-end="arrow-right" :aria-disabled="!canSubmit || sending ? 'true' : undefined" :aria-busy="sending" aria-describedby="private-hint">
				{{ isRequest ? 'Send request' : 'Review booking' }}
			</Button>
			<p id="private-hint" class="flow__hint" aria-live="polite">
				<template v-if="missing.length">To continue, add {{ missing.join(', ') }}.</template>
			</p>
			<p v-if="submitError" class="flow__error" role="alert">{{ submitError }}</p>
			<p v-if="isRequest" class="flow__privacy">We use your details only to answer your request. See our <a href="/legal/privacy/">privacy policy</a>.</p>
			<Button :href="`/tours/${tourSlug}/`" variant="secondary" block>← Back to tour</Button>
			<p class="flow__policy">
				<i class="ti ti-shield-check" aria-hidden="true"></i>
				<a :href="cancellationHref">{{ CANCELLATION_CARD }} departure</a>.
			</p>
		</div>
	</form>
</template>

<style scoped>
@layer components {
	/* The booking flow's cards, as in GroupBookingFlow (§8.1.1). */
	.flow__card {
		margin-bottom: 14px;
		padding: 1.25rem;
		border: 1px solid var(--color-border-card);
		border-radius: var(--radius-lg);
	}

	.flow__title {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: 0 0 4px;
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-medium);
	}

	.flow__title .ti {
		font-size: 16px;
		color: var(--color-accent);
	}

	.flow__sub {
		margin: 0 0 14px;
		font-size: var(--font-size-body-md);
		line-height: var(--line-height-body-md);
		color: var(--color-text-secondary);
	}

	.flow__departure,
	.flow__other {
		margin-top: var(--space-4);
		padding-top: var(--space-4);
		border-top: 0.5px solid var(--color-border-tertiary);
	}

	.flow__line {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: 0;
		font-size: var(--font-size-base);
	}

	.flow__line .ti {
		color: var(--color-text-tertiary);
	}

	.flow__season {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: var(--space-3) 0 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	/* Board 05: checkbox cards one under another, the box on the right. */
	.extras {
		display: grid;
		grid-template-columns: 1fr;
		gap: 10px;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.extras__card {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: 14px var(--space-4);
		border: 1px solid var(--color-border-card);
		border-radius: var(--radius-lg);
		cursor: pointer;
	}

	.extras__card:hover {
		border-color: var(--color-border-primary);
	}

	.extras__card.is-on {
		padding: 13px 15px;
		border: 2px solid var(--color-border-brand);
		background: var(--color-background-brand-soft);
	}

	.extras__input {
		flex-shrink: 0;
		width: 18px;
		height: 18px;
		margin: 0;
		accent-color: var(--color-brand);
	}

	.extras__icon {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: var(--radius-md);
		background: var(--color-background-secondary);
		color: var(--color-text-info);
	}

	.extras__text {
		flex: 1;
		min-width: 0;
	}

	.flow__optional {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-regular);
		color: var(--color-text-secondary);
	}

	.flow :deep(.flow__pickup .form-field-ui__label) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	.extras__label {
		display: block;
		font-size: var(--font-size-md);
		font-weight: var(--font-weight-medium);
	}

	.extras__sub {
		display: block;
		font-size: var(--font-size-xs);
		color: var(--color-text-secondary);
	}

	.extras__price {
		flex-shrink: 0;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
	}

	.flow__fields {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-4);
	}

	.flow :deep(.flow__full) {
		grid-column: 1 / -1;
	}

	/* [DEVIATE, design ClickUp C3]: no visual required markers; required stays on the controls and the hint under the button lists what's missing. */
	.flow :deep(.form-field-ui__required) {
		display: none;
	}

	.flow__turnstile {
		margin-top: var(--space-4);
	}

	.flow__notes {
		margin: 6px 0 0;
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
		text-align: right;
	}

	.flow__actions {
		display: grid;
		gap: var(--space-2);
		margin-top: var(--space-4);
	}

	.flow__hint {
		margin: 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	.flow__hint:empty {
		display: none;
	}

	.flow__error {
		margin: var(--space-2) 0 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-danger);
	}

	.flow__status {
		margin: var(--space-2) 0 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	/* Empty, it takes no space but stays in the accessibility tree, so screen readers announce what's put in it later. */
	.flow__status:empty {
		margin: 0;
	}

	.flow__privacy {
		margin: 0;
		font-size: var(--font-size-sm);
		text-align: center;
		color: var(--color-text-secondary);
	}

	.flow__privacy a,
	.flow__policy a {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.flow__policy {
		margin: var(--space-1) 0 0;
		font-size: var(--font-size-sm);
		text-align: center;
		color: var(--color-text-secondary);
	}

	@media (max-width: 768px) {
		.flow__fields {
			grid-template-columns: 1fr;
		}
	}
}
</style>
