<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, NotebookBlock, PageHeader } from '#lib';
	import { sortBlocks } from '#lib/domain/notebook.js';
	import { taskParts } from '#lib/domain/parts.js';
	import { taskTools } from '#lib/domain/tools.js';
	import { daysBetween } from '#lib/domain/dates.js';
	import {
		formatDate,
		formatDays,
		formatDistance,
		formatKm,
		formatMoney,
		formatEveryMonths
	} from '#lib/format.js';
	import { statusLine } from '#lib/status.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const task = $derived(data.item.task);
	const s = $derived(data.item.schedule);
	const u = $derived(data.units.distance);
	const group = $derived(data.file.groups.find((g) => g.id === task.groupId));

	/** Times it was done, newest first: logged services plus the starting point. */
	const done = $derived.by(() => {
		const rows: { id?: string; date?: string; km?: number; note: string }[] = data.file.services
			.filter((r) => r.taskIds.includes(task.id))
			.map((r) => ({
				id: r.id,
				date: r.date,
				km: r.km,
				note: r.title || (r.taskIds.length > 1 ? `With ${r.taskIds.length - 1} more` : '')
			}));
		if (task.baseline.date || task.baseline.km !== undefined)
			rows.push({ date: task.baseline.date, km: task.baseline.km, note: 'Before the log' });
		return rows.sort(
			(a, b) => (b.date ?? '').localeCompare(a.date ?? '') || (b.km ?? 0) - (a.km ?? 0)
		);
	});

	/** Average distance and time between consecutive times it was done. */
	const gap = $derived.by(() => {
		const kms = done
			.map((d) => d.km)
			.filter((k): k is number => k !== undefined)
			.sort((a, b) => a - b);
		const dates = done
			.map((d) => d.date)
			.filter((d): d is string => !!d)
			.sort();
		const km = kms.length > 1 ? (kms[kms.length - 1] - kms[0]) / (kms.length - 1) : undefined;
		const days =
			dates.length > 1
				? daysBetween(dates[0], dates[dates.length - 1]) / (dates.length - 1)
				: undefined;
		return { km, days };
	});

	/** Notebook blocks linked to this task: values and how-to, right here. */
	const blocks = $derived(
		sortBlocks(
			data.file.blocks.filter((b) => b.taskIds.includes(task.id)),
			data.file.sections
		)
	);

	/** Parts linked to this task, with their estimated total. */
	const needs = $derived(taskParts(data.file, task.id));
	/** Tools linked to this task: the ones still to buy first. */
	const tools = $derived(taskTools(data.file, task.id));

	const overdueKm = $derived(s.remainingKm !== undefined && s.remainingKm < 0);
	const overdueTime = $derived(s.remainingDays !== undefined && s.remainingDays < 0);
	const imageHref = (id: string) => resolve('/v/[slug]/images/[id]', { slug: data.slug, id });
	const documentHref = (id: string, page: number, block?: string) =>
		`${resolve('/v/[slug]/documents/[id]', { slug: data.slug, id })}?page=${page}${block ? `&block=${block}` : ''}`;
</script>

