<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Task, TaskGroup } from '../schemas/vehicle';
	import Button from './Button.svelte';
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

	/** Tasks by group, in the schedule's order; tasks without a known group last, under Other. */
	const taskGroups = $derived.by(() => {
		const known = new Set(groups.map((g) => g.id));
		const sorted = [...tasks].sort((a, b) => a.order - b.order);
		return [
			...[...groups]
				.sort((a, b) => a.order - b.order)
				.map((g) => ({ name: g.name, tasks: sorted.filter((t) => t.groupId === g.id) })),
			{ name: 'Other', tasks: sorted.filter((t) => t.groupId === null || !known.has(t.groupId)) }
		].filter((g) => g.tasks.length);
	});
	const linked = $derived(new Set(taskIds));
</script>

<form method="POST" {action} class="stack" use:enhance>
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

	{#if tasks.length}
		<details class="links" open>
			<summary>Used for · {linked.size} task{linked.size === 1 ? '' : 's'}</summary>
			<p class="muted small">The part shows on these tasks, with its price.</p>
			{#each taskGroups as g (g.name)}
				<fieldset>
					<legend>{g.name}</legend>
					{#each g.tasks as t (t.id)}
						<label class="check">
							<input type="checkbox" name="tasks" value={t.id} checked={linked.has(t.id)} />
							{t.name}
						</label>
					{/each}
				</fieldset>
			{/each}
		</details>
	{/if}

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

	.links summary {
		display: flex;
		align-items: center;
		min-height: var(--touch);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--accent-text);
		cursor: pointer;
	}

	fieldset {
		margin: var(--space-3) 0 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	legend {
		padding: 0;
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.check {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 44px;
		border-bottom: 1px solid var(--line);
	}

	.check input {
		flex: none;
		width: 22px;
		height: 22px;
		accent-color: var(--accent);
	}
</style>
