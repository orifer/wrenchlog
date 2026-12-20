<script lang="ts">
	import { Button } from '#lib';
	import { enhance } from '#lib/enhance.js';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { serviceTitle } from '#lib/domain/overview.js';
	import { formatDate, formatDistance, formatMoney } from '#lib/format.js';
	import type { ServiceRecord } from '#lib/schemas/vehicle.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type Show = 'all' | 'services' | 'odometer';
	const show: Show = $derived.by(() => {
		const v = page.url.searchParams.get('show');
		return v === 'services' || v === 'odometer' ? v : 'all';
	});

	type Entry =
		| { kind: 'service'; id: string; date: string; km?: number; sort: number }
		| { kind: 'reading'; id: string; date: string; km: number; sort: number };

	const entries = $derived.by(() => {
		const list: Entry[] = [];
		if (show !== 'odometer')
			for (const s of data.file.services)
				list.push({ kind: 'service', id: s.id, date: s.date, km: s.km, sort: s.km ?? -1 });
		if (show !== 'services')
			for (const r of data.file.odometer)
				list.push({ kind: 'reading', id: r.id, date: r.date, km: r.km, sort: r.km });
		return list.sort((a, b) => b.date.localeCompare(a.date) || b.sort - a.sort);
	});

	const services = $derived(new Map(data.file.services.map((s) => [s.id, s])));
	const here = $derived(resolve('/v/[slug]/(tabs)/history', { slug: data.slug }));
	const filters: { value: Show; label: string }[] = [
		{ value: 'all', label: 'All' },
		{ value: 'services', label: 'Services' },
		{ value: 'odometer', label: 'Odometer' }
	];
	const year = (date: string) => date.slice(0, 4);

	/** A year's line on the rail: how many services, and what they cost. */
	function yearSummary(y: string): string {
		const done = data.file.services.filter((s) => year(s.date) === y);
		if (!done.length) return '';
		const parts = [`${done.length} service${done.length === 1 ? '' : 's'}`];
		const cost = done.reduce((sum, s) => sum + (s.cost ?? 0), 0);
		if (cost) parts.push(formatMoney(cost, data.currency));
		return parts.join('\u00a0· ');
	}

	const currentKm = $derived(data.overview.currentKm);

	/** The small print under a service: tasks, who, cost, receipts and photos. */
	function details(s: ServiceRecord): string[] {
		const parts: string[] = [];
		if (s.title && s.taskIds.length)
			parts.push(`${s.taskIds.length} task${s.taskIds.length === 1 ? '' : 's'}`);
		if (s.diy === true) parts.push('DIY');
		else if (s.diy === false) parts.push(s.vendor || 'Workshop');
		if (s.cost !== undefined) parts.push(formatMoney(s.cost, data.currency));
		const n = s.attachments.length;
		if (n) parts.push(`${n} file${n === 1 ? '' : 's'}`);
		return parts;
	}
</script>

