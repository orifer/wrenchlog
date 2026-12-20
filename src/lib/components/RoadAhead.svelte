<script lang="ts">
	import type { DistanceUnit } from '../units';
	import { resolve } from '$app/paths';
	import type { Overview } from '../domain/overview';
	import type { ScheduledTask } from '../domain/schedule';
	import { formatDistance, formatKm, formatWhen } from '../format';
	import type { ShoppingList as List } from '../domain/parts';
	import { overdueBy, statusLine } from '../status';
	import ShoppingList from './ShoppingList.svelte';

	/** Overdue tasks behind you, then upcoming ones in the order you'll reach them. */
	let {
		slug,
		o,
		today,
		distance = 'km',
		shopping,
		currency = 'EUR'
	}: {
		slug: string;
		o: Overview;
		today: string;
		distance?: DistanceUnit;
		/** What a set of tasks needs to buy, for a stop's list. */
		shopping?: (taskIds: string[]) => List;
		currency?: string;
	} = $props();

	const toBuy = (items: ScheduledTask[]) => shopping?.(items.map((i) => i.task.id));
	const overdueList = $derived(toBuy(o.overdue));
	const bundleLists = $derived(o.bundles.map((b) => toBuy(b.items)));

	const SHOWN_OVERDUE = 3;
	/**
	 * Stops are spaced evenly; the longest empty stretch, from now or between two
	 * stops, is drawn dotted with its length written on it (U19, option A). Only
	 * when it stands out: at least half as long again as the next longest.
	 */
	const longest = $derived.by(() => {
		const gaps = o.bundles.map((b, i) =>
			Math.max(0, b.positionKm - (i === 0 ? 0 : o.bundles[i - 1].positionKm))
		);
		if (gaps.length < 2) return undefined;
		const sorted = [...gaps].sort((a, b) => b - a);
		if (sorted[0] <= 0 || sorted[0] < sorted[1] * 1.5) return undefined;
		const index = gaps.indexOf(sorted[0]);
		return { index, km: sorted[0] };
	});

	const taskHref = (item: ScheduledTask) =>
		resolve('/v/[slug]/tasks/[id]', { slug, id: item.task.id });

	/** The short figure on a row: km left, or the date when time comes first. */
	function figure(item: ScheduledTask): { text: string; time: boolean } {
		const s = item.schedule;
		if (s.remainingKm !== undefined && s.comesFirst !== 'time')
			return { text: formatDistance(s.remainingKm, distance), time: false };
		if (s.nextDate) return { text: formatWhen(s.nextDate, today), time: true };
		return { text: formatDistance(s.positionKm ?? 0, distance), time: false };
	}
</script>

