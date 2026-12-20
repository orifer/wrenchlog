<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TextField } from '#lib';
	import {
		batteryLists,
		BATTERY_LIMITS,
		charge,
		chargeAdvice,
		sortedReadings,
		tyreAge,
		tyreKm,
		tyreLists,
		TYRE_AGE_WARN_YEARS
	} from '#lib/domain/components.js';
	import { BATTERY_KIND_LABELS, type BatteryKind, type Tyre } from '#lib/schemas/vehicle.js';
	import { formatDate, formatDistance } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const u = $derived(data.units.distance);
	const tyres = $derived(tyreLists(data.file));
	const batteries = $derived(batteryLists(data.file));
	const tyreHref = (id: string) => resolve('/v/[slug]/tyres/[id]', { slug: data.slug, id });
	const batteryHref = (id: string) => resolve('/v/[slug]/batteries/[id]', { slug: data.slug, id });

	const name = (t: Tyre) => [t.brand, t.model].filter(Boolean).join(' ') || 'Tyre';

	/** "Fitted 12 Mar 2026 · 3,500 km on it" */
	function fitted(t: Tyre): string {
		const km = tyreKm(t, data.overview.currentKm);
		return [
			t.fittedDate && `Fitted ${formatDate(t.fittedDate)}`,
			km !== undefined && `${formatDistance(km, u)} on it`
		]
			.filter(Boolean)
			.join(' · ');
	}

	/** Bar heights for the last readings: a 12 V lead-acid one from 11.5 V (empty) to 13 V (full). */
	function barHeight(volts: number, kind: BatteryKind): number {
		const { low, flat } = BATTERY_LIMITS[kind];
		const step = low - flat;
		const bottom = flat - step * 1.25;
		const share = Math.min(1, Math.max(0, (volts - bottom) / (step * 3.75)));
		return Math.round(8 + share * 40);
	}

	const readingFor = (id: string) =>
		form && 'battery' in form && form.battery === id ? form : undefined;
</script>

