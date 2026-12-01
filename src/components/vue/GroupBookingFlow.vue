<script setup lang="ts">
/*
 * Group booking step 2 (spec §8.1.2): date, departure, guests and contact
 * details, with a live summary. "Review booking" keeps everything in the
 * server's sealed booking cookie (/api/bookings/draft) and moves on; nothing
 * goes into a URL or into browser storage (S-2, S-12). Coming back to edit
 * refills the form from that cookie (WCAG 3.3.7).
 *
 * Without JavaScript the page shows a plain form instead (group.astro).
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { MAX_GUESTS, departureLabel as formatDeparture, departuresOn, guestSummaryFromCounts, parseIsoDate } from '../../lib/booking';
import { bookingClosed, businessDate, dayClosed } from '../../lib/bookings/dates';
import { computeBookingTotal, formatEuro, seasonPriceLabel, seasonalPriceSummary, seasonalPrices } from '../../lib/price';
import { isInSeason, seasonFor, withinHorizon } from '../../config/season';
import type { AgeBands, Departure, SeasonalPrices } from '../../types/tour';
import { CANCELLATION_SHORT } from '../../config/cancellation';
import BookingCalendar from './booking/BookingCalendar.vue';
import GuestSteppers from './booking/GuestSteppers.vue';
import ChoiceCards from './booking/ChoiceCards.vue';
import FormField from '../ui/FormField.vue';
import SummaryCard from '../booking/SummaryCard.vue';
import Button from '../ui/Button.vue';

const props = defineProps<{
	tourSlug: string;
	tourTitle: string;
	/** Fixed daily departures; empty when the time isn't fixed yet. */
	departures: Departure[];
	/** Low- and peak-season prices; the chosen date's season applies (seasonal pricing is disclosed below the total). */
	prices: SeasonalPrices | null;
	/** "+ Blue Cave ticket, paid on site", an optional fee's line, or none (feeLabel). */
	feeLabel?: string;
	ageBands: AgeBands;
	/** YYYY-MM-DD the page was built on (Split time), so hydration matches the HTML. */
	renderedOn: string;
	seasonStart: string;
	seasonEnd: string;
	/**
	 * Same route at other times of day, each its own tour (src/config/departure-choices.ts):
	 * the guest picks the time, and the booking goes to that tour. Empty for a tour booked on its own.
	 */
	timeChoices?: { tourSlug: string; tourTitle: string; time: string; checkIn?: string; label: string; sub: string; icon: string }[];
	/** Guests per departure on this tour (maxGuestsFor); defaults to MAX_GUESTS. */
	maxGuests?: number;
}>();

const maxGuests = computed(() => props.maxGuests ?? MAX_GUESTS);
/**
 * A tour whose time moves with the date (the sunset cruise, Departure.dates):
 * the date decides the departure, so there's no time to pick.
 */
const datedTimes = props.departures.some((d) => d.dates);

const choices = computed(() => props.timeChoices ?? []);
/** The tour the booking is for: this page's, or the time the guest picked. */
const bookedSlug = ref(props.tourSlug);
const choice = computed(() => choices.value.find((c) => c.tourSlug === bookedSlug.value) ?? null);
/** The departures of the tour being booked. */
const activeDepartures = computed<Departure[]>(() => (choice.value ? [{ time: choice.value.time, checkIn: choice.value.checkIn }] : departuresOn(props.departures, date.value)));

const NOTES_MAX = 500;

const date = ref<string | null>(null);
const slot = ref(datedTimes ? '' : (activeDepartures.value[0]?.time ?? ''));
/**
 * The guest picked the time themselves (a time card), or it came back with
 * their saved booking. Then a closed time stays chosen with a notice, rather
 * than being swapped for another one, or for the other Blue Lagoon tour.
 */
