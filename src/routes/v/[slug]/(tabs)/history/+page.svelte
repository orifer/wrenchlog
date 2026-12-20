<script lang="ts">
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

	<ol class="timeline">
		{#each entries as e, i (e.kind + e.id)}
			{#if i === 0 || year(entries[i - 1].date) !== year(e.date)}
				<li class="year"><h2>{year(e.date)}</h2></li>
			{/if}
			{#if e.kind === 'service'}
				{@const s = services.get(e.id)!}
				<li>
					<a
						class="entry service"
						href={resolve('/v/[slug]/log/[id]', { slug: data.slug, id: e.id })}
					>
						<span class="when num">
							{s.dateEstimated ? '≈ ' : ''}{formatDate(s.date)}
							{#if s.km !== undefined}<span class="km">
									{formatDistance(s.km, data.units.distance)}
								</span>{/if}
						</span>
						<span class="what">
							<span class="title">{serviceTitle(s, data.file.tasks)}</span>
							{#if details(s).length}
								<span class="muted small">{details(s).join(' · ')}</span>
							{/if}
						</span>
					</a>
				</li>
			{:else}
				<li class="entry reading">
					<span class="when num">
						{formatDate(e.date)}
						<span class="km">{formatDistance(e.km, data.units.distance)}</span>
					</span>
					<span class="what muted small">Odometer reading</span>
					<form
						method="POST"
						action="?/deleteReading"
						use:enhance={({ cancel }) => {
							if (!confirm('Delete this odometer reading?')) cancel();
						}}
					>
						<input type="hidden" name="id" value={e.id} />
						<button
							class="remove"
							type="submit"
							aria-label="Delete reading of {formatDistance(e.km, data.units.distance)}"
						>
							✕
						</button>
					</form>
				</li>
			{/if}
		{/each}
	</ol>
</main>

<style>
	.page {
		gap: var(--space-4);
	}

	.filters {
		display: flex;
		gap: var(--space-1);
		padding: var(--space-1);
		border-radius: 10px;
		background: var(--nav);
		border: 1px solid var(--line);
	}

	.filters a {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 36px;
		border-radius: 7px;
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--muted);
		text-decoration: none;
	}

	.filters a[aria-current='page'] {
		background: var(--line);
		color: var(--text);
	}

	.timeline {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.year {
		padding: var(--space-4) 0 var(--space-1);
	}

	.year h2 {
		font-size: var(--text-md);
		color: var(--muted);
		letter-spacing: 0.08em;
	}

	.entry {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 56px;
		padding: var(--space-2) 0;
		border-bottom: 1px solid var(--line);
		color: var(--text);
		text-decoration: none;
	}

	.when {
		flex: none;
		width: 7.5rem;
		font-size: var(--text-sm);
		color: var(--muted);
		line-height: 1.3;
	}

	.km {
		display: block;
		color: var(--text);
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

	.remove {
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
	}
</style>
