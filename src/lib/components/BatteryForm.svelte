<script lang="ts">
	import { formatNumber } from '../format';
	import { enhance } from '#lib/enhance.js';
	import { BATTERY_KIND_LABELS, BATTERY_KINDS } from '../schemas/vehicle.js';
	import { BATTERY_LIMITS } from '../domain/components.js';
	import Button from './Button.svelte';
	import SelectField from './SelectField.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/** Adding or editing a battery. Works without scripts. */
	let {
		values = {},
		errors = {},
		today,
		editing = false,
		action
	}: {
		values?: Record<string, string>;
		errors?: Record<string, string>;
		today: string;
		editing?: boolean;
		action?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let kind = $state(values.kind || 'lead-12');
	const limits = $derived(BATTERY_LIMITS[kind as keyof typeof BATTERY_LIMITS]);
</script>

<form method="POST" {action} class="stack" data-saved="Saved" use:enhance>
	<SelectField
		label="Type"
		name="kind"
		bind:value={kind}
		options={BATTERY_KINDS.map((k) => ({ value: k, label: BATTERY_KIND_LABELS[k] }))}
		hint={limits &&
			`Low below ${formatNumber(limits.low, 1)} V resting, flat below ${formatNumber(limits.flat, 1)} V.`}
	/>
	<TextField
		label="Model (optional)"
		name="model"
		maxlength={120}
		value={values.model ?? ''}
		error={errors.model}
		hint="The brand and code on its label."
	/>
	<div class="pair">
		<TextField
			label="Fitted on (optional)"
			name="fittedDate"
			type="date"
			max={today}
			value={values.fittedDate ?? ''}
			error={errors.fittedDate}
		/>
		{#if editing}
			<TextField
				label="Taken out (optional)"
				name="removedDate"
				type="date"
				max={today}
				value={values.removedDate ?? ''}
				error={errors.removedDate}
			/>
		{/if}
	</div>
	<TextAreaField
		label="Notes (optional)"
		name="notes"
		value={values.notes ?? ''}
		error={errors.notes}
		hint="Where you bought it, warranty, charger settings."
	/>
	<Button type="submit" variant="primary" block>Save</Button>
</form>

<style>
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-3);
	}
</style>