const timePicked = ref(false);
function pickTour(slug: string) {
	bookedSlug.value = slug;
	timePicked.value = true;
}
function pickSlot(time: string) {
	slot.value = time;
	timePicked.value = true;
}
const adults = ref(2);
const children = ref(0);
const infants = ref(0);
const firstName = ref('');
const lastName = ref('');
const email = ref('');
const phone = ref('');
const notes = ref('');
const calendar = ref<InstanceType<typeof BookingCalendar> | null>(null);

/*
 * The current moment, known only in the browser: the page is prerendered, so
 * nothing about "now" may come from the build. Null on the server (and during
 * hydration), then refreshed every 30 seconds so a page left open closes
 * departures as their cut-off passes. The server re-checks on submit.
 */
const now = ref<Date | null>(null);
let clock: ReturnType<typeof setInterval> | undefined;
/** Every time the calendar should know about: a day closes only once all of them have. */
/** The times that run on a day: the time cards', or the tour's departures that day (a sunset cruise's move with the date). */
const timesOn = (day: string | null) => (choices.value.length ? choices.value.map((c) => c.time) : departuresOn(props.departures, day).map((d) => d.time));
const departureTimes = computed(() => timesOn(date.value));
/** For the calendar's "is today still open": today's own departures, never another day's (W2-E review). */
const todayTimes = computed(() => timesOn(now.value ? businessDate(now.value) : props.renderedOn));
/** Booking has closed for this departure on the chosen date. */
const isClosed = (time: string) => now.value !== null && date.value !== null && bookingClosed(date.value, time, now.value);
const dateNotice = ref('');

const dateLabel = computed(() => {
	const d = date.value ? parseIsoDate(date.value) : null;
	return d ? d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Not chosen yet';
});

/*
 * The price follows the tour date's season. Before a date is chosen it's
 * today's season in Split (the build date until mounted, so hydration matches
 * the HTML). The server recomputes the total from the date either way.
 */
const priceDate = computed(() => date.value ?? (now.value ? businessDate(now.value) : props.renderedOn));
const unitPrice = computed(() => seasonalPrices({ prices: props.prices }, priceDate.value));
const total = computed(() => computeBookingTotal({ prices: props.prices }, priceDate.value, adults.value, children.value));
const dateSeason = computed(() => (date.value ? seasonFor(date.value) : null));
const seasonNote = computed(() => (dateSeason.value ? `${seasonPriceLabel(dateSeason.value)} for your date` : 'Prices depend on the season of your tour date; pick a date to see yours.'));
const priceSummary = computed(() => (props.prices ? seasonalPriceSummary(props.prices) : ''));

/** The summary is the one place the time shows (handoff B1), and guests need the check-in. */
const departureLabel = computed(() => {
	if (datedTimes && !slot.value) return 'Set by your date';
	const label = formatDeparture(activeDepartures.value, slot.value);
	return choice.value ? label.replace(choice.value.time, choice.value.label) : label;
});
const bookedTitle = computed(() => choice.value?.tourTitle ?? props.tourTitle);

const summaryRows = computed(() => {
	const rows = [
		{ label: 'Tour', value: bookedTitle.value },
		{ label: 'Date', value: dateLabel.value },
		{ label: 'Departure', value: departureLabel.value },
		{ label: 'Guests', value: guestSummaryFromCounts(adults.value, children.value, infants.value) },
	];
	if (dateSeason.value) rows.push({ label: 'Price', value: seasonPriceLabel(dateSeason.value) });
	if (unitPrice.value) rows.push({ label: 'Adults', value: `${adults.value} × ${formatEuro(unitPrice.value.adult)}` });
	if (children.value > 0 && unitPrice.value) rows.push({ label: 'Children', value: `${children.value} × ${formatEuro(unitPrice.value.child)}` });
	if (infants.value > 0) rows.push({ label: 'Infants', value: `${infants.value} × free` });
	return rows;
});