<!-- When a task is due, written the same way alone or in a group: a distance in the
     number font, a date with a clock. -->
{#snippet due(item: ScheduledTask)}
	{@const f = figure(item)}
	<span class="figure" class:num={!f.time}>
		{#if f.time}
			<svg
				width="13"
				height="13"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				aria-label="by time"
			>
				<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
			</svg>
		{/if}
		{f.text}
	</span>
{/snippet}

{#if o.overdue.length}
	<section class="behind" aria-labelledby="behind-title">
		<h2 id="behind-title">Behind you&nbsp;· {o.overdue.length}</h2>
		<ul class="chips">
			{#each o.overdue.slice(0, SHOWN_OVERDUE) as item (item.task.id)}
				<li>
					<a class="chip" href={taskHref(item)}>
						{item.task.name} <b class="num">{overdueBy(item.schedule, distance)}</b>
					</a>
				</li>
			{/each}
		</ul>
		{#if o.overdue.length > SHOWN_OVERDUE}
			<details>
				<summary>+{o.overdue.length - SHOWN_OVERDUE} more</summary>
				<ul class="chips">
					{#each o.overdue.slice(SHOWN_OVERDUE) as item (item.task.id)}
						<li>
							<a class="chip" href={taskHref(item)}>
								{item.task.name} <b class="num">{overdueBy(item.schedule, distance)}</b>
							</a>
						</li>
					{/each}
				</ul>
			</details>
		{/if}
		{#if overdueList}<ShoppingList list={overdueList} {currency} />{/if}
	</section>
{/if}

{#if o.bundles.length}
	<section class="road" aria-labelledby="road-title">
		<h2 id="road-title">The road ahead</h2>
		<ol class="rail">
			<li class="now"><span class="num">Now</span></li>
			{#each o.bundles as bundle, i (bundle.items[0].task.id)}
				{#if longest?.index === i}
					<li class="gap">
						<span class="gap-text num">
							{formatDistance(Math.round(longest.km), distance)} with nothing due
						</span>
					</li>
				{/if}
				<li class="stop">
					<div class="where">
						<span class="num">+{formatKm(Math.max(0, bundle.positionKm), distance)}</span>
						{#if bundle.predictedDate}
							<span class="when">{formatWhen(bundle.predictedDate, today)}</span>
						{/if}
					</div>
					<span class="dot {bundle.status}" aria-hidden="true"></span>
					{#if bundle.items.length > 1 || bundle.status === 'soon'}
						<div class="card {bundle.status}">
							<p class="card-label">
								<span>
									{bundle.status === 'soon' ? 'Due soon' : 'Coming up'}{bundle.items.length > 1
										? '\u00a0· together'
										: ''}
								</span>
								{#if bundle.items.length > 1}<span class="num">{bundle.items.length}</span>{/if}
							</p>
							<ul>
								{#each bundle.items as item (item.task.id)}
									<li>
										<a href={taskHref(item)}>{item.task.name}</a>
										{@render due(item)}
									</li>
								{/each}
							</ul>
							{#if bundleLists[i]}<ShoppingList list={bundleLists[i]} {currency} />{/if}
						</div>
					{:else}
						{@const item = bundle.items[0]}
						<a class="card plain" href={taskHref(item)}>
							<span class="task-name">{item.task.name}</span>
							{@render due(item)}
						</a>
					{/if}
				</li>
			{/each}
		</ol>
	</section>
{/if}

{#if o.unplaced.length}
	<section class="list-section" aria-labelledby="dates-title">
		<h2 id="dates-title">By date</h2>
		<p class="muted small">
			Without an average distance per day these can't be placed on the road.
		</p>
		<ul class="rows">
			{#each o.unplaced as item (item.task.id)}
				<li>
					<a class="row" href={taskHref(item)}>
						<span>{item.task.name}</span>
						<span class="muted small">{statusLine(item.schedule, today, distance)}</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if o.unknown.length}
	<section class="list-section" aria-labelledby="unknown-title">
		<h2 id="unknown-title">Not placed yet&nbsp;· {o.unknown.length}</h2>
		<p class="muted small">
			Say when these were last done{o.currentKm === undefined ? ', and enter the odometer' : ''}, or
			log a service with them.
		</p>
		<ul class="rows">
			{#each o.unknown as item (item.task.id)}
				<li>
					<a class="row" href={resolve('/v/[slug]/tasks/[id]/edit', { slug, id: item.task.id })}>
						<span>{item.task.name}</span>
						<span class="muted small">Set last done ›</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	h2 {
		font-size: var(--text-lg);
		letter-spacing: 0.05em;
	}

	.behind {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--overdue-bg);
		border: 1px solid var(--overdue-line);
		color: var(--overdue-ink);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: 32px;
		padding: 4px 10px;
		border-radius: var(--radius-xs);
		background: var(--overdue-chip);
		color: var(--overdue-ink);
		font-size: var(--text-sm);
		text-decoration: none;
	}

	details summary {
		min-height: 32px;
		display: flex;
		align-items: center;
		font-size: var(--text-sm);
		font-weight: 600;
		cursor: pointer;
	}

	details[open] summary {
		margin-bottom: 6px;
	}

	.rail {
		/* The labels left of the road, wide enough for "Sept 2027", "+123,456" or "in 31 days" on one line. */
		--rail-label: 60px;
		position: relative;
		margin: var(--space-2) 0 0;
		padding: 0;
		list-style: none;
	}

	/* the road itself */
	.rail::before {
		content: '';
		position: absolute;
		left: calc(var(--rail-label) + 7px);
		top: 6px;
		bottom: 12px;
		width: 2px;
		background: var(--line);
	}

	.now {
		position: relative;
		height: 14px;
		color: var(--accent-text);
		font-size: var(--text-xs);
		font-weight: 700;
		text-transform: uppercase;
	}

	.now::after {
		content: '';
		position: absolute;
		left: calc(var(--rail-label) + 1px);
		top: 0;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--accent);
	}

	.rail {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	/* The longest empty stretch: the road dotted, with its length on it. */
	.gap {
		position: relative;
		display: grid;
		grid-template-columns: var(--rail-label) 1fr;
		column-gap: 30px;
		align-items: center;
		min-height: 56px;
	}

	.gap::before {
		content: '';
		position: absolute;
		left: calc(var(--rail-label) + 7px);
		top: calc(-1 * var(--space-3));
		bottom: calc(-1 * var(--space-3));
		width: 2px;
		background: repeating-linear-gradient(to bottom, var(--muted) 0 3px, var(--bg) 3px 8px);
	}

	.gap-text {
		grid-column: 2;
		font-size: var(--text-xs);
		color: var(--muted);
	}

	.stop {
		position: relative;
		display: grid;
		grid-template-columns: var(--rail-label) 1fr;
		column-gap: 30px;
		align-items: start;
	}

	.where {
		display: flex;
		flex-direction: column;
		padding-top: 8px;
		font-size: var(--text-xs);
		line-height: 1.2;
		color: var(--muted);
		overflow-wrap: anywhere;
	}

	.dot {
		position: absolute;
		left: calc(var(--rail-label) + 3px);
		top: 12px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--bg);
		border: 2px solid var(--muted);
	}

	.dot.soon {
		border-color: var(--soon-marker);
	}

	.card {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
		margin-bottom: var(--space-2);
	}

	.card.soon {
		background: var(--soon-bg);
		border-color: var(--soon-line);
	}

	.card-label {
		display: flex;
		justify-content: space-between;
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.card.soon .card-label,
	.card.soon .figure {
		color: var(--soon-ink);
	}

	.card ul {
		margin: var(--space-1) 0 0;
		padding: 0;
		list-style: none;
	}

	.card li {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		min-height: 32px;
		align-items: center;
	}

	.card li a {
		flex: 1;
		display: flex;
		align-items: center;
		align-self: stretch;
		min-height: 40px;
		color: var(--text);
		font-weight: 500;
		text-decoration: none;
	}

	.plain {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch);
		color: var(--text);
		text-decoration: none;
	}

	.task-name {
		font-weight: 500;
	}

	.figure {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		flex: none;
		font-size: var(--text-sm);
		color: var(--muted);
	}

	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch);
		padding: var(--space-2) var(--space-4);
		color: var(--text);
		text-decoration: none;
	}
</style>