<svelte:head>
	<title>History · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<main class="page">
	<nav class="filters" aria-label="Show">
		{#each filters as f (f.value)}
			<a
				href="{here}{f.value === 'all' ? '' : `?show=${f.value}`}"
				aria-current={show === f.value ? 'page' : undefined}
			>
				{f.label}
			</a>
		{/each}
	</nav>

	{#if entries.length === 0}
		<p class="muted">
			Nothing here yet. Services you log and odometer readings you enter show up here, newest first.
		</p>
	{/if}

	<!-- The road behind (U15): today at the top, then services as cards and readings as
	     small marks on one rail, newest first. -->
	{#if entries.length}
		<ol class="rail">
			<li class="today">
				<span class="dot" aria-hidden="true"></span>
				<span class="today-label">Today</span>
				{#if currentKm !== undefined}<span class="num muted small">
						{formatDistance(currentKm, data.units.distance)}
					</span>{/if}
			</li>
			{#each entries as e, i (e.kind + e.id)}
				{#if i === 0 || year(entries[i - 1].date) !== year(e.date)}
					<li class="year">
						<h2 class="label">{year(e.date)}</h2>
						{#if yearSummary(year(e.date))}<span class="num muted small">
								{yearSummary(year(e.date))}
							</span>{/if}
					</li>
				{/if}
				{#if e.kind === 'service'}
					{@const s = services.get(e.id)!}
					<li class="service">
						<span class="dot" aria-hidden="true"></span>
						<a class="card" href={resolve('/v/[slug]/log/[id]', { slug: data.slug, id: e.id })}>
							<span class="when num muted small">
								{s.dateEstimated ? '≈ ' : ''}{formatDate(
									s.date
								)}{#if s.km !== undefined}{`\u00a0· ${formatDistance(s.km, data.units.distance)}`}{/if}
							</span>
							<span class="title">{serviceTitle(s, data.file.tasks)}</span>
							{#if details(s).length}
								<span class="muted small">{details(s).join('\u00a0· ')}</span>
							{/if}
						</a>
					</li>
				{:else}
					<li class="reading">
						<span class="tick" aria-hidden="true"></span>
						<!-- Deleting a reading is inside it, out of the way of the list. -->
						<details>
							<summary>
								<span class="num">{formatDate(e.date)}</span>
								<span class="what">Odometer reading</span>
								<span class="num">{formatDistance(e.km, data.units.distance)}</span>
							</summary>
							<form
								method="POST"
								action="?/deleteReading"
								data-saved="Deleted"
								use:enhance={({ cancel }) => {
									if (!confirm('Delete this odometer reading?')) cancel();
								}}
							>
								<input type="hidden" name="id" value={e.id} />
								<Button type="submit" variant="danger" small>
									Delete reading of {formatDistance(e.km, data.units.distance)}
								</Button>
							</form>
						</details>
					</li>
				{/if}
			{/each}
		</ol>
	{/if}
</main>

<style>
	.page {
		gap: var(--space-4);
	}

	.filters {
		display: flex;
		gap: var(--space-1);
		padding: var(--space-1);
		border-radius: var(--radius-sm);
		background: var(--nav);
		border: 1px solid var(--line);
	}

	.filters a {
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

	.filters a[aria-current='page'] {
		background: var(--line);
		color: var(--text);
	}

	/* One rail down the left; every entry hangs a mark on it. */
	.rail {
		--rail-x: 9px;
		position: relative;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: 0;
		padding: 0 0 0 28px;
		list-style: none;
	}

	.rail::before {
		content: '';
		position: absolute;
		top: 10px;
		bottom: 0;
		left: var(--rail-x);
		width: 2px;
		margin-left: -1px;
		background: var(--line);
	}

	.rail > li {
		position: relative;
	}

	.dot,
	.tick {
		position: absolute;
		left: calc(var(--rail-x) - 28px);
		transform: translateX(-50%);
	}

	.today {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
	}

	.today .dot {
		top: 3px;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 3px var(--bg);
	}

	.today-label {
		font-size: var(--text-xs);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--accent-text);
	}

	.year {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-3);
		padding-top: var(--space-4);
	}

	.year h2 {
		margin: 0;
	}

	.service .dot {
		top: 16px;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		border: 2px solid var(--text);
		background: var(--bg);
		box-sizing: border-box;
	}

	.service .card {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--text);
		text-decoration: none;
	}

	.title {
		font-weight: 600;
	}

	.reading .tick {
		top: 21px;
		width: 10px;
		height: 2px;
		background: var(--muted);
	}

	.reading summary {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--touch);
		padding: 0 var(--space-1);
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
		color: var(--muted);
		cursor: pointer;
		list-style: none;
	}

	.reading summary::-webkit-details-marker {
		display: none;
	}

	.reading summary:active {
		background: var(--press);
	}

	.reading .what {
		flex: 1;
	}

	.reading form {
		padding: var(--space-1) var(--space-1) var(--space-2);
	}
</style>
