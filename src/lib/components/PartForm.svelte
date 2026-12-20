<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import type { Task, TaskGroup } from '../schemas/vehicle';
	import Button from './Button.svelte';
	import TaskChecklist from './TaskChecklist.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/** Adding or editing a part, with the tasks it's used for. Works without scripts. */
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
</script>

<form method="POST" {action} class="stack" data-saved="Saved" use:enhance>
	<TextField
		label="Name"
		name="name"
		required
		maxlength={120}
		value={values.name ?? ''}
		error={errors.name}
		hint="What you'd ask for at the shop, e.g. Engine oil 10W-40."
	/>

	<TextField
		label="Part numbers (optional)"
		name="partNumbers"
		class="num"
		autocomplete="off"
		value={values.partNumbers ?? ''}
		error={errors.partNumbers}
		hint="Alternatives that fit, separated by commas."
	/>

	<TextAreaField
		label="Where to buy (optional)"
		name="links"
		rows={2}
		inputmode="url"
		value={values.links ?? ''}
		error={errors.links}
		hint="One link per line."
	/>

	<div class="pair">
		<TextField
			label="How many (optional)"
			name="quantity"
			maxlength={40}
			value={values.quantity ?? ''}
			error={errors.quantity}
			hint="e.g. 1, 4 L, 2 sets"
		/>
		<TextField
			label="Price (optional)"
			name="price"
			inputmode="decimal"
			unit={currency}
			autocomplete="off"
			value={values.price ?? ''}
			error={errors.price}
			hint="For that many."
		/>
	</div>

	<TaskChecklist {tasks} {groups} {taskIds} hint="The part shows on these tasks, with its price." />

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
