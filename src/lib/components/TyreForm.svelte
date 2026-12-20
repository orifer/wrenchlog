<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import type { DistanceUnit } from '../units';
	import Button from './Button.svelte';
	import ChoiceField from './ChoiceField.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/** Adding or editing a tyre. Works without scripts. */
	let {
		values = {},
		errors = {},
		distance,
		today,
		editing = false,
		positions,
		action
	}: {
		values?: Record<string, string>;
		errors?: Record<string, string>;
		distance: DistanceUnit;
		today: string;
		/** Shows the "came off" fields. */
		editing?: boolean;
		/** The places offered for this vehicle, from tyrePositions(). */
		positions: readonly string[];
		action?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let position = $state(values.position || positions[0]);
</script>

<form method="POST" {action} class="stack" data-saved="Saved" use:enhance>
	<ChoiceField
		label="Position"
		name="position"
		bind:value={position}
		columns={positions.length > 2 ? 2 : undefined}
		options={[
			...positions.map((p) => ({ value: p, label: p })),
			{ value: 'other', label: 'Other…' }
		]}
	/>
	{#if position === 'other'}
		<TextField
			label="Where it goes"
			name="positionOther"
			maxlength={40}
			value={values.positionOther ?? ''}
			error={errors.positionOther}
			hint="e.g. Front left, Spare."
		/>
	{/if}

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
			label="Size (optional)"
			name="size"
			maxlength={40}
			value={values.size ?? ''}
			error={errors.size}
			hint={positions.length > 2 ? 'e.g. 205/55 R16' : 'e.g. 110/80 R19'}
		/>
		<TextField
			label="DOT date (optional)"
			name="dot"
			inputmode="numeric"
			maxlength={20}
			autocomplete="off"
			value={values.dot ?? ''}
			error={errors.dot}
			hint="Four digits on the sidewall: week, year"
		/>
	</div>
	<div class="pair">
		<TextField
			label="Fitted on (optional)"
			name="fittedDate"
			type="date"
			max={today}
			value={values.fittedDate ?? ''}
			error={errors.fittedDate}
		/>
		<TextField
			label="At (optional)"
			name="fittedKm"
			inputmode="numeric"
			unit={distance}
			autocomplete="off"
			value={values.fittedKm ?? ''}
			error={errors.fittedKm}
		/>
	</div>

	<TextAreaField
		label="Wear notes (optional)"
		name="notes"
		value={values.notes ?? ''}
		error={errors.notes}
		hint="Tread left, uneven wear, punctures, pressures you like."
	/>

	{#if editing}
		<fieldset class="stack off">
			<legend>Taken off</legend>
			<div class="pair">
				<TextField
					label="On (optional)"
					name="removedDate"
					type="date"
					max={today}
					value={values.removedDate ?? ''}
					error={errors.removedDate}
				/>
				<TextField
					label="At (optional)"
					name="removedKm"
					inputmode="numeric"
					unit={distance}
					autocomplete="off"
					value={values.removedKm ?? ''}
					error={errors.removedKm}
				/>
			</div>
			<p class="muted small">A tyre taken off stays in the list of earlier tyres.</p>
		</fieldset>
	{/if}

	<Button type="submit" variant="primary" block>Save</Button>
</form>

<style>
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-3);
	}

	.off {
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
</style>
