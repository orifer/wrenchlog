<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TextField, TrendLine, TyreForm } from '#lib';
	import { sortedTread, tyrePositions } from '#lib/domain/components.js';
	import { formatDate, formatNumber } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const tread = $derived(sortedTread(data.tyre));
	/** What came back from the tread form, kept apart from the tyre's own form. */
	const sent = $derived(form && 'tread' in form ? form : undefined);
	const tyreForm = $derived(form && !('tread' in form) && 'values' in form ? form : undefined);
</script>

<svelte:head>
	<title>Edit tyre · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Edit tyre" back={resolve('/v/[slug]/tyres', { slug: data.slug })} />

<main class="page">
	<section aria-label="Tread" class="stack" style:--trend-behind="var(--bg)">
		<h2 class="label">Tread</h2>
		{#if tread.length}
			<TrendLine
				points={tread.map((r) => ({ date: r.date, value: r.mm }))}
				label="Tread"
				unit="mm"
			/>
		{/if}
		<form
			method="POST"
			action="?/tread"
			class="reading"
			use:enhance={() =>
				async ({ update, result, formElement }) => {
					await update({ reset: false });
					// Keep the date for the next tyre; clear the depth.
					const mm = formElement.elements.namedItem('mm');
					if (result.type === 'success' && mm instanceof HTMLInputElement) mm.value = '';
				}}
		>
			<TextField
				label="Depth"
				name="mm"
				inputmode="decimal"
				unit="mm"
				autocomplete="off"
				value={sent?.values?.mm ?? ''}
				error={sent?.errors?.mm}
			/>
			<TextField
				label="Date"
				name="date"
				type="date"
				max={data.today}
				value={sent?.values?.date ?? data.today}
				error={sent?.errors?.date}
			/>
			<Button type="submit">+ Add a depth</Button>
		</form>
		<p class="muted small">Measured in the main groove, away from the wear bars.</p>
		{#if tread.length}
			<ul class="rows">
				{#each [...tread].reverse() as r (r.id)}
					<li>
						<span>
							<span class="num depth">{formatNumber(r.mm, 1)} mm</span>
							<span class="muted small">{formatDate(r.date)}{r.note ? ` · ${r.note}` : ''}</span>
						</span>
						<form method="POST" action="?/deleteTread" use:enhance>
							<input type="hidden" name="reading" value={r.id} />
							<Button
								type="submit"
								variant="quiet"
								aria-label="Delete the depth of {formatDate(r.date)}"
							>
								Delete
							</Button>
						</form>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	{#key tyreForm}
		<TyreForm
			values={tyreForm?.values ?? data.values}
			errors={tyreForm?.errors}
			distance={data.units.distance}
			today={data.today}
			positions={tyrePositions(data.file.vehicle.type)}
			editing
			action="?/save"
		/>
	{/key}

	<form
		method="POST"
		action="?/delete"
		use:enhance={({ cancel }) => {
			if (!confirm('Delete this tyre? To keep it as history, fill in when it came off instead.'))
				cancel();
		}}
	>
		<Button type="submit" variant="danger" block>Delete this tyre</Button>
	</form>
</main>

<style>
	.label {
		margin: 0;
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.reading {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: end;
		gap: var(--space-2) var(--space-3);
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

	.depth {
		font-weight: 600;
	}
</style>
