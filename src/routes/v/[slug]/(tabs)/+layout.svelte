<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { TabBar } from '#lib';
	import { formatDate, formatDistance, formatMonthly } from '#lib/format.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const o = $derived(data.overview);
	const notebook = $derived(resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug }));
	// The Notebook has the search field itself.
	const onNotebook = $derived(page.url.pathname === notebook);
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
	<header class="vehicle-header">
		<div class="who">
			<a
				class="name"
				href={resolve('/garage')}
				aria-label="{data.file.vehicle.name}, back to garage"
			>
				{data.file.vehicle.name}
			</a>
			<p class="num muted small">
				{#if o.currentKm !== undefined}{formatDistance(
						o.currentKm,
						data.units.distance
					)}{#if o.currentKmStale && o.currentKmDate}<span class="stale">
							on {formatDate(o.currentKmDate)}
						</span>{/if}{:else}Odometer not set{/if}
				{#if o.laidUpUntil}<span class="rate">
						· laid up until {formatDate(o.laidUpUntil)}
					</span>{:else if o.kmPerDay}<span class="rate">
						· ≈ {formatMonthly(o.kmPerDay.value, data.units.distance)}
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
		<a class="update-km" href={resolve('/v/[slug]/km', { slug: data.slug })}>
			{data.units.distance === 'mi' ? 'Update miles' : 'Update km'}
		</a>
	</header>

	<div class="content">
		{@render children()}
	</div>

	<a class="fab" href={resolve('/v/[slug]/log', { slug: data.slug })} aria-label="Log service">
		<svg
			width="26"
			height="26"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.6"
			aria-hidden="true"
		>
			<path d="M12 5v14M5 12h14" />
		</svg>
	</a>

	<div class="tabs">
		<TabBar {tabs} current={page.url.pathname} label="{data.file.vehicle.name} sections" />
	</div>
</div>

<style>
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

	.vehicle-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		width: 100%;
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-4) var(--space-4) var(--space-2);
	}

	.who {
		flex: 1;
		min-width: 0;
	}

	.search {
		display: grid;
		place-items: center;
		flex: none;
		width: var(--touch);
		height: var(--touch);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--text);
	}

	.name {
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
		display: grid;
		place-items: center;
		width: 60px;
		height: 60px;
		border-radius: 16px;
		background: var(--accent);
		color: var(--on-accent);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.25);
		z-index: 2;
	}

	.tabs {
		position: sticky;
		bottom: 0;
		z-index: 1;
	}
</style>
