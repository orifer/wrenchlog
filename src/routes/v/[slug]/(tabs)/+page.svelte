<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Button, ComponentAlerts, RoadAhead, SystemsBoard } from '#lib';
	import { componentAlerts } from '#lib/domain/components.js';
	import { shoppingList } from '#lib/domain/parts.js';
	import { enhance } from '#lib/enhance.js';
	import { formatDate, formatNumber } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const view = $derived(page.url.searchParams.get('view') === 'systems' ? 'systems' : 'road');
	const o = $derived(data.overview);
	const alerts = $derived(componentAlerts(data.file, data.today));

	/** The generic schedules that come with the app; both for an "other" vehicle. */
	const STARTER_NAMES = { motorcycle: 'Motorcycle', car: 'Car' } as const;
	const starters = $derived(
		data.file.vehicle.type === 'other'
			? (['motorcycle', 'car'] as const)
			: ([data.file.vehicle.type] as const)
	);
	const importHref = $derived(resolve('/v/[slug]/notebook/import', { slug: data.slug }));
	const here = $derived(resolve('/v/[slug]/(tabs)', { slug: data.slug }));
	const title = $derived(
		`${o.counts.overdue ? `(${o.counts.overdue}) ` : ''}${data.file.vehicle.name} · Wrenchlog`
	);
</script>

<svelte:head>
	<title>{title}</title>
</svelte:head>

<main class="page">
	{#if data.file.tasks.length === 0}
		<div class="empty">
			<h2>No tasks yet</h2>
			<p class="muted">
				Add the maintenance jobs you want to keep track of, such as an oil change every {formatNumber(
					8000
				)}
				{data.units.distance} or 12 months, whichever comes first. The intervals usually come from the
				owner's manual.
			</p>
			<p class="muted">
				Or start from a generic schedule: you choose which tasks to take, then set their intervals
				from your manual.
			</p>
			<div class="starts">
				{#each starters as kind (kind)}
					<form method="POST" action="{importHref}?/starter" use:enhance>
						<input type="hidden" name="kind" value={kind} />
						<Button type="submit" variant="primary">
							{starters.length > 1 ? `${STARTER_NAMES[kind]} starter` : 'Use the starter schedule'}
						</Button>
					</form>
				{/each}
				<Button href={resolve('/v/[slug]/tasks/new', { slug: data.slug })}>Add first task</Button>
			</div>
		</div>
	{:else}
		<nav class="views" aria-label="Status view">
			<a href={here} aria-current={view === 'road' ? 'page' : undefined}>Road ahead</a>
			<a href="{here}?view=systems" aria-current={view === 'systems' ? 'page' : undefined}>
				Systems
			</a>
		</nav>

		{#if o.currentKm === undefined}
			<p class="hint small">
				The odometer isn't set yet, so tasks due by distance can't be placed.
				<a href={resolve('/v/[slug]/km', { slug: data.slug })}>Enter it now</a>
			</p>
		{/if}

		{#if o.laidUpUntil}
			<p class="hint small">
				Laid up until {formatDate(o.laidUpUntil)}: no riding is expected before then, so dates by
				distance count from that day.
				<a href={resolve('/v/[slug]/edit', { slug: data.slug })}>Change</a>
			</p>
		{/if}

		{#if o.currentKmStale && o.currentKmDate}
			<p class="hint small">
				The last odometer reading is from {formatDate(o.currentKmDate)}, so tasks due by distance
				may be closer than they look.
				<a href={resolve('/v/[slug]/km', { slug: data.slug })}>Update it</a>
			</p>
		{/if}

		{#snippet road()}
			{#if !o.overdue.length && !o.bundles.length && !o.unknown.length && !o.unplaced.length}
				<p class="muted">Nothing scheduled: none of the active tasks has an interval.</p>
			{/if}
			<RoadAhead
				slug={data.slug}
				{o}
				today={data.today}
				distance={data.units.distance}
				shopping={(ids: string[]) => shoppingList(data.file, ids)}
				currency={data.currency}
			/>
		{/snippet}
		{#snippet systems()}
			<SystemsBoard slug={data.slug} {o} today={data.today} distance={data.units.distance} />
		{/snippet}

		<!-- A phone shows one view, chosen with the switch; a desktop shows both side by side. -->
		<div class="side-by-side">
			<div class="column" class:off={view === 'systems'}>
				{@render road()}
			</div>
			<section class="column" class:off={view !== 'systems'} aria-labelledby="systems-heading">
				<h2 id="systems-heading" class="systems-heading">Systems</h2>
				{@render systems()}
			</section>
		</div>
	{/if}

	<ComponentAlerts slug={data.slug} {alerts} />
</main>

<style>
	.page {
		gap: var(--space-4);
	}

	.views {
		display: flex;
		gap: var(--space-1);
		padding: var(--space-1);
		border-radius: var(--radius-sm);
		background: var(--nav);
		border: 1px solid var(--line);
	}

	.views a {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 36px;
		border-radius: var(--radius-xs);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--muted);
		text-decoration: none;
	}

	.views a[aria-current='page'] {
		background: var(--line);
		color: var(--text);
	}

	.side-by-side {
		display: contents;
	}

	.column {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		min-width: 0;
	}

	.off,
	.systems-heading {
		display: none;
	}

	@media (min-width: 64rem) {
		.views {
			display: none;
		}

		.side-by-side {
			display: grid;
			grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
			gap: var(--space-6);
			align-items: start;
		}

		.off {
			display: flex;
		}

		.systems-heading {
			display: block;
		}
	}

	.empty {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-5) var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.starts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.hint {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1px solid var(--line);
	}
</style>
