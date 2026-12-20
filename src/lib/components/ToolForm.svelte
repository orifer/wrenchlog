<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import type { Task, TaskGroup } from '../schemas/vehicle';
	import Button from './Button.svelte';
	import ChoiceField from './ChoiceField.svelte';
	import TaskChecklist from './TaskChecklist.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/** Adding or editing a tool, owned or on the wishlist. Works without scripts. */
	let {
		tasks,
		groups,
		values = {},
		taskIds = [],
		errors = {},
		currency,
		action
	}: {
		tasks: Task[];
		groups: TaskGroup[];
		values?: Record<string, string>;
		taskIds?: string[];
		errors?: Record<string, string>;
		currency: string;
		action?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let owned = $state(values.owned || 'yes');
</script>

<form method="POST" {action} class="stack" data-saved="Saved" use:enhance>
	<TextField
		label="Name"
		name="name"
		required
		maxlength={120}
		value={values.name ?? ''}
		error={errors.name}
		hint="e.g. Torque wrench 40–200 Nm, Rear paddock stand."
	/>

	<ChoiceField
		label="Do you have it?"
		name="owned"
		bind:value={owned}
		options={[
			{ value: 'yes', label: 'I have it' },
			{ value: 'no', label: 'On the wishlist' }
		]}
	/>

	<div class="pair">
		<TextField
			label="Price (optional)"
			name="price"
			inputmode="decimal"
			unit={currency}
			autocomplete="off"
			value={values.price ?? ''}
			error={errors.price}
		/>
	</div>

	<TextAreaField
		label="Where to buy (optional)"
		name="links"
		rows={2}
		inputmode="url"
		value={values.links ?? ''}
		error={errors.links}
		hint="One link per line."
	/>

	<TaskChecklist {tasks} {groups} {taskIds} hint="The tool shows on these tasks." />

	<TextAreaField
		label="Notes (optional)"
		name="notes"
		value={values.notes ?? ''}
		error={errors.notes}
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
