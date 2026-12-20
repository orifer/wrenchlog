<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Icon, KmSheet, TabBar } from '#lib';
	import { formatDate, formatDistance, formatMonthly } from '#lib/format.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const o = $derived(data.overview);
	const kmHref = $derived(resolve('/v/[slug]/km', { slug: data.slug }));
	let kmOpen = $state(false);

	/** Update km opens as a sheet over the tab; a click meant for a new tab still opens the page. */
	function openKm(e: MouseEvent) {
		if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		kmOpen = true;
	}
	const notebook = $derived(resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug }));
	// Tabs are matched by route, not by path: while the server renders, resolve() gives
	// relative paths, so comparing those with the address marked no tab until the page ran.
	const routes = [
		'/v/[slug]/(tabs)',
		'/v/[slug]/(tabs)/history',
		'/v/[slug]/(tabs)/notebook',
		'/v/[slug]/(tabs)/more'
	];
	// The Notebook has the search field itself.
	const onNotebook = $derived(page.route.id === routes[2]);
	const tabs = $derived([
		{
			href: resolve('/v/[slug]/(tabs)', { slug: data.slug }),
			label: 'Status',
			badge: o.counts.overdue,
			badgeLabel: `${o.counts.overdue} overdue`
		},
		{ href: resolve('/v/[slug]/(tabs)/history', { slug: data.slug }), label: 'History' },
		{ href: notebook, label: 'Notebook' },
		{ href: resolve('/v/[slug]/(tabs)/more', { slug: data.slug }), label: 'More' }
	]);
</script>