/** The design's time cards (board 04b): "09:30 · Morning", "Back in Split at 14:00". */
const choiceOptions = computed(() =>
	choices.value.map((c) => {
		const closed = isClosed(c.time);
		return { value: c.tourSlug, label: c.label, sub: closed ? 'Booking closed' : c.sub, icon: c.icon, disabled: closed };
	}),
);
watch(bookedSlug, () => {
	slot.value = activeDepartures.value[0]?.time ?? '';
});

const slotOptions = computed(() =>
	activeDepartures.value.map((d) => {
		const closed = isClosed(d.time);
		return { value: d.time, label: d.time, sub: closed ? 'Booking closed' : d.checkIn ? `Check-in ${d.checkIn}` : d.label, icon: 'clock', disabled: closed };
	}),
);

/*
 * Keep the choice bookable as time passes. A new date pre-selects its first
 * open departure, unless the guest picked the time or it was restored from
 * their saved booking (timePicked). If the departure chosen is closed, it
 * stays chosen (submit is blocked) and the notice says so: switching it
 * silently could book a time, or a tour, the visitor didn't pick. When every
 * departure that day has closed, the date is dropped (the calendar greys it out).
 */
// The sunset cruise: the chosen date sets the time.
watch(date, (day) => {
	if (datedTimes) slot.value = day ? (departuresOn(props.departures, day)[0]?.time ?? '') : '';
});

watch([date, now, slot], ([day], [previousDay]) => {
	if (!day || !now.value) return;
	if (dayClosed(day, timesOn(day), now.value)) {
		date.value = null;
		dateNotice.value = 'Booking for that day has closed. Please choose another date.';
		return;
	}
	if (day !== previousDay && !timePicked.value && isClosed(slot.value)) {
		const open = choices.value.find((c) => !isClosed(c.time));
		if (open) bookedSlug.value = open.tourSlug;
		else slot.value = departureTimes.value.find((t) => !isClosed(t)) ?? '';
	}
	dateNotice.value = isClosed(slot.value) ? `Booking for the ${slot.value} departure has just closed. Please choose another time.` : '';
});

