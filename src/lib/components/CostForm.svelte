<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import Button from './Button.svelte';
	import ChoiceField from './ChoiceField.svelte';
	import SelectField from './SelectField.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/** Adding or editing a cost. Works without scripts; the end date shows for recurring costs. */
	let {
		categories,
		values = {},
		errors = {},
		currency,
		action
	}: {
		categories: string[];
		values?: Record<string, string>;
		errors?: Record<string, string>;
		currency: string;
		action?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let recurrence = $state(values.recurrence || 'once');
	// svelte-ignore state_referenced_locally
	const known = categories.some((c) => c === values.category);
	// svelte-ignore state_referenced_locally
	let category = $state(known ? values.category : values.category ? 'other' : '');
	// svelte-ignore state_referenced_locally
	let other = $state(values.categoryOther || (known ? '' : (values.category ?? '')));

	const repeats = $derived(
		recurrence === 'monthly'
			? 'Counts on the same day every month from the date, until it ends.'
			: recurrence === 'yearly'
				? 'Counts on the same day every year from the date, until it ends.'
				: undefined
	);
</script>

<form method="POST" {action} class="stack" data-saved="Saved" use:enhance>
	<TextField
		label="What (optional)"
		name="title"
		maxlength={120}
		value={values.title ?? ''}
		error={errors.title}
		hint="Shown by its category when left empty."
	/>

	<fieldset
		class="categories"
		aria-describedby={errors.categoryOther ? 'category-error' : undefined}
	>
		<legend>Category</legend>
		<div class="chips">
			{#each categories as c (c)}
				<label class="chip">
					<input type="radio" name="category" value={c} bind:group={category} />
					<span>{c}</span>
				</label>
			{/each}
			<label class="chip">
				<input type="radio" name="category" value="other" bind:group={category} />
				<span>Other…</span>
			</label>
		</div>
		{#if category === 'other' || errors.categoryOther}
			<TextField
				label="Other category"
				name="categoryOther"
				maxlength={40}
				bind:value={other}
				error={errors.categoryOther}
			/>
		{/if}
	</fieldset>

	<div class="pair">
		<TextField
			label="Amount"
			name="amount"
			inputmode="decimal"
			unit={currency}
			required
			autocomplete="off"
			value={values.amount ?? ''}
			error={errors.amount}
		/>
		<TextField
			label="Date"
			name="date"
			type="date"
			required
			value={values.date ?? ''}
			error={errors.date}
		/>
	</div>

	<div>
		<ChoiceField
			label="Repeats"
			name="recurrence"
			bind:value={recurrence}
			options={[
				{ value: 'once', label: 'Once' },
				{ value: 'monthly', label: 'Every month' },
				{ value: 'yearly', label: 'Every year' }
			]}
		/>
		{#if repeats}<p class="muted small hint">{repeats}</p>{/if}
	</div>

	{#if recurrence !== 'once'}
		<TextField
			label="Ends (optional)"
			name="endDate"
			type="date"
			value={values.endDate ?? ''}
			error={errors.endDate}
			hint="The last day it counts. When the price changes, end this one and add the new price."
		/>
	{/if}

	<SelectField
		label="Remind me"
		name="remindDays"
		value={values.remindDays ?? ''}
		options={[
			{ value: '', label: 'No reminder' },
			{ value: '1', label: 'The day before' },
			{ value: '3', label: '3 days before' },
			{ value: '7', label: 'A week before' },
			{ value: '14', label: 'Two weeks before' },
			{ value: '30', label: 'A month before' }
		]}
		hint={recurrence === 'once'
			? 'A notification before the date, on the devices that have them on in Settings.'
			: 'A notification before each time it comes up, on the devices that have them on in Settings.'}
	/>

	<TextField
		label="Paid to (optional)"
		name="vendor"
		maxlength={120}
		value={values.vendor ?? ''}
		error={errors.vendor}
	/>
	<TextAreaField
		label="Notes (optional)"
		name="notes"
		value={values.notes ?? ''}
		error={errors.notes}
	/>

	<Button type="submit" variant="primary" block>Save</Button>
</form>

<style>
	.categories {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	legend {
		padding: 0;
		margin-bottom: var(--space-2);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.chip {
		position: relative;
	}

	.chip input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}

	.chip span {
		display: flex;
		align-items: center;
		min-height: 40px;
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		font-size: var(--text-sm);
		font-weight: 500;
	}

	.chip input:checked + span {
		/* Chosen: the neutral fill every switch and filter uses; the accent is for actions. */
		background: var(--line);
		border-color: var(--muted);
		color: var(--text);
		font-weight: 600;
	}

	.chip input:focus-visible + span {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-3);
	}

	.hint {
		margin: var(--space-2) 0 0;
	}
</style>
