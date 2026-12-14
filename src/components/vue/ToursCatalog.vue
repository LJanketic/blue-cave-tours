<script setup lang="ts">
/*
 * Tours overview results (spec §6.2.2): count, "Clear filters", the card grid
 * and the empty state. The filters live in TourFilters.vue (the hero); both
 * read catalogState. Without JavaScript the server-rendered full list shows.
 */
import { computed, onMounted, ref } from 'vue';
import type { TourCardDTO } from '../../lib/cards';
import { catalogState } from '../../lib/tours-catalog-state';
import { filterCatalog, parseCatalogQuery } from '../../lib/tour-filters';
import { buildYourOwnLast, isBuildYourOwn, withBuildYourOwnBadge } from '../../lib/build-your-own';
import TourCard from './TourCard.vue';
import { cardPhotoSrc } from '../../lib/cards';
import { formatEuro, formatFromPrice } from '../../lib/price';
import EmptyState from '../ui/EmptyState.vue';
import Button from '../ui/Button.vue';

const props = defineProps<{ tours: TourCardDTO[] }>();

// Until this island has mounted it renders exactly what the server did (the
// full list): the hero's chips may already have read filters from the URL,
// and hydrating straight into a filtered list would mismatch the HTML.
const mounted = ref(false);
const query = computed(() => (mounted.value ? catalogState : parseCatalogQuery('')));
// The custom private day closes the list as the "Build your own" card, whatever the sort.
const shown = computed(() => buildYourOwnLast(filterCatalog(props.tours, query.value)).map(withBuildYourOwnBadge));
const filtered = computed(
	() => query.value.filters.length > 0 || query.value.destination !== '' || query.value.q.trim() !== '',
);

// Compact 2.0 phone cards (as TourCardCompact.astro): "duration · group or private" and the price unit.
function kindOf(tour: TourCardDTO): string {
	const group = tour.types.includes('group');
	const priv = tour.types.includes('private');
	return group && priv ? 'Group or private' : priv ? 'Private' : 'Group tour';
}
function badgeClass(tour: TourCardDTO): string {
	if (!tour.badge) return '';
	if (tour.badge.tone === 'private' || tour.badge.tone === 'premium') return 'is-priv';
	return tour.badge.label === 'Best seller' ? 'is-best' : '';
}

function clearFilters() {
	Object.assign(catalogState, { filters: [], destination: '', q: '' });
}

onMounted(() => {
	if (!catalogState.ready) {
		Object.assign(catalogState, parseCatalogQuery(window.location.search), { ready: true });
	}
	mounted.value = true;
});
</script>

<template>
	<div class="tours-results">
		<div class="tours-results__bar">
			<p class="tours-results__count" aria-live="polite">
				<strong>{{ shown.length }}</strong>
				{{ shown.length === 1 ? 'tour' : 'tours' }}{{ filtered ? (shown.length === 1 ? ' matches your filters' : ' match your filters') : '' }}
			</p>
			<button v-if="filtered" type="button" class="tours-results__clear" @click="clearFilters">Clear filters</button>
		</div>
		<ul v-if="shown.length" class="tours-results__grid" role="list">
			<li v-for="tour in shown" :key="tour.slug" :class="{ 'tours-results__custom': isBuildYourOwn(tour) }">
				<TourCard :tour="tour" />
			</li>
		</ul>
		<!-- Compact 2.0, phones: two columns of quiet cards (photo, badge, name, duration and type, price). -->
		<ul v-if="shown.length" class="tours-results__compact" role="list">
			<li v-for="tour in shown" :key="tour.slug">
				<a class="tq" :href="`/tours/${tour.slug}/`">
					<span class="tq__img">
						<img
							v-if="tour.photo"
							:src="cardPhotoSrc(tour.photo)"
							:srcset="tour.photo.srcset"
							sizes="(max-width: 768px) 50vw, 1px"
							:alt="tour.photo.alt"
							loading="lazy"
							decoding="async"
						/>
						<i v-else class="ti ti-sailboat" aria-hidden="true"></i>
						<span v-if="tour.badge" class="tq__badge" :class="badgeClass(tour)">{{ tour.badge.label }}</span>
					</span>
					<h3 class="tq__name">{{ tour.title }}</h3>
					<span class="tq__meta"><span class="sr-only">Duration: </span>{{ tour.durationShort }} · {{ kindOf(tour) }}</span>
					<span class="tq__price">
						<template v-if="tour.fromPrice">from <b>{{ formatEuro(tour.fromPrice) }}</b> {{ tour.priceUnit === 'boat' ? '/ boat' : '/ person' }}</template>
						<b v-else>{{ formatFromPrice(null, tour.priceUnit) }}</b>
					</span>
					<span v-if="tour.feeLabel" class="tq__fee">{{ tour.feeLabel }}</span>
				</a>
			</li>
		</ul>
		<EmptyState v-else icon="mood-sad" text="No tours match your filters.">
			<Button variant="secondary" size="sm" @click="clearFilters">Clear filters</Button>
		</EmptyState>
	</div>
