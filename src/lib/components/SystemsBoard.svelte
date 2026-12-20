<script lang="ts">
	import type { DistanceUnit } from '../units';
	import { resolve } from '$app/paths';
	import type { Overview } from '../domain/overview';
	import type { GroupSummary } from '../domain/schedule';
	import { daysBetween } from '../domain/dates';
	import { formatDays, formatKm } from '../format';
	import { statusLine } from '../status';

	/** One tile per task group, coloured by its worst task, under the next check. */
	let {
		slug,
		o,
		today,
		distance = 'km'
	}: { slug: string; o: Overview; today: string; distance?: DistanceUnit } = $props();

	function tileText(g: GroupSummary): string {
		const first = (status: string) => g.items.find((i) => i.schedule.status === status)!;
		if (g.counts.overdue)
			return g.counts.overdue === 1
				? `${first('overdue').task.name} overdue`
				: `${g.counts.overdue} overdue`;
		if (g.counts.soon) {
			const item = first('soon');
			return `${item.task.name} ${statusLine(item.schedule, today, distance).replace(/^Due /, '')}`;
		}
		const unplaced = g.counts.unknown ? `\u00a0· ${g.counts.unknown} not placed` : '';
		if (g.counts.ok)
			return `OK\u00a0· ${statusLine(first('ok').schedule, today, distance)}${unplaced}`;
		if (g.counts.unknown) return `${g.counts.unknown} not placed yet`;
		return g.items.length ? 'No intervals' : 'No tasks';
	}

	const tone = (g: GroupSummary) =>
		g.status === 'overdue' || g.status === 'soon' ? g.status : 'plain';

	const next = $derived(o.next);
	const nextDays = $derived(
		next?.schedule.predictedDate !== undefined && next.schedule.remainingKm !== undefined
			? formatDays(daysBetween(today, next.schedule.predictedDate))
			: undefined
	);
</script>

{#if next}
	<a class="next" href={resolve('/v/[slug]/tasks/[id]', { slug, id: next.task.id })}>
		<span>
			<span class="next-label">Next check</span>
			<span class="next-name">{next.task.name}</span>
		</span>
		<span class="next-figure num">
			{#if next.schedule.remainingKm !== undefined && next.schedule.comesFirst !== 'time'}
				{formatKm(next.schedule.remainingKm, distance)}
				{distance}
				{#if nextDays}<span class="next-sub">≈ {nextDays}</span>{/if}
			{:else}
				{statusLine(next.schedule, today, distance).replace(/^Due /, '')}
			{/if}
		</span>
	</a>
{/if}

<ul class="tiles">
	{#each o.groups as g (g.group?.id ?? 'none')}
		<li>
			<a
				class="tile {tone(g)}"
				href="{resolve('/v/[slug]/tasks', { slug })}#group-{g.group?.id ?? 'none'}"
			>
				<span class="tile-name">{g.group?.name ?? 'Other'}</span>
				<span class="tile-status">
					<span class="marker" aria-hidden="true"></span>{tileText(g)}
				</span>
			</a>
		</li>
	{/each}
</ul>

<style>
	.next {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		/* A card with an accent edge: it opens the task, but is not a button (U11). */
		background: var(--surface);
		border: 1.5px solid var(--accent);
		color: var(--text);
		text-decoration: none;
	}

	.next-label {
		display: block;
		color: var(--accent-text);
		font-size: var(--text-xs);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}

	.next-name {
		display: block;
		font-family: var(--font-head);
		font-weight: 700;
		font-size: var(--text-lg);
		line-height: 1.15;
		text-transform: uppercase;
	}

	.next-figure {
		flex: none;
		text-align: right;
		font-weight: 700;
		font-size: var(--text-lg);
		line-height: 1.1;
	}

	.next-sub {
		display: block;
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--muted);
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tile {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: var(--space-2);
		height: 100%;
		min-height: 80px;
		padding: var(--space-3);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
		color: var(--text);
		text-decoration: none;
	}

	.tile-name {
		font-family: var(--font-head);
		font-weight: 700;
		font-size: var(--text-md);
		text-transform: uppercase;
		letter-spacing: 0.03em;
		line-height: 1.1;
	}

	.tile-status {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--muted);
	}

	.marker {
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 2px;
		background: var(--line);
	}

	.overdue {
		background: var(--overdue-bg);
		border-color: var(--overdue-line);
	}

	.overdue .tile-status {
		color: var(--overdue-ink);
	}

	.overdue .marker {
		background: var(--overdue-marker);
	}

	.soon {
		background: var(--soon-bg);
		border-color: var(--soon-line);
	}

	.soon .tile-status {
		color: var(--soon-ink);
	}

	.soon .marker {
		background: var(--soon-marker);
	}
</style>
