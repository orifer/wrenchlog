<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, PageHeader } from '#lib';
	import type { CostLine } from '#lib/domain/costs.js';
	import { formatDate, formatKm, formatMoney, formatMonth } from '#lib/format.js';
	import { KM_PER_MILE } from '#lib/units.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const c = $derived(data.costs);
	const money = (n: number) => formatMoney(n, data.currency);
	const u = $derived(data.units.distance);
	/** Cost per km, or per mile. */
	const perDistance = $derived(
		c.perKm === undefined ? undefined : u === 'mi' ? c.perKm * KM_PER_MILE : c.perKm
	);
	const index = $derived(data.years.indexOf(c.year));
	const previous = $derived(index > 0 ? data.years[index - 1] : undefined);
	const next = $derived(index < data.years.length - 1 ? data.years[index + 1] : undefined);
	const thisYear = $derived(Number(data.today.slice(0, 4)));
	const current = $derived(c.year === thisYear);
	const future = $derived(c.year > thisYear);
	const top = $derived(c.byCategory[0]?.amount ?? 0);
	const yearUrl = (year: number) =>
		`${resolve('/v/[slug]/costs', { slug: data.slug })}?year=${year}`;

	function line(l: CostLine): string {
		if (l.kind === 'service') return `${formatDate(l.date)} · ${l.category} · from the service log`;
		if (l.recurrence === 'once') return `${formatDate(l.date)} · ${l.category}`;
		const every = l.recurrence === 'monthly' ? 'Every month' : 'Every year';
		const times = l.times > 1 ? ` · ${l.times} × ${money(l.each)}` : '';
		const reminder = l.remindDays ? ' · with a reminder' : '';
		return `${every} since ${formatMonth(l.firstDate)}${times}${reminder}`;
	}

	/** A cost still to come: when it next counts, how often until the end of the year, a reminder. */
	function upcomingLine(l: CostLine): string {
		const reminder = l.remindDays ? ' · with a reminder' : '';
		if (l.recurrence === 'once') return `${formatDate(l.date)} · ${l.category}${reminder}`;
		const every = l.recurrence === 'monthly' ? 'Every month' : 'Every year';
		const times = l.times > 1 ? ` · ${l.times} × ${money(l.each)}` : '';
		return `${every}, next on ${formatDate(l.firstInPeriod)}${times}${reminder}`;
	}

	function href(l: CostLine): string {
		return l.kind === 'service'
			? resolve('/v/[slug]/log/[id]', { slug: data.slug, id: l.id })
			: resolve('/v/[slug]/costs/[id]', { slug: data.slug, id: l.id });
	}
</script>

<svelte:head>
	<title>Costs {c.year} · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Costs" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })}>
	{#snippet action()}
		<Button variant="primary" href={resolve('/v/[slug]/costs/new', { slug: data.slug })}>
			+ Add cost
		</Button>
	{/snippet}
</PageHeader>

<main class="page">
	<nav class="years" aria-label="Year">
		{#if previous !== undefined}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- yearUrl resolves -->
			<a class="step" href={yearUrl(previous)} aria-label="Costs in {previous}">‹</a>
		{:else}
			<span class="step off" aria-hidden="true">‹</span>
		{/if}
		<h2 class="num">{c.year}</h2>
		{#if next !== undefined}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- yearUrl resolves -->
			<a class="step" href={yearUrl(next)} aria-label="Costs in {next}">›</a>
		{:else}
			<span class="step off" aria-hidden="true">›</span>
		{/if}
	</nav>

	<section class="card total">
		<p class="label">{current ? 'Spent so far' : 'Spent'}</p>
		<p class="big num">{money(c.spent)}</p>
		<p class="facts muted small">
			{#if perDistance !== undefined}<span>
					<b class="num">{money(perDistance)}</b> per {u}
				</span>{/if}
			{#if c.km !== undefined}<span>
					<b class="num">{formatKm(c.km, u)}</b>
					{u} ridden{#if c.kmSince}
						since {formatDate(c.kmSince)}{/if}
				</span>{/if}
			{#if (current || future) && c.expected > c.spent}
				<span><b class="num">{money(c.expected)}</b> expected for the year</span>
			{/if}
		</p>
		{#if c.budget !== undefined}
			<p class="budget muted small">
				Maintenance <b class="num">{money(c.maintenance)}</b> of your
				<b class="num">{money(c.budget)}</b> budget ·
				{#if c.maintenance <= c.budget}
					<b class="num">{money(c.budget - c.maintenance)}</b> left
				{:else}
					<b class="num over">{money(c.maintenance - c.budget)}</b> over
				{/if}
			</p>
		{/if}
	</section>

	{#if c.upcoming.length}
		<section>
			<h2 class="label">Coming up in {c.year}</h2>
			<ul class="lines">
				{#each c.upcoming as l (l.kind + l.id)}
					<li>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href() resolves -->
						<a href={href(l)}>
							<span class="what">
								<span class="title">{l.title}</span>
								<span class="muted small">{upcomingLine(l)}</span>
							</span>
							<span class="num amount">{money(l.amount)}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if c.byCategory.length}
		<section>
			<h2 class="label">By category</h2>
			<ul class="bars">
				{#each c.byCategory as cat (cat.name)}
					<li>
						<span class="name">{cat.name}</span>
						<span class="track" aria-hidden="true">
							<span class="bar" style:width="{Math.max(2, (cat.amount / top) * 100)}%"></span>
						</span>
						<span class="num amount">{money(cat.amount)}</span>
					</li>
				{/each}
			</ul>
		</section>

		<section>
			<h2 class="label">In {c.year}</h2>
			<ul class="lines">
				{#each c.lines as l (l.kind + l.id)}
					<li>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href() resolves -->
						<a href={href(l)}>
							<span class="what">
								<span class="title">{l.title}</span>
								<span class="muted small">{line(l)}</span>
							</span>
							<span class="num amount">{money(l.amount)}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{:else if !c.upcoming.length}
		<p class="muted">
			Nothing in {c.year} yet. Add insurance, tax and other costs here; costs entered when you log a service
			count too.
		</p>
	{/if}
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

	.label {
		margin: 0;
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.years {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.years h2 {
		margin: 0;
		font-size: var(--text-lg);
	}

	.step {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-lg);
		text-decoration: none;
	}

	.step.off {
		background: transparent;
		color: var(--muted);
		opacity: 0.5;
	}

	.card {
		padding: var(--space-4);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
		gap: var(--space-1);
	}

	.card p {
		margin: 0;
	}

	.big {
		font-size: var(--text-2xl);
		font-weight: 700;
	}

	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
	}

	.facts b,
	.budget b {
		color: var(--text);
	}

	.budget {
		margin-top: var(--space-2) !important;
		padding-top: var(--space-3);
		border-top: 1px solid var(--line);
	}

	.budget b.over {
		color: var(--overdue-ink);
	}

	.bars,
	.lines {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.bars {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.bars li {
		display: grid;
		grid-template-columns: minmax(0, 7rem) 1fr auto;
		align-items: center;
		gap: var(--space-3);
		font-size: var(--text-sm);
	}

	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.track {
		display: block;
		height: 10px;
	}

	.bar {
		display: block;
		height: 10px;
		background: var(--accent);
		border-radius: 0 4px 4px 0;
	}

	.lines li + li {
		border-top: 1px solid var(--line);
	}

	.lines a {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 56px;
		padding: var(--space-2) 0;
		color: var(--text);
		text-decoration: none;
	}

	.what {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.title {
		font-weight: 500;
	}

	.amount {
		font-weight: 700;
	}
</style>