<svelte:head>
	<title>Tyres & battery · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Tyres & battery" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })}>
	{#snippet action()}
		<Button variant="primary" href={resolve('/v/[slug]/tyres/new', { slug: data.slug })}>
			+ Fit a tyre
		</Button>
	{/snippet}
</PageHeader>

<main class="page">
	<section aria-label="Tyres" class="stack">
		<h2 class="label">
			<span>Tyres</span>
			<a href={resolve('/v/[slug]/tyres/set', { slug: data.slug })}>Fit a set</a>
		</h2>
		{#each tyres.fitted as t (t.id)}
			{@const age = tyreAge(t, data.today)}
			<a class="card" href={tyreHref(t.id)}>
				<span class="top">
					<span class="position">{t.position}</span>
					{#if age}
						<span class="num age {age.level}">
							{age.years}
							{age.years === 1 ? 'year' : 'years'} old
						</span>
					{/if}
				</span>
				<span class="name">{name(t)}{t.size ? ` · ${t.size}` : ''}</span>
				{#if fitted(t)}<span class="muted small">{fitted(t)}</span>{/if}
				{#if t.dot}<span class="muted small">DOT {t.dot}</span>{/if}
				{#if t.notes}<span class="small note">{t.notes.split('\n')[0]}</span>{/if}
				{#if age && age.level !== 'ok'}
					<span class="warning small {age.level}" role="note">
						{age.level === 'replace'
							? 'Ten years or more: replace it, whatever the tread.'
							: `Over ${TYRE_AGE_WARN_YEARS} years: check the sidewalls and tread for cracks.`}
					</span>
				{/if}
			</a>
		{:else}
			<p class="muted small">
				No tyres yet. Add the ones on the vehicle to see their age and how far they've gone.
			</p>
		{/each}
	</section>

	<section aria-label="Battery" class="stack">
		<h2 class="label">
			<span>Battery</span>
			<a href={resolve('/v/[slug]/batteries/new', { slug: data.slug })}>+ Fit a battery</a>
		</h2>
		{#each batteries.fitted as b (b.id)}
			{@const readings = sortedReadings(b)}
			{@const last = readings.at(-1)}
			{@const sent = readingFor(b.id)}
			{@const state = last && charge(last.volts, b.kind)}
			<div class="card">
				<a class="top" href={batteryHref(b.id)}>
					<span class="name">{b.model || 'Battery'}</span>
					{#if last}
						<span class="num volts {charge(last.volts, b.kind)}">{last.volts.toFixed(2)} V</span>
					{/if}
				</a>
				<span class="muted small">
					{[BATTERY_KIND_LABELS[b.kind], b.fittedDate && `Fitted ${formatDate(b.fittedDate)}`]
						.filter(Boolean)
						.join(' · ')}
				</span>
				{#if readings.length > 1}
					<div class="bars" aria-hidden="true">
						{#each readings.slice(-12) as r (r.id)}
							<span
								class="bar {charge(r.volts, b.kind)}"
								style:height="{barHeight(r.volts, b.kind)}px"
								title="{r.volts.toFixed(2)} V · {formatDate(r.date)}"
							></span>
						{/each}
					</div>
				{/if}
				{#if state && state !== 'good'}
					<span class="warning small {state}" role="note">{chargeAdvice(state, b.kind)}</span>
				{/if}
				{#if last}
					<span class="muted small">Last measured {formatDate(last.date)}</span>
				{/if}
				<form
					method="POST"
					action="?/reading"
					class="reading"
					use:enhance={() =>
						async ({ update, result, formElement }) => {
							await update({ reset: false });
							// Keep the date for the next reading; clear the voltage.
							const volts = formElement.elements.namedItem('volts');
							if (result.type === 'success' && volts instanceof HTMLInputElement) volts.value = '';
						}}
				>
					<input type="hidden" name="battery" value={b.id} />
					<TextField
						label="Voltage"
						name="volts"
						inputmode="decimal"
						unit="V"
						autocomplete="off"
						value={sent?.values?.volts ?? ''}
						error={sent?.errors?.volts}
					/>
					<TextField
						label="Date"
						name="date"
						type="date"
						max={data.today}
						value={sent?.values?.date ?? data.today}
						error={sent?.errors?.date}
					/>
					<Button type="submit">+ Add a reading</Button>
				</form>
				<p class="muted small">Measure resting, a few hours after riding or charging.</p>
			</div>
		{:else}
			<p class="muted small">No battery yet. Add it to keep its voltage readings over time.</p>
		{/each}
	</section>

	{#if tyres.removed.length || batteries.removed.length}
		<section aria-label="Earlier" class="stack">
			<h2 class="label">Earlier</h2>
			<ul class="rows">
				{#each tyres.removed as t (t.id)}
					{@const km = tyreKm(t, data.overview.currentKm)}
					<li>
						<a href={tyreHref(t.id)}>
							<span>{t.position} · {name(t)}</span>
							<span class="muted small">
								Off {formatDate(t.removedDate!)}{km !== undefined
									? ` · ${formatDistance(km, u)} on it`
									: ''}
							</span>
						</a>
					</li>
				{/each}
				{#each batteries.removed as b (b.id)}
					<li>
						<a href={batteryHref(b.id)}>
							<span>Battery · {b.model || 'no model'}</span>
							<span class="muted small">Out {formatDate(b.removedDate!)}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

<style>
	.page {
		gap: var(--space-5);
	}

	.label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		margin: 0;
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.label a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		margin: calc((var(--touch) - 1.4em) / -2) 0;
		padding: 0 var(--space-2);
		margin-right: calc(var(--space-2) * -1);
		font-family: var(--font-body);
		letter-spacing: 0;
		text-transform: none;
		font-size: var(--text-sm);
		color: var(--accent-text);
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: var(--surface);
		color: var(--text);
		text-decoration: none;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--space-2);
		color: var(--text);
		text-decoration: none;
	}

	/* The battery's name opens it: as tall as a button. */
	a.top {
		align-items: center;
		min-height: var(--touch);
		margin-block: calc(var(--space-2) * -1);
	}

	.position {
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.name {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.note {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.age,
	.volts {
		font-weight: 600;
		white-space: nowrap;
	}

	/* As tasks: the due-soon colour to check, red to act now. */
	.age.old,
	.volts.low {
		color: var(--soon-ink);
	}

	.age.replace,
	.volts.flat {
		color: var(--overdue-ink);
	}

	.warning {
		margin-top: var(--space-1);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-sm);
	}

	.warning.old,
	.warning.low {
		background: var(--soon-bg);
		color: var(--soon-ink);
	}

	.warning.replace,
	.warning.flat {
		background: var(--overdue-bg);
		color: var(--overdue-ink);
	}

	.bars {
		display: flex;
		align-items: flex-end;
		gap: 4px;
		height: 48px;
		margin: var(--space-2) 0 var(--space-1);
	}

	.bar {
		flex: 1;
		max-width: 18px;
		border-radius: 3px 3px 0 0;
		background: var(--accent);
		opacity: 0.75;
	}

	.bar.low {
		background: var(--soon-marker);
	}

	.bar.flat {
		background: var(--overdue-marker);
	}

	.reading {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: end;
		gap: var(--space-2) var(--space-3);
		margin-top: var(--space-2);
	}

	.reading :global(.button) {
		grid-column: 1 / -1;
	}

	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: var(--surface);
	}

	.rows li + li {
		border-top: 1px solid var(--line);
	}

	.rows a {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: var(--space-3) var(--space-4);
		color: var(--text);
		text-decoration: none;
	}
</style>
