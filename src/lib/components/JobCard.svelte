<script lang="ts">
	import type { DistanceUnit } from '../units';
	import { enhance } from '#lib/enhance.js';
	import type { ScheduledTask } from '../domain/schedule';
	import { statusLine } from '../status';
	import Button from './Button.svelte';
	import ChoiceField from './ChoiceField.svelte';
	import FormMessage from './FormMessage.svelte';
	import KmCheck from './KmCheck.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/**
	 * The job card: date, odometer and the work done. Due tasks come first and
	 * are ticked in advance when logging a new service.
	 */
	let {
		items,
		values,
		ticked,
		errors = {},
		today,
		currency,
		action,
		submitLabel = 'Save',
		distance = 'km',
		kmEntry,
		confirmKm = false
	}: {
		items: ScheduledTask[];
		values: Record<string, string>;
		ticked: string[];
		errors?: Record<string, string>;
		today: string;
		currency: string;
		/** Form action, e.g. "?/save"; the page's default action when not given. */
		action?: string;
		submitLabel?: string;
		distance?: DistanceUnit;
		/** From the server's odometer check: the clashing entry, or a value to confirm. */
		kmEntry?: string;
		confirmKm?: boolean;
	} = $props();

	// The form starts from the given values, then belongs to the person filling it in.
	// svelte-ignore state_referenced_locally
	let selected = $state([...ticked]);
	// svelte-ignore state_referenced_locally
	let who = $state(values.who ?? '');

	const due = $derived(
		items.filter((i) => i.schedule.status === 'overdue' || i.schedule.status === 'soon')
	);
	const others = $derived(
		items.filter(
			(i) =>
				i.schedule.status !== 'overdue' &&
				i.schedule.status !== 'soon' &&
				(i.task.active || ticked.includes(i.task.id))
		)
	);
	// Keep other tasks visible when one of them is ticked.
	// svelte-ignore state_referenced_locally
	const othersOpen = others.some((i) => ticked.includes(i.task.id)) || due.length === 0;

	const whoOptions = [
		{ value: 'diy', label: 'DIY' },
		{ value: 'shop', label: 'Workshop' },
		{ value: '', label: 'Not set' }
	];
</script>

{#snippet taskRow(item: ScheduledTask)}
	<li>
		<label class="task">
			<input type="checkbox" name="task" value={item.task.id} bind:group={selected} />
			<span class="task-name">{item.task.name}</span>
			{#if item.schedule.status === 'overdue' || item.schedule.status === 'soon'}
				<span class="tag {item.schedule.status}">{statusLine(item.schedule, today, distance)}</span>
			{/if}
		</label>
	</li>
{/snippet}

<form
	method="POST"
	{action}
	class="stack"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: false })}
>
	<div class="fields two">
		<TextField
			label="Date"
			name="date"
			type="date"
			required
			max={today}
			value={values.date}
			error={errors.date}
		/>
		<TextField
			label="Odometer"
			name="km"
			inputmode="numeric"
			unit={distance}
			autocomplete="off"
			value={values.km}
			error={errors.km}
		/>
	</div>
	<KmCheck entry={kmEntry} confirm={confirmKm} value={values.km ?? ''} unit={distance} />
	<label class="check small">
		<input type="checkbox" name="dateEstimated" checked={values.dateEstimated === 'on'} />
		The date is approximate
	</label>

	<fieldset class="work">
		<legend>Work done · {selected.length} ticked</legend>
		{#if errors.task}<p class="error small" role="alert">{errors.task}</p>{/if}
		{#if items.length === 0}
			<p class="muted small">This vehicle has no tasks yet. Describe the job with a title below.</p>
		{/if}
		{#if due.length}
			<ul class="tasks">
				{#each due as item (item.task.id)}{@render taskRow(item)}{/each}
			</ul>
		{/if}
		{#if others.length}
			<details open={othersOpen}>
				<summary>{due.length ? 'Other tasks' : 'Tasks'} · {others.length}</summary>
				<ul class="tasks">
					{#each others as item (item.task.id)}{@render taskRow(item)}{/each}
				</ul>
			</details>
		{/if}
	</fieldset>

	<TextField
		label="Title"
		name="title"
		maxlength={160}
		hint="Optional when tasks are ticked, e.g. “Yearly service”"
		value={values.title}
		error={errors.title}
	/>

	<div class="fields">
		<TextField
			label="Cost"
			name="cost"
			inputmode="decimal"
			unit={currency}
			value={values.cost}
			error={errors.cost}
		/>
	</div>
	<ChoiceField label="Who did it" name="who" options={whoOptions} bind:value={who} />
	{#if who === 'shop'}
		<TextField
			label="Workshop"
			name="vendor"
			maxlength={120}
			value={values.vendor}
			error={errors.vendor}
		/>
	{/if}

	<TextAreaField
		label="Notes"
		name="notes"
		rows={3}
		hint="Parts used, findings, anything worth remembering"
		value={values.notes}
		error={errors.notes}
	/>

	<FormMessage error={Object.keys(errors).length ? 'Check the highlighted fields' : null} />

	<Button type="submit" variant="primary" block>
		{submitLabel}{selected.length
			? ` · updates ${selected.length} task${selected.length === 1 ? '' : 's'}`
			: ''}
	</Button>
</form>

<style>
	.two {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.check {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 32px;
		margin-top: calc(-1 * var(--space-2));
	}

	.work {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	legend {
		padding: 0;
		margin-bottom: var(--space-1);
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.tasks {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.task {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 48px;
		border-bottom: 1px solid var(--line);
		cursor: pointer;
	}

	.task input,
	.check input {
		flex: none;
		width: 22px;
		height: 22px;
		accent-color: var(--accent);
	}

	.task-name {
		flex: 1;
	}

	.tag {
		flex: none;
		font-size: var(--text-xs);
		font-weight: 600;
		text-align: right;
	}

	.tag.overdue {
		color: var(--overdue-ink);
	}

	.tag.soon {
		color: var(--soon-ink);
	}

	details summary {
		display: flex;
		align-items: center;
		min-height: var(--touch);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--accent-text);
		cursor: pointer;
	}

	.error {
		color: var(--overdue-ink);
		margin-bottom: var(--space-2);
	}
</style>
