<script lang="ts">
	import { Button, Icon, VehicleIcon } from '#lib';
	import { componentWarnings } from '#lib/domain/components.js';
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { yearCosts } from '#lib/domain/costs.js';
	import { formatDate, formatDistance, formatMoney } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const TYPE_NAMES = { motorcycle: 'Motorcycle', car: 'Car', other: 'Vehicle' } as const;
	const DAYS_PER_YEAR = 365.25;

	const v = $derived(data.file.vehicle);
	const model = $derived([v.make, v.model].filter(Boolean).join(' ') || v.name);
	const kind = $derived([TYPE_NAMES[v.type], v.year].filter(Boolean).join('\u00a0· '));
	const masked = (value: string | undefined, keep: number) =>
		value ? `•••• ${value.slice(-keep)}` : undefined;
	const year = $derived(Number(data.today.slice(0, 4)));
	const spent = $derived(yearCosts(data.file, year, data.today).spent);
	const wished = $derived(data.file.tools.filter((t) => !t.owned).length);
	const toCheck = $derived(componentWarnings(data.file, data.today));
	const edit = $derived(resolve('/v/[slug]/edit', { slug: data.slug }));
	const perDay = $derived(data.overview.kmPerDay?.value);

	/** The vehicle's facts on its card; an empty one shows a dash. */
	const facts = $derived([
		{ name: 'Plate', value: masked(v.licensePlate, 3) },
		{ name: 'VIN', value: masked(v.vin, 4) },
		{ name: 'Owned since', value: v.ownedSince ? formatDate(v.ownedSince) : undefined },
		{
			name: 'Yearly budget',
			value:
				v.maintenanceBudget !== undefined
					? formatMoney(v.maintenanceBudget, data.currency)
					: undefined
		},
		{
			name: 'Workshop price',
			value: v.workshopPrice !== undefined ? formatMoney(v.workshopPrice, data.currency) : undefined
		},
		{
			name: data.units.distance === 'mi' ? 'Miles a year' : 'Km a year',
			value:
				perDay !== undefined
					? formatDistance(Math.round(perDay * DAYS_PER_YEAR), data.units.distance)
					: undefined
		}
	]);

	type Row = { href: string; name: string; value?: string | number; warn?: boolean };
	/** Places to go, in labelled groups (U13). */
	const groups = $derived<{ label: string; rows: Row[] }[]>([
		{
			label: 'Maintenance',
			rows: [
				{
					href: resolve('/v/[slug]/tasks', { slug: data.slug }),
					name: 'Schedule & tasks',
					value: `${data.file.tasks.length} task${data.file.tasks.length === 1 ? '' : 's'}`
				},
				{
					href: resolve('/v/[slug]/parts', { slug: data.slug }),
					name: 'Parts',
					value: data.file.parts.length || undefined
				},
				{
					href: resolve('/v/[slug]/tools', { slug: data.slug }),
					name: 'Tools & wishlist',
					value: wished ? `${wished} to buy` : data.file.tools.length || undefined
				},
				{
					href: resolve('/v/[slug]/tyres', { slug: data.slug }),
					name: 'Tyres & battery',
					value: toCheck ? `${toCheck} to check` : undefined,
					warn: toCheck > 0
				}
			]
		},
		{
			label: 'Money and the year',
			rows: [
				{
					href: resolve('/v/[slug]/costs', { slug: data.slug }),
					name: 'Costs',
					value: spent ? `${formatMoney(spent, data.currency)} in ${year}` : undefined
				},
				{
					href: resolve('/v/[slug]/year', { slug: data.slug }),
					name: 'Year in review',
					value: year
				}
			]
		},
		{
			label: 'Notebook',
			rows: [
				{
					href: resolve('/v/[slug]/documents', { slug: data.slug }),
					name: 'Manuals & documents',
					value: data.file.documents.length || undefined
				},
				{
					href: resolve('/v/[slug]/notebook/sections', { slug: data.slug }),
					name: 'Sections',
					value: data.file.sections.length
				}
			]
		},
		{
			label: 'Hand-over',
			rows: [
				{
					href: resolve('/v/[slug]/hand-over', { slug: data.slug }),
					name: 'Export vehicle',
					value: 'Wrenchlog file'
				},
				{
					href: resolve('/v/[slug]/report', { slug: data.slug }),
					name: 'Service history report',
					value: 'For a buyer'
				},
				{
					href: resolve('/v/[slug]/pack', { slug: data.slug }),
					name: 'Make a pack',
					value: 'For other owners'
				}
			]
		},
		{
			label: 'App',
			rows: [
				{ href: resolve('/garage'), name: 'Garage' },
				{ href: resolve('/settings'), name: 'Settings' }
			]
		}
	]);
