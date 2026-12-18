<script lang="ts">
	import type { Task, TaskGroup } from '../schemas/vehicle';

	/** Tasks to tick, by group in the schedule's order; posted as `tasks`. */
	let {
		tasks,
		groups,
		taskIds = [],
		hint
	}: { tasks: Task[]; groups: TaskGroup[]; taskIds?: string[]; hint: string } = $props();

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

{#if tasks.length}
	<details class="links" open>
		<summary>Used for · {linked.size} task{linked.size === 1 ? '' : 's'}</summary>
		<p class="muted small">{hint}</p>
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

<style>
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