/** What still blocks "Review booking", said next to the button. */
const missing = computed(() => {
	const out: string[] = [];
	if (!date.value) out.push('a date');
	else if (datedTimes && !slot.value) out.push('a date this tour runs on');
	else if (isClosed(slot.value)) out.push('a departure that is still open');
	if (!firstName.value.trim()) out.push('your first name');
	if (!lastName.value.trim()) out.push('your last name');
	if (!email.value.trim()) out.push('your email');
	else if (!/^[A-Za-z0-9.!#$%'*+/=^_`{|}~-]+@[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?)*\.[\p{L}]{2,}$/u.test(email.value.trim())) out.push('a valid email');
	return out;
});
const canSubmit = computed(() => missing.value.length === 0);

const ERROR_MESSAGES: Record<string, string> = {
	'session-expired': 'Your booking session expired. Please check your details and continue again.',
	busy: 'Too many attempts from your connection. Please wait a few minutes and try again.',
};
const fieldErrors = ref<Record<string, string>>({});
const submitError = ref('');
const sending = ref(false);

async function review() {
	if (!canSubmit.value || !date.value || sending.value) return;
	sending.value = true;
	submitError.value = '';
	fieldErrors.value = {};
	try {
		const res = await fetch('/api/bookings/draft', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
			body: JSON.stringify({
				tourId: bookedSlug.value,
				date: date.value,
				slot: slot.value,
				adults: adults.value,
				children: children.value,
				infants: infants.value,
				firstName: firstName.value,
				lastName: lastName.value,
				email: email.value,
				phone: phone.value,
				notes: notes.value,
			}),
		});
		const json = (await res.json().catch(() => ({}))) as { redirect?: string; error?: string; errors?: Record<string, string> };
		if (res.ok && json.redirect) {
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

/** Coming back from the review page: refill from the booking cookie. */
async function restore() {
	const code = new URLSearchParams(window.location.search).get('error');
	if (code && ERROR_MESSAGES[code]) submitError.value = ERROR_MESSAGES[code];
	try {
		const res = await fetch('/api/bookings/draft', { headers: { Accept: 'application/json' } });
		if (res.status !== 200) return;
		const d = (await res.json()) as Record<string, string | number> & { tourSlug?: string };
		if (d.tourSlug !== props.tourSlug && !choices.value.some((c) => c.tourSlug === d.tourSlug)) return;
		if (typeof d.tourSlug === 'string' && d.tourSlug !== props.tourSlug) bookedSlug.value = d.tourSlug;
		// The saved time is the guest's own pick: keep it even if it has closed since.
		timePicked.value = true;
		const today = businessDate();
		if (typeof d.date === 'string' && d.date >= today && isInSeason(d.date) && withinHorizon(d.date, today, { start: props.seasonStart, end: props.seasonEnd })) {
			date.value = d.date;
			calendar.value?.showSelected();
		}
		if (typeof d.slot === 'string' && (activeDepartures.value.length === 0 || activeDepartures.value.some((x) => x.time === d.slot))) slot.value = d.slot;
		const a = Number(d.adults);
		const c = Number(d.children) || 0;
		const i = Number(d.infants) || 0;
		if (a >= 1 && a + c + i <= maxGuests.value) {
			adults.value = a;
			children.value = c;
			infants.value = i;
		}
		for (const [key, target] of [['firstName', firstName], ['lastName', lastName], ['email', email], ['phone', phone], ['notes', notes]] as const) {
			if (typeof d[key] === 'string') target.value = d[key] as string;
		}
	} catch {
		// No draft, or offline: start empty.
	}
}

onMounted(() => {
	now.value = new Date();
	clock = setInterval(() => {
		now.value = new Date();
	}, 30_000);
	void restore();
});

onUnmounted(() => clearInterval(clock));
</script>

<template>
	<form class="flow" method="post" action="/api/bookings/draft" novalidate @submit.prevent="review">
		<section class="flow__card" aria-labelledby="date-heading">
			<h2 id="date-heading" class="flow__title"><i class="ti ti-calendar" aria-hidden="true"></i> {{ choices.length > 1 ? 'Choose a date & departure' : 'Choose a date' }}</h2>
			<p class="flow__sub">{{ choices.length > 1 ? 'Runs daily, twice a day. Pick your day and a morning or afternoon trip.' : 'Tours run every day. Pick your day.' }}</p>
			<BookingCalendar
				ref="calendar"
				v-model="date"
				:rendered-on="renderedOn"
				:season-start="seasonStart"
				:season-end="seasonEnd"
				:now="now"
				:departures="todayTimes"
			/>
			<p v-if="fieldErrors.date" class="flow__error" role="alert">{{ fieldErrors.date }}</p>
			<p class="flow__status" role="status">{{ dateNotice }}</p>

			<div class="flow__departure">
				<ChoiceCards v-if="choices.length > 1" :model-value="bookedSlug" name="tourChoice" @update:model-value="pickTour" legend="Departure time" :options="choiceOptions" />
				<p v-else-if="departures.length === 0" class="flow__line"><i class="ti ti-clock" aria-hidden="true"></i> Departure time confirmed at booking</p>
				<!-- One fixed departure: nothing to choose, and the summary shows its time and check-in. -->
				<p v-else-if="datedTimes" class="flow__line"><i class="ti ti-clock" aria-hidden="true"></i> {{ slot ? `Departure ${slot}, timed to the sunset` : 'The departure time follows the sunset; pick a date to see it' }}</p>
				<ChoiceCards v-else-if="departures.length > 1" :model-value="slot" name="slot" @update:model-value="pickSlot" legend="Departure time" :options="slotOptions" />
			</div>
		</section>

		<section class="flow__card" aria-labelledby="guests-heading">
			<h2 id="guests-heading" class="flow__title"><i class="ti ti-users" aria-hidden="true"></i> How many guests?</h2>
			<p class="flow__sub">Up to {{ maxGuests }} persons per departure, infants included.</p>
			<GuestSteppers
				v-model:adults="adults"
				v-model:children="children"
				v-model:infants="infants"
				:age-bands="ageBands"
				:adult-price="unitPrice?.adult ?? null"
				:child-price="unitPrice?.child ?? null"
				:max="maxGuests"
			/>
			<p v-if="prices" class="flow__season"><i class="ti ti-sun" aria-hidden="true"></i> {{ seasonNote }}</p>
			<p v-if="fieldErrors.adults" class="flow__error" role="alert">{{ fieldErrors.adults }}</p>
			<p class="flow__lock"><i class="ti ti-lock" aria-hidden="true"></i> We confirm your seats as soon as you pay.</p>
		</section>

		<section class="flow__card" aria-labelledby="details-heading">
			<h2 id="details-heading" class="flow__title"><i class="ti ti-user" aria-hidden="true"></i> Your details</h2>
			<p class="flow__sub">We'll send your confirmation and any updates here.</p>
			<div class="flow__fields">
				<FormField id="book-first" v-model="firstName" label="First name" name="firstName" autocomplete="given-name" placeholder="Ivan" required :error="fieldErrors.firstName" />
				<FormField id="book-last" v-model="lastName" label="Last name" name="lastName" autocomplete="family-name" placeholder="Kovač" required />
				<FormField id="book-email" v-model="email" label="Email" name="email" type="email" autocomplete="email" placeholder="ivan@example.com" required :error="fieldErrors.email" />
				<FormField id="book-phone" v-model="phone" label="Phone" name="phone" type="tel" autocomplete="tel" placeholder="+385 91 234 5678" :error="fieldErrors.phone" />
				<FormField
					id="book-notes"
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
		</section>

		<SummaryCard title="Your booking" :rows="summaryRows" :total="{ label: 'Total (incl. VAT)', value: total !== null ? formatEuro(total) : 'Price on request' }">
			<p v-if="feeLabel" class="flow__fee">{{ feeLabel }}</p>
			<p class="flow__notes">{{ priceSummary }}</p>
		</SummaryCard>

		<div class="flow__actions">
			<Button type="submit" size="lg" block icon-end="arrow-right" :aria-disabled="!canSubmit || sending ? 'true' : undefined" :aria-busy="sending" aria-describedby="flow-hint">
				Review booking
			</Button>
			<p id="flow-hint" class="flow__hint" aria-live="polite">
				<template v-if="missing.length">To continue, add {{ missing.join(', ') }}.</template>
			</p>
			<p v-if="submitError" class="flow__error" role="alert">{{ submitError }}</p>
			<Button :href="`/tours/${bookedSlug}/`" variant="secondary" block>← Back to tour</Button>
			<p class="flow__policy"><i class="ti ti-shield-check" aria-hidden="true"></i> {{ CANCELLATION_SHORT }}</p>
		</div>
	</form>
</template>

<style scoped>
@layer components {
	/* §8.1.1 cards */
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

	.flow__departure {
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

	.flow__lock {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: var(--space-3) 0 0;
		padding: 10px var(--space-3);
		border-radius: var(--radius-md);
		background: var(--color-background-secondary);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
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

	.flow__fee,
	.flow__notes {
		margin: 6px 0 0;
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
		text-align: right;
	}

	.flow__fee {
		color: var(--color-text-secondary);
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

	.flow__policy {
		margin: var(--space-1) 0 0;
		font-size: var(--font-size-sm);
		text-align: center;
		color: var(--color-text-success);
	}

	@media (max-width: 768px) {
		.flow__fields {
			grid-template-columns: 1fr;
		}
	}
}
</style>