</script>

<svelte:head>
	<title>More · {v.name} · Wrenchlog</title>
</svelte:head>

<main class="page">
	{#if v.status === 'archived'}
		<div class="archived-note">
			<p>This vehicle is archived: it's hidden from the start page and its history is kept.</p>
			<form method="POST" action="?/restore" data-saved="Restored" use:enhance>
				<button class="link">Restore it</button>
			</form>
		</div>
	{/if}

	<section class="vehicle" aria-label="Vehicle">
		<div class="who">
			<VehicleIcon type={v.type} colour={v.colour} />
			<div class="names">
				<p class="model">{model}</p>
				<p class="muted small">{kind}</p>
			</div>
			<Button href={edit} small>Edit</Button>
		</div>
		<dl class="facts">
			{#each facts as f (f.name)}
				<div>
					<dt class="caption">{f.name}</dt>
					<dd class="num" class:muted={!f.value}>{f.value ?? '—'}</dd>
				</div>
			{/each}
		</dl>
	</section>

	{#each groups as g (g.label)}
		<section>
			<h2 class="label">{g.label}</h2>
			<ul class="rows">
				{#each g.rows as r (r.name)}
					<li>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
						<a href={r.href}>
							<span>{r.name}</span>
							<span class="end">
								{#if r.value !== undefined}<span class="value num" class:warn={r.warn}>
										{r.value}
									</span>{/if}
								<span class="chevron"><Icon name="chevron" size={16} /></span>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}

	<section class="last" aria-label="Archive or delete">
		<div class="last-buttons">
			{#if v.status === 'active'}
				<form
					method="POST"
					action="?/archive"
					data-saved="Archived"
					use:enhance={({ cancel }) => {
						if (
							!confirm(
								`Archive ${v.name}? It's hidden from the start page; you can restore it from the garage.`
							)
						)
							cancel();
					}}
				>
					<Button type="submit" variant="quiet" block>Archive vehicle</Button>
				</form>
			{/if}
			<Button href={resolve('/v/[slug]/delete', { slug: data.slug })} variant="danger" block>
				Delete vehicle
			</Button>
		</div>
		{#if v.status === 'active'}
			<p class="muted small">Archive hides it from the garage and keeps every record.</p>
		{/if}
	</section>
</main>

<style>
	.page {
		gap: var(--space-5);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	/* The vehicle as a card: who it is, one Edit, and its facts in a grid. */
	.vehicle {
		gap: var(--space-4);
		padding: var(--space-4);
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
		background: var(--surface);
	}

	.who {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.names {
		flex: 1;
		min-width: 0;
	}

	.model {
		margin: 0;
		font-family: var(--font-head);
		font-size: var(--text-lg);
		font-weight: 700;
		line-height: 1.15;
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}

	.names p {
		margin: 0;
	}

	.facts {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-3) var(--space-3);
		margin: 0;
		padding-top: var(--space-3);
		border-top: 1px solid var(--line);
	}

	.facts dd {
		margin: var(--space-1) 0 0;
		font-size: var(--text-sm);
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.facts .muted {
		font-weight: 400;
	}

	.rows a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: 48px;
		padding: 0 var(--space-3) 0 var(--space-4);
		color: var(--text);
		font-size: var(--text-md);
		text-decoration: none;
	}

	.end {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-width: 0;
	}

	.value {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
		font-size: var(--text-sm);
	}

	.value.warn {
		color: var(--overdue-ink);
		font-weight: 600;
	}

	.chevron {
		color: var(--muted);
	}

	/* Archive and Delete, apart from the places to go. */
	.last {
		gap: var(--space-3);
		padding-top: var(--space-5);
		border-top: 1px dashed var(--line);
	}

	.last-buttons {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
		gap: var(--space-3);
	}

	.last p {
		margin: 0;
	}

	.archived-note {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.archived-note p {
		margin: 0;
	}

	.link {
		align-self: flex-start;
		min-height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent-text);
		font-weight: 600;
		cursor: pointer;
	}

	/* Desktop: the card across the top, the groups in two columns below. */
	@media (min-width: 64rem) {
		.page {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: start;
			gap: var(--space-5) var(--space-6);
		}

		.vehicle,
		.archived-note,
		.last {
			grid-column: 1 / -1;
		}

		.facts {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
	}
</style>