<svelte:head>
	<title>{task.name} · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader back={resolve('/v/[slug]/(tabs)', { slug: data.slug })}>
	{#snippet action()}
		<Button
			variant="quiet"
			href={resolve('/v/[slug]/tasks/[id]/edit', { slug: data.slug, id: task.id })}
		>
			Edit
		</Button>
	{/snippet}
</PageHeader>

<main class="page">
	<div>
		<p class="group muted small">{group?.name ?? 'No group'}</p>
		<h1 class="task-title">{task.name}</h1>
		<p class="status-line {s.status}">{statusLine(s, data.today, data.units.distance)}</p>
	</div>

	<section class="limits" aria-label="Limits">
		<div class="limit" class:first={s.comesFirst === 'km'} class:over={overdueKm}>
			<p class="limit-label">
				<span>By {data.units.distance}</span>{#if s.comesFirst === 'km'}<span>
						Comes first
					</span>{/if}
			</p>
			{#if task.intervalKm}
				{#if s.remainingKm !== undefined}
					<p class="big num">{formatKm(Math.abs(s.remainingKm), u)}</p>
					<p class="small">
						{u}
						{overdueKm ? 'over' : 'left'} · due at <span class="num">{formatKm(s.nextKm!, u)}</span>
					</p>
				{:else if s.nextKm !== undefined}
					<p class="big num">—</p>
					<p class="small">due at <span class="num">{formatDistance(s.nextKm, u)}</span></p>
				{:else}
					<p class="big num">—</p>
					<p class="small">last km not known</p>
				{/if}
				<p class="muted small every">Every {formatDistance(task.intervalKm, u)}</p>
			{:else}
				<p class="muted small every">No distance limit</p>
			{/if}
		</div>
		<div class="limit" class:first={s.comesFirst === 'time'} class:over={overdueTime}>
			<p class="limit-label">
				<span>By time</span>{#if s.comesFirst === 'time'}<span>Comes first</span>{/if}
			</p>
			{#if task.intervalMonths}
				{#if s.remainingDays !== undefined && s.nextDate}
					<p class="big num">{formatDays(s.remainingDays)}</p>
					<p class="small">
						{overdueTime ? 'over' : 'left'} · due {formatDate(s.nextDate)}
					</p>
				{:else}
					<p class="big num">—</p>
					<p class="small">last date not known</p>
				{/if}
				<p class="muted small every">Every {formatEveryMonths(task.intervalMonths)}</p>
			{:else}
				<p class="muted small every">No time limit</p>
			{/if}
		</div>
	</section>

	{#if task.notes}
		<section class="card">
			<h2 class="label">Notes</h2>
			<p class="notes">{task.notes}</p>
		</section>
	{/if}

	<section
		class="needs"
		class:card={needs.parts.length + tools.length > 0}
		aria-label="What you need"
	>
		<h2 class="label">
			<span>What you need</span>
			{#if needs.total > 0}
				<span class="num total">
					≈ {formatMoney(needs.total, data.currency)}{#if needs.unpriced}
						+ {needs.unpriced} unpriced{/if}
				</span>
			{/if}
		</h2>
		{#if needs.parts.length}
			<ul class="parts">
				{#each needs.parts as p (p.id)}
					<li>
						<a href={resolve('/v/[slug]/parts/[id]', { slug: data.slug, id: p.id })}>
							<span class="what">
								<span>
									{p.name}{#if p.quantity}<span class="muted">{` · ${p.quantity}`}</span>{/if}
								</span>
								{#if p.partNumbers.length}
									<span class="numbers num">{p.partNumbers.join(' or ')}</span>
								{/if}
							</span>
							{#if p.price !== undefined}
								<span class="num price">{formatMoney(p.price, data.currency)}</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		{/if}
		{#if tools.length}
			<h3 class="sub">Tools</h3>
			<ul class="tools">
				{#each tools as t (t.id)}
					<li>
						<a href={resolve('/v/[slug]/tools/[id]', { slug: data.slug, id: t.id })}>
							<span>{t.name}</span>
							{#if t.owned}
								<span class="muted small">In the garage</span>
							{:else}
								<span class="small buy">
									To buy{#if t.price !== undefined}{` · ${formatMoney(t.price, data.currency)}`}{/if}
								</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		{/if}
		<p class="small adds">
			<a href="{resolve('/v/[slug]/parts/new', { slug: data.slug })}?task={task.id}">
				+ Add a part
			</a>
			<a href="{resolve('/v/[slug]/tools/new', { slug: data.slug })}?task={task.id}">
				+ Add a tool
			</a>
			{#if !needs.parts.length && !tools.length}<span class="muted">for this task</span>{/if}
		</p>
	</section>

	<section class="notebook" aria-label="From the notebook">
		<h2 class="label">From the notebook</h2>
		{#if blocks.length}
			<ul class="blocks">
				{#each blocks as b (b.id)}
					<li>
						<NotebookBlock
							units={data.units}
							{imageHref}
							{documentHref}
							documents={data.file.documents}
							block={b}
							blocks={data.file.blocks}
							href={resolve('/v/[slug]/notebook/[id]', { slug: data.slug, id: b.id })}
						/>
					</li>
				{/each}
			</ul>
		{/if}
		<p class="small adds">
			<a href="{resolve('/v/[slug]/notebook/new', { slug: data.slug })}?task={task.id}">
				+ Add a block for this task
			</a>
			{#if !blocks.length}<span class="muted">· values, steps or notes you need for it</span>{/if}
		</p>
	</section>

	<section>
		<h2 class="label">Done before</h2>
		{#if done.length === 0}
			<p class="muted small">
				Not yet. Log a service with this task, or set when it was last done.
			</p>
		{:else}
			<ul class="done">
				{#each done as d, i (d.id ?? `base-${i}`)}
					<li>
						{#if d.id}
							<a href={resolve('/v/[slug]/log/[id]', { slug: data.slug, id: d.id })}>
								<span class="num muted">{d.date ? formatDate(d.date) : '—'}</span>
								<span class="num">{d.km !== undefined ? formatKm(d.km, u) : '—'}</span>
								<span class="muted note">{d.note}</span>
							</a>
						{:else}
							<span class="num muted">{d.date ? formatDate(d.date) : '—'}</span>
							<span class="num">{d.km !== undefined ? formatKm(d.km, u) : '—'}</span>
							<span class="muted note">{d.note}</span>
						{/if}
					</li>
				{/each}
			</ul>
			{#if gap.km !== undefined || gap.days !== undefined}
				<p class="muted small">
					Average gap:
					{#if gap.km !== undefined}<span class="num">{formatDistance(gap.km, u)}</span>{/if}
					{#if gap.km !== undefined && gap.days !== undefined}·{/if}
					{#if gap.days !== undefined}{formatDays(gap.days)}{/if}
				</p>
			{/if}
		{/if}
	</section>

	<Button
		variant="primary"
		block
		href="{resolve('/v/[slug]/log', { slug: data.slug })}?task={task.id}"
	>
		Mark as done
	</Button>
</main>

<style>
	.page {
		gap: var(--space-5);
	}

	.notebook {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.needs {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.needs.card {
		border: 2px solid var(--accent);
	}

	.needs .label {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: 0;
	}

	.needs.card .label {
		color: var(--accent-text);
	}

	.total {
		color: var(--muted);
		letter-spacing: 0;
	}

	.parts {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.parts li {
		border-top: 1px solid var(--line);
	}

	.parts a {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-2) 0;
		min-height: 44px;
		color: var(--text);
		text-decoration: none;
	}

	.what {
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.sub {
		margin: var(--space-2) 0 0;
		padding-top: var(--space-2);
		border-top: 1px solid var(--line);
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.tools {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tools a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: 44px;
		color: var(--text);
		text-decoration: none;
	}

	.buy {
		flex: none;
		font-weight: 600;
		color: var(--accent-text);
	}

	.adds {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 var(--space-4);
	}

	.adds a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
	}

	.numbers {
		font-size: var(--text-sm);
		color: var(--accent-text);
	}

	.price {
		flex: none;
		font-weight: 600;
	}

	.blocks {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.group {
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}

	.task-title {
		font-size: 1.875rem;
		line-height: 1.05;
		overflow-wrap: anywhere;
	}

	.status-line {
		margin-top: var(--space-1);
		font-weight: 600;
		color: var(--muted);
	}

	.status-line.overdue {
		color: var(--overdue-ink);
	}

	.status-line.soon {
		color: var(--soon-ink);
	}

	.limits {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.limit {
		display: flex;
		flex-direction: column;
		padding: var(--space-3);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.limit.first {
		border: 2px solid var(--accent);
	}

	.limit.over {
		background: var(--overdue-bg);
	}

	.limit-label {
		display: flex;
		justify-content: space-between;
		gap: var(--space-1);
		font-size: var(--text-xs);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.limit.first .limit-label span:last-child {
		color: var(--accent-text);
	}

	.big {
		margin-top: var(--space-2);
		font-size: 1.75rem;
		font-weight: 700;
		line-height: 1.1;
	}

	.over .big,
	.over .small:not(.every) {
		color: var(--overdue-ink);
	}

	.every {
		margin-top: var(--space-2);
	}

	.card {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.label {
		margin-bottom: var(--space-2);
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.notes {
		white-space: pre-wrap;
	}

	.done {
		margin: 0 0 var(--space-2);
		padding: 0;
		list-style: none;
	}

	.done li > a,
	.done li {
		display: flex;
		gap: var(--space-3);
		align-items: center;
		min-height: 44px;
		font-size: var(--text-sm);
		color: var(--text);
		text-decoration: none;
	}

	.done li {
		border-bottom: 1px solid var(--line);
	}

	.done li > a {
		flex: 1;
		min-width: 0;
	}

	.done .num:first-child {
		flex: none;
		width: 6.5rem;
	}

	.done .num:nth-child(2) {
		flex: none;
		width: 4.5rem;
	}

	.note {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
