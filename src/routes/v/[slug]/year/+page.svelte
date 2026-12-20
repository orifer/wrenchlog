<script lang="ts">
	import { resolve } from '$app/paths';
	import { MonthBars, PageHeader } from '#lib';
	import { formatDate, formatDistance, formatMoney, formatMonth } from '#lib/format.js';
	import { KM_PER_MILE } from '#lib/units.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const r = $derived(data.review);
	const c = $derived(r.costs);
	const u = $derived(data.units.distance);
	const money = (n: number) => formatMoney(n, data.currency);
	const perDistance = $derived(
		c.perKm === undefined ? undefined : u === 'mi' ? c.perKm * KM_PER_MILE : c.perKm
	);
	const index = $derived(r.years.indexOf(r.year));
	const previous = $derived(index > 0 ? r.years[index - 1] : undefined);
	const later = $derived(index < r.years.length - 1 ? r.years[index + 1] : undefined);
	const current = $derived(r.until < `${r.year}-12-31`);
	const yearUrl = (year: number) =>
		`${resolve('/v/[slug]/year', { slug: data.slug })}?year=${year}`;
	const costsUrl = $derived(`${resolve('/v/[slug]/costs', { slug: data.slug })}?year=${r.year}`);
	const top = $derived(c.byCategory[0]?.amount ?? 0);
	const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
</script>

<svelte:head>
	<title>{r.year} in review · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Year in review" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })} />

<main class="page">
	<nav class="years" aria-label="Year">
		{#if previous !== undefined}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- yearUrl resolves -->
			<a class="step" href={yearUrl(previous)} aria-label="{previous} in review">‹</a>
		{:else}
			<span class="step off" aria-hidden="true">‹</span>
		{/if}
		<h2 class="num">{r.year}</h2>
		{#if later !== undefined}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- yearUrl resolves -->
			<a class="step" href={yearUrl(later)} aria-label="{later} in review">›</a>
		{:else}
			<span class="step off" aria-hidden="true">›</span>
		{/if}
	</nav>
	{#if current}
		<p class="muted small so-far">So far, up to {formatDate(r.until)}.</p>
	{/if}

	<section class="tiles" aria-label="The year in numbers">
		<div class="tile">
			<p class="label">{u === 'mi' ? 'Miles' : 'Distance'}</p>
			<p class="big num">{c.km !== undefined ? formatDistance(c.km, u) : '–'}</p>
			{#if c.kmSince}<p class="muted small">since {formatDate(c.kmSince)}</p>{/if}
		</div>
		<div class="tile">
			<p class="label">Spent</p>
			<p class="big num">{money(c.spent)}</p>
			{#if perDistance !== undefined}
				<p class="muted small"><span class="num">{money(perDistance)}</span> per {u}</p>
			{/if}
		</div>
	</section>

	<section>
		<h2 class="label">By month</h2>
		<MonthBars
			months={r.months}
			unit={u}
			label="{u === 'mi' ? 'Miles' : 'Distance'} by month in {r.year}"
		/>
	</section>

	{#if c.byCategory.length}
		<section>
			<h2 class="label">Money by category</h2>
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
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- costsUrl resolves -->
			<a class="more small" href={costsUrl}>Every cost in {r.year}</a>
		</section>
	{/if}

	<section>
		<h2 class="label">
			Work done{#if r.services.length}{` · ${plural(r.services.length, 'service')}`}{/if}
		</h2>
		{#if r.work.length}
			<ul class="work">
				{#each r.work as w (w.id)}
					<li>
						<a href={resolve('/v/[slug]/tasks/[id]', { slug: data.slug, id: w.id })}>{w.name}</a>
						{#if w.times > 1}<span class="num muted">× {w.times}</span>{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if r.services.length}
			<ul class="lines">
				{#each r.services as s (s.id)}
					<li>
						<a href={resolve('/v/[slug]/log/[id]', { slug: data.slug, id: s.id })}>
							<span class="title">{s.title}</span>
							<span class="muted small num">
								{formatDate(s.date)}{#if s.km !== undefined}{` · ${formatDistance(s.km, u)}`}{/if}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted small">No service logged in {r.year}.</p>
		{/if}
	</section>

	{#if r.next}
		<section>
			<h2 class="label">Coming in {r.next.year}</h2>
			{#if r.next.thisYear}
				<p class="small">
					{plural(r.next.thisYear, 'task')} still due this year, the overdue ones included.
				</p>
			{/if}
			{#if r.next.tasks.length}
				<ul class="lines">
					{#each r.next.tasks as t (t.id)}
						<li>
							<a href={resolve('/v/[slug]/tasks/[id]', { slug: data.slug, id: t.id })}>
								<span class="title">{t.name}</span>
								<span class="muted small num">around {formatMonth(t.date)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted small">No task is expected to fall due in {r.next.year}.</p>
			{/if}
			{#if r.next.costs > 0}
				<p class="small">
					<span class="num">{money(r.next.costs)}</span> of costs already known for {r.next.year}.
				</p>
			{/if}
		</section>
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

	p {
		margin: 0;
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

	.so-far {
		margin-top: calc(-1 * var(--space-3));
		text-align: center;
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

	.tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-3);
	}

	.tile {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-4);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
		min-width: 0;
	}

	.big {
		font-size: var(--text-xl);
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.bars,
	.lines,
	.work {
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

	.more {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
	}

	.work {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.work li {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch);
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		font-size: var(--text-sm);
	}

	.work a {
		color: var(--text);
		text-decoration: none;
	}

	.lines li + li {
		border-top: 1px solid var(--line);
	}

	.lines a {
		display: flex;
		flex-direction: column;
		justify-content: center;
		min-height: 56px;
		padding: var(--space-2) 0;
		color: var(--text);
		text-decoration: none;
	}

	.title {
		font-weight: 600;
	}
</style>
