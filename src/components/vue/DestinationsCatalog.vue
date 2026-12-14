<script setup lang="ts">
/*
 * Destinations results (spec §6.4): a labelled count, the card grid and the
 * empty state. The chips live in DestinationFilters.vue (the hero); both read
 * destinationsState. Without JavaScript every destination shows.
 */
import { computed, onMounted, ref } from 'vue';
import type { DestinationCardDTO } from '../../lib/cards';
import { DESTINATION_FILTERS, destinationsState } from '../../lib/destinations-catalog-state';
import DestinationCard from './DestinationCard.vue';
import EmptyState from '../ui/EmptyState.vue';
import { cardPhotoSrc } from '../../lib/cards';

/** Compact 2.0 card text: "Blue Cave (Biševo)" → "Blue Cave"; the region after "·". */
const shortName = (name: string) => name.split('(')[0].trim();
const regionTail = (region: string) => region.split('·').pop()?.trim() ?? region;

const props = defineProps<{ destinations: DestinationCardDTO[] }>();

const mounted = ref(false);
onMounted(() => (mounted.value = true));
const category = computed(() => (mounted.value ? destinationsState.category : ''));
const shown = computed(() =>
	category.value ? props.destinations.filter((d) => d.categories.includes(category.value as never)) : props.destinations,
);
const label = computed(() => DESTINATION_FILTERS.find((f) => f.id === category.value)?.label ?? 'All destinations');
</script>

<template>
	<div class="dest-results">
		<h2 class="dest-results__label" aria-live="polite">{{ label }} ({{ shown.length }})</h2>
		<ul v-if="shown.length" class="dest-results__grid" role="list">
			<li v-for="destination in shown" :key="destination.slug">
				<DestinationCard :destination="destination" />
			</li>
		</ul>
		<!-- Compact 2.0, phones only (board DestinationsCompactD): quiet cards, photo · place · name · boat time · tours. -->
		<ul v-if="shown.length" class="dest-results__compact" role="list">
			<li v-for="destination in shown" :key="destination.slug">
				<a class="dq" :href="`/destinations/${destination.slug}/`">
					<span class="dq__img">
						<img
							v-if="destination.photo"
							:src="cardPhotoSrc(destination.photo)"
							:srcset="destination.photo.srcset"
							sizes="50vw"
							alt=""
							loading="lazy"
							decoding="async"
						/>
						<i v-else class="ti ti-map-pin" aria-hidden="true"></i>
					</span>
					<span class="dq__sub">{{ regionTail(destination.region) }}</span>
					<h3 class="dq__name">{{ shortName(destination.name) }}</h3>
					<span v-if="destination.travelTime" class="dq__time">
						<i class="ti ti-speedboat" aria-hidden="true"></i>
						<span class="sr-only">Boat time from Split: </span>{{ destination.travelTime }}
					</span>
					<span class="dq__count">{{ destination.tourCount }} {{ destination.tourCount === 1 ? 'tour' : 'tours' }} ›</span>
				</a>
			</li>
		</ul>
		<EmptyState v-else icon="compass-off" text="No destinations match this filter." class="dest-results__empty" />
	</div>
</template>

<style scoped>
@layer components {
	.dest-results {
		padding-top: 28px;
	}

	/* board 04 .section-label */
	.dest-results__label {
		margin: 0 0 var(--space-3);
		font-size: var(--font-size-micro);
		font-weight: var(--font-weight-medium);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-text-tertiary);
	}

	/* 20 Oct handoff: 3 columns, 2 from 1024px, 1 from 640px. */
	.dest-results__grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-5);
		margin: 0 0 28px;
		padding: 0;
		list-style: none;
	}

	.dest-results__grid > li {
		display: flex;
	}

	.dest-results__grid > li > :deep(*) {
		flex: 1;
	}

	.dest-results__compact {
		display: none;
	}

	.dest-results__empty {
		padding: 2.5rem;
	}

	@media (max-width: 1024px) {
		.dest-results__grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 640px) {
		.dest-results__grid {
			grid-template-columns: 1fr;
			gap: 14px;
		}
	}

	/* Compact 2.0, phones: two columns of quiet cards (board DestinationsCompactD, variant D). */
	@media (max-width: 768px) {
		.dest-results {
			padding-top: var(--space-4);
		}

		.dest-results__grid {
			display: none;
		}

		.dest-results__compact {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 20px var(--space-3);
			margin: 0 0 var(--space-6);
			padding: 0;
			list-style: none;
		}

		.dq {
			display: flex;
			flex-direction: column;
			min-width: 0;
			color: inherit;
			text-decoration: none;
		}

		.dq__img {
			position: relative;
			display: flex;
			align-items: center;
			justify-content: center;
			aspect-ratio: 4 / 3;
			overflow: hidden;
			border-radius: var(--radius-lg);
			background: var(--color-background-photo-placeholder);
		}

		.dq__img img {
			position: absolute;
			inset: 0;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}

		.dq__img .ti {
			font-size: 28px;
			color: var(--color-border-secondary);
		}

		.dq__sub {
			margin: 10px 0 2px;
			font-size: 10px;
			font-weight: var(--font-weight-semibold);
			letter-spacing: 0.08em;
			text-transform: uppercase;
			color: var(--color-text-secondary);
		}

		.dq__name {
			margin: 0;
			font-size: 15px;
			font-weight: var(--font-weight-semibold);
			line-height: 1.2;
			color: var(--color-text-primary);
		}

		.dq__time {
			display: inline-flex;
			align-items: center;
			gap: 4px;
			margin-top: 2px;
			font-size: 12px;
			color: var(--color-text-secondary);
		}

		.dq__count {
			margin-top: 6px;
			font-size: 12px;
			font-weight: var(--font-weight-semibold);
			color: var(--color-text-brand);
		}
	}
}
</style>