</template>

<style scoped>
@layer components {
	.tours-results {
		padding-top: var(--space-7);
	}

	.tours-results__bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: 28px;
		margin-bottom: var(--space-4);
	}

	.tours-results__count {
		margin: 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	.tours-results__count strong {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
	}

	.tours-results__clear {
		min-height: 24px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--color-text-info);
		font: inherit;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		cursor: pointer;
	}

	.tours-results__clear:hover {
		text-decoration: underline;
	}

	.tours-results__grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tours-results__grid > li {
		display: flex;
	}

	.tours-results__grid > li > :deep(*) {
		flex: 1;
	}

	.tours-results__compact {
		display: none;
	}

	/* ---------- Compact 2.0, phones ---------- */
	@media (max-width: 768px) {
		.tours-results {
			padding-top: var(--space-4);
		}

		.tours-results__grid {
			display: none;
		}

		.tours-results__compact {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 20px var(--space-3);
			margin: 0 0 var(--space-6);
			padding: 0;
			list-style: none;
		}

		.tq {
			display: flex;
			flex-direction: column;
			min-width: 0;
			color: inherit;
			text-decoration: none;
		}

		.tq__img {
			position: relative;
			display: flex;
			align-items: center;
			justify-content: center;
			aspect-ratio: 4 / 5;
			overflow: hidden;
			border-radius: var(--radius-lg);
			background: var(--color-background-photo-placeholder);
			color: var(--color-text-tertiary);
			font-size: 28px;
		}

		.tq__img img {
			position: absolute;
			inset: 0;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}

		.tq__badge {
			position: absolute;
			top: var(--space-2);
			left: var(--space-2);
			padding: 3px 7px;
			border-radius: var(--radius-pill);
			background: var(--color-surface-badge);
			color: var(--color-text-primary);
			font-size: 11px;
			font-weight: var(--font-weight-semibold);
			line-height: 1.2;
		}

		.tq__badge.is-best {
			background: var(--color-background-brand);
			color: var(--color-text-on-image);
		}

		.tq__badge.is-priv {
			color: var(--color-category-private-text);
		}

		.tq__name {
			margin: var(--space-2) 0 0;
			font-size: var(--font-size-sm);
			font-weight: var(--font-weight-semibold);
			line-height: 1.25;
			color: var(--color-text-primary);
		}

		.tq__meta {
			margin-top: 2px;
			font-size: 12px;
			color: var(--color-text-secondary);
		}

		.tq__price {
			margin-top: 4px;
			font-size: var(--font-size-xs);
			color: var(--color-text-primary);
		}

		.tq__price b {
			font-weight: var(--font-weight-semibold);
		}

		.tq__fee {
			margin-top: 2px;
			font-size: 11px;
			line-height: 1.3;
			color: var(--color-text-secondary);
		}
	}

	/* The "Build your own" card: the private card's gold wash, as on the "Group or private?" card. */
	.tours-results__custom :deep(.tour-card-ui__body) {
		background: var(--color-premium-card-bg);
	}
}
</style>
