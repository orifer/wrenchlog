<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TextAreaField, TextField } from '#lib';
	import { samePosition, tyreLists, tyrePositions } from '#lib/domain/components.js';
	import { distanceInput } from '#lib/units.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const positions = $derived(tyrePositions(data.file.vehicle.type));
	const fitted = $derived(tyreLists(data.file).fitted);
	const values = $derived(
		form?.values ?? {
			...data.values,
			fittedKm: distanceInput(data.overview.currentKm, data.units.distance)
		}
	);
	const ticked = $derived(new Set(form?.ticked ?? data.ticked));
	const errors = $derived(form?.errors ?? {});

	/** "Now: Acme Grip 2" for the tyre in that place. */
	function now(position: string): string | undefined {
		const t = fitted.find((t) => samePosition(t.position, position));
		if (!t) return undefined;
		return `Now: ${[t.brand, t.model].filter(Boolean).join(' ') || 'a tyre'}`;
	}
</script>

<svelte:head>
	<title>Fit a set · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Fit a set of tyres" back={resolve('/v/[slug]/tyres', { slug: data.slug })} />

<main class="page">
	{#key form}
		<form method="POST" class="stack" data-saved="Saved" use:enhance>
			<fieldset class="stack places">
				<legend>Where they go</legend>
				{#if errors.positions}<p class="message error small">{errors.positions}</p>{/if}
				{#each positions as position, i (position)}
					{@const current = now(position)}
					<div class="place">
						<label class="tick">
							<input
								type="checkbox"
								name="positions"
								value={position}
								checked={ticked.has(position)}
							/>
							<span class="where">{position}</span>
							{#if current}<span class="muted small">{current}</span>{/if}
						</label>
						<div class="pair">
							<TextField
								label="Size"
								name="size{i}"
								maxlength={40}
								autocomplete="off"
								value={values[`size${i}`] ?? ''}
								error={errors[`size${i}`]}
							/>
							<TextField
								label="DOT date"
								name="dot{i}"
								inputmode="numeric"
								maxlength={20}
								autocomplete="off"
								value={values[`dot${i}`] ?? ''}
								error={errors[`dot${i}`]}
							/>
						</div>
					</div>
				{/each}
				<p class="muted small">
					Size and DOT are optional. The DOT date is the four digits on the sidewall: week, year.
				</p>
			</fieldset>

			<div class="pair">
				<TextField
					label="Brand (optional)"
					name="brand"
					maxlength={60}
					value={values.brand ?? ''}
					error={errors.brand}
				/>
				<TextField
					label="Model (optional)"
					name="model"
					maxlength={80}
					value={values.model ?? ''}
					error={errors.model}
				/>
			</div>
			<div class="pair">
				<TextField
					label="Fitted on (optional)"
					name="fittedDate"
					type="date"
					max={data.today}
					value={values.fittedDate ?? ''}
					error={errors.fittedDate}
				/>
				<TextField
					label="At (optional)"
					name="fittedKm"
					inputmode="numeric"
					unit={data.units.distance}
					autocomplete="off"
					value={values.fittedKm ?? ''}
					error={errors.fittedKm}
				/>
			</div>
			<TextAreaField
				label="Notes (optional)"
				name="notes"
				value={values.notes ?? ''}
				error={errors.notes}
				hint="Copied to each tyre: the shop, pressures you like."
			/>
			<Button type="submit" variant="primary" block>Save</Button>
		</form>
	{/key}
	<p class="muted small">
		Each ticked place gets its own tyre. The tyre there now is marked as taken off on the day the
		new one was fitted.
	</p>
</main>

<style>
	.places {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	legend {
		padding: 0;
		margin-bottom: var(--space-1);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.place {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-3);
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: var(--surface);
	}

	.tick {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-3);
		min-height: var(--touch);
		cursor: pointer;
	}

	.tick input {
		width: 22px;
		height: 22px;
		margin: 0;
		accent-color: var(--accent);
	}

	.where {
		font-weight: 600;
	}

	.tick .small {
		flex-basis: 100%;
		padding-left: calc(22px + var(--space-3));
	}

	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-3);
	}

	.error {
		color: var(--overdue-ink);
	}
</style>
