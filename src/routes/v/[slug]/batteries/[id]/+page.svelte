<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { BatteryForm, Button, PageHeader, TrendLine } from '#lib';
	import { BATTERY_LIMITS, charge, sortedReadings } from '#lib/domain/components.js';
	import { formatDate, formatNumber } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const readings = $derived(sortedReadings(data.battery).reverse());
	const values = $derived(form && 'values' in form ? form.values : data.values);
	const errors = $derived(form && 'errors' in form ? form.errors : undefined);
</script>

<svelte:head>
	<title>Edit battery · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Edit battery" back={resolve('/v/[slug]/tyres', { slug: data.slug })} />

<main class="page">
	{#key form}
		<BatteryForm {values} {errors} today={data.today} editing action="?/save" />
	{/key}

	{#if readings.length}
		<section aria-label="Readings" class="stack" style:--trend-behind="var(--bg)">
			<h2 class="label">Readings</h2>
			<TrendLine
				points={[...readings].reverse().map((r) => ({ date: r.date, value: r.volts }))}
				limits={[
					{ name: 'Low', value: BATTERY_LIMITS[data.battery.kind].low },
					{ name: 'Flat', value: BATTERY_LIMITS[data.battery.kind].flat }
				]}
				label="Resting voltage"
				unit="V"
				digits={2}
				minSpan={0.4}
			/>
			<ul class="rows">
				{#each readings as r (r.id)}
					<li>
						<span>
							<span class="num volts {charge(r.volts, data.battery.kind)}">
								{formatNumber(r.volts, 2)} V
							</span>
							<span class="muted small">{formatDate(r.date)}{r.note ? ` · ${r.note}` : ''}</span>
						</span>
						<form method="POST" action="?/deleteReading" use:enhance>
							<input type="hidden" name="reading" value={r.id} />
							<Button
								type="submit"
								variant="quiet"
								aria-label="Delete the reading of {formatDate(r.date)}"
							>
								Delete
							</Button>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<form
		method="POST"
		action="?/delete"
		use:enhance={({ cancel }) => {
			if (
				!confirm(
					'Delete this battery and its readings? To keep it as history, fill in when it came out instead.'
				)
			)
				cancel();
		}}
	>
		<Button type="submit" variant="danger" block>Delete this battery</Button>
	</form>
</main>

<style>
	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: var(--surface);
	}

	.rows li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
	}

	.rows li + li {
		border-top: 1px solid var(--line);
	}

	.rows li > span {
		display: flex;
		flex-direction: column;
	}

	.volts {
		font-weight: 600;
	}

	.volts.low,
	.volts.flat {
		color: var(--overdue-ink);
	}

	.label {
		margin: 0;
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
</style>