<div class="shell">
	<header class="vehicle-header" class:no-search={onNotebook}>
		<div class="who">
			<a
				class="name"
				href={resolve('/garage')}
				aria-label="{data.file.vehicle.name}, back to garage"
			>
				{#if data.file.vehicle.colour}<span
						class="colour"
						style:background="var(--vc-{data.file.vehicle.colour}-ink)"
						aria-hidden="true"
					></span>{/if}{data.file.vehicle.name}
			</a>
			<p class="num muted small reading">
				{#if o.currentKm !== undefined}{formatDistance(
						o.currentKm,
						data.units.distance
					)}{#if o.currentKmStale && o.currentKmDate}<span class="stale">
							on {formatDate(o.currentKmDate)}
						</span>{/if}{:else}Odometer not set{/if}{#if o.laidUpUntil}&nbsp;·
					<span class="rate">
						laid up until {formatDate(o.laidUpUntil)}
					</span>{:else if o.kmPerDay}&nbsp;·
					<span class="rate">
						≈ {formatMonthly(o.kmPerDay.value, data.units.distance)}
						{data.units.distance}/month
					</span>{/if}
			</p>
		</div>
		{#if !onNotebook}
			<a class="search" href="{notebook}?search" aria-label="Search">
				<svg
					width="20"
					height="20"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.2"
					aria-hidden="true"
				>
					<circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
				</svg>
			</a>
		{/if}
		<a class="update-km" href={kmHref} onclick={openKm}>
			{data.units.distance === 'mi' ? 'Update miles' : 'Update km'}
		</a>
	</header>

	<div class="content">
		{@render children()}
	</div>

	<a class="fab" href={resolve('/v/[slug]/log', { slug: data.slug })}>
		<Icon name="wrench" size={22} />
		<span>Log service</span>
	</a>

	<KmSheet
		bind:open={kmOpen}
		action={kmHref}
		slug={data.slug}
		unit={data.units.distance}
		currentKm={o.currentKm}
		today={data.today}
	/>

	<div class="tabs">
		<TabBar
			{tabs}
			current={tabs[routes.indexOf(page.route.id ?? '')]?.href}
			label="{data.file.vehicle.name} sections"
		/>
	</div>
</div>

<style>
	/* The vehicle's colour beside its name (U23). */
	.colour {
		display: inline-block;
		width: 12px;
		height: 12px;
		margin-right: var(--space-2);
		border-radius: 50%;
		vertical-align: 0.1em;
	}

	.shell {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}

	.rate {
		white-space: nowrap;
	}

	.stale {
		margin-left: 0.3em;
		color: var(--soon-ink);
	}

	/* On a phone the buttons leave the name too little room for the odometer line, so
	   that line gets the full width below them. Wider, the buttons sit beside both. */
	.vehicle-header {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		grid-template-areas:
			'name search km'
			'reading reading reading';
		align-items: center;
		column-gap: var(--space-3);
		row-gap: var(--space-1);
		width: 100%;
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-4) var(--space-4) var(--space-2);
	}

	.vehicle-header.no-search {
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas:
			'name km'
			'reading reading';
	}

	@media (min-width: 30rem) {
		.vehicle-header {
			grid-template-areas:
				'name search km'
				'reading search km';
			row-gap: 0;
		}

		.vehicle-header.no-search {
			grid-template-areas:
				'name km'
				'reading km';
		}
	}

	.who {
		display: contents;
	}

	.reading {
		grid-area: reading;
		margin: 0;
	}

	.search {
		grid-area: search;
		display: grid;
		place-items: center;
		flex: none;
		width: var(--touch);
		height: var(--touch);
		border-radius: var(--radius-sm);
		border: 1px solid var(--field-line);
		background: var(--surface);
		color: var(--text);
	}

	.name {
		grid-area: name;
		display: block;
		font-family: var(--font-head);
		font-weight: 700;
		font-size: var(--text-xl);
		text-transform: uppercase;
		letter-spacing: 0.02em;
		line-height: 1.15;
		color: var(--text);
		text-decoration: none;
		overflow-wrap: anywhere;
		/* A taller target without moving anything. */
		padding-block: 8px;
		margin-block: -8px;
	}

	.update-km {
		grid-area: km;
		display: inline-flex;
		align-items: center;
		flex: none;
		min-height: var(--touch);
		padding: 0 var(--space-4);
		border-radius: var(--radius-sm);
		border: 1.5px solid var(--accent);
		color: var(--accent-text);
		font-weight: 600;
		font-size: var(--text-sm);
		text-decoration: none;
	}

	.content {
		flex: 1;
		/* room for the log-service button above the tabs */
		padding-bottom: 88px;
	}

	.fab {
		position: fixed;
		right: max(var(--space-5), calc((100vw - var(--content-max)) / 2 + var(--space-5)));
		bottom: calc(80px + env(safe-area-inset-bottom));
		/* Says what it does (U12): a wrench and "Log service", the one primary action. */
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		height: 56px;
		padding: 0 var(--space-5) 0 var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 700;
		text-decoration: none;
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.25);
		z-index: 2;
	}

	.tabs {
		position: sticky;
		bottom: 0;
		z-index: 1;
	}

	/* Desktop: the tabs become a side navigation with the log button on top, and the
	   header and content share one wider column beside it. */
	@media (min-width: 64rem) {
		.shell {
			display: grid;
			grid-template-columns: var(--side-width) minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			/* The side's colour runs the full height, however long the page. */
			background: linear-gradient(
				to right,
				var(--nav) calc(var(--side-width) - 1px),
				var(--line) 0 var(--side-width),
				transparent 0
			);
		}

		.vehicle-header,
		.content {
			grid-column: 2;
			width: 100%;
			max-width: var(--wide-max);
			margin: 0 auto;
		}

		.vehicle-header {
			padding: var(--space-5) var(--space-4) var(--space-3);
		}

		.content {
			padding-bottom: 0;
		}

		.content :global(.page) {
			max-width: none;
		}

		.tabs {
			grid-column: 1;
			grid-row: 1 / span 2;
			align-self: start;
			top: 0;
			height: 100dvh;
			padding-top: calc(var(--space-5) + 52px + var(--space-4));
		}

		.fab {
			top: var(--space-5);
			left: var(--space-3);
			right: auto;
			bottom: auto;
			width: calc(var(--side-width) - 2 * var(--space-3));
			height: 52px;
			padding: 0;
			justify-content: center;
			border-radius: var(--radius-md);
			box-shadow: none;
		}
	}
</style>
