<script lang="ts">
	/**
	 * Distance per month as bars. A month with no reading of its own is striped
	 * (shared out from readings further apart); one the readings don't reach shows a
	 * dash, never a zero. Pointing at or focusing a month reads it out above the bars.
	 */
	import type { MonthDistance } from '../domain/year';
	import type { DistanceUnit } from '../units';
	import { formatDistance, formatMonth } from '../format';

	let {
		months,
		unit = 'km',
		label
	}: { months: MonthDistance[]; unit?: DistanceUnit; label: string } = $props();

	const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
	const top = $derived(Math.max(1, ...months.map((m) => m.km ?? 0)));
	let picked = $state<number | undefined>(undefined);

	function says(m: MonthDistance): string {
		const when = formatMonth(m.month);
		if (m.future) return `${when}: still to come`;
		if (m.km === undefined) return `${when}: not known, no readings around it`;
		const note = m.spread ? ', shared out between readings' : m.partial ? ' so far' : '';
		return `${when}: ${formatDistance(m.km, unit)}${note}`;
	}

	const known = $derived(months.filter((m) => m.km !== undefined));
	const summary = $derived(
		known.length
			? `${label}: ${known.length} of 12 months known, the most ${formatDistance(top, unit)}.`
			: `${label}: no month is known yet.`
	);
	const readout = $derived(picked === undefined ? summary : says(months[picked]));
</script>

<figure class="month-bars">
	<p class="readout small">{readout}</p>
	<ol class="chart" aria-label={label}>
		{#each months as m, i (m.month)}
			<li
				class:spread={m.spread}
				class:unknown={m.km === undefined && !m.future}
				class:future={m.future}
				class:picked={picked === i}
			>
				<button
					type="button"
					aria-label={says(m)}
					onpointerenter={() => (picked = i)}
					onpointerleave={() => (picked = undefined)}
					onfocus={() => (picked = i)}
					onblur={() => (picked = undefined)}
				>
					<span class="slot" aria-hidden="true">
						{#if m.km !== undefined}
							<span class="bar" style:height="{Math.max(2, (m.km / top) * 100)}%"></span>
						{:else if !m.future}
							<span class="dash">–</span>
						{/if}
					</span>
					<span class="letter" aria-hidden="true">{LETTERS[i]}</span>
				</button>
			</li>
		{/each}
	</ol>
	{#if months.some((m) => m.spread)}
		<figcaption class="muted small">
			<span class="key" aria-hidden="true"></span> Striped months have no reading of their own: the distance
			between readings further apart is shared out evenly.
		</figcaption>
	{/if}
	<details class="table small">
		<summary>As a table</summary>
		<table>
			<tbody>
				{#each months as m (m.month)}
					<tr>
						<th scope="row">{formatMonth(m.month)}</th>
						<td class="num">
							{#if m.future}–{:else if m.km === undefined}not known{:else}{formatDistance(
									m.km,
									unit
								)}{#if m.spread}
									(shared out){:else if m.partial}
									(so far){/if}{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</details>
</figure>

<style>
	.month-bars {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.readout {
		margin: 0;
		min-height: 1.5em;
		color: var(--text);
	}

	.chart {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 2px;
		height: 140px;
	}

	li {
		display: flex;
		min-width: 0;
	}

	button {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: var(--space-1);
		min-width: 0;
		padding: 0;
		border: 0;
		border-radius: 4px;
		background: none;
		color: inherit;
		font: inherit;
		cursor: default;
		outline-offset: 2px;
	}

	.slot {
		flex: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		border-bottom: 1px solid var(--line);
	}

	.bar {
		display: block;
		width: 100%;
		max-width: 28px;
		background: var(--accent);
		border-radius: 4px 4px 0 0;
	}

	.spread .bar {
		background: repeating-linear-gradient(
			135deg,
			var(--accent) 0 3px,
			color-mix(in srgb, var(--accent) 45%, transparent) 3px 6px
		);
	}

	.picked .bar {
		box-shadow:
			0 0 0 2px var(--surface),
			0 0 0 4px var(--accent);
	}

	.dash {
		color: var(--muted);
		line-height: 1;
		padding-bottom: 2px;
	}

	.letter {
		text-align: center;
		font-size: var(--text-xs);
		color: var(--muted);
	}

	.future .letter {
		opacity: 0.5;
	}

	figcaption {
		display: flex;
		gap: var(--space-2);
		align-items: baseline;
	}

	.key {
		flex: none;
		width: 12px;
		height: 12px;
		border-radius: 2px;
		background: repeating-linear-gradient(
			135deg,
			var(--accent) 0 3px,
			color-mix(in srgb, var(--accent) 45%, transparent) 3px 6px
		);
	}

	.table summary {
		cursor: pointer;
		color: var(--muted);
		min-height: var(--touch);
		display: flex;
		align-items: center;
	}

	table {
		border-collapse: collapse;
		width: 100%;
	}

	th,
	td {
		padding: var(--space-1) 0;
		border-bottom: 1px solid var(--line);
		text-align: left;
		font-weight: 400;
	}

	td {
		text-align: right;
	}
</style>
