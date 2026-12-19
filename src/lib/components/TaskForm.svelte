<script lang="ts">
	import type { DistanceUnit } from '../units';
	import type { TaskGroup } from '../schemas/vehicle';
	import SelectField from './SelectField.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/** Fields of the create and edit task forms. */
	let {
		groups,
		values = {},
		errors = {},
		today,
		edit = false,
		distance = 'km'
	}: {
		groups: TaskGroup[];
		values?: Record<string, string>;
		errors?: Record<string, string>;
		today: string;
		edit?: boolean;
		distance?: DistanceUnit;
	} = $props();

	const NEW_GROUP = '__new';
	// svelte-ignore state_referenced_locally
	let group = $state(values.group ?? (groups.length ? '' : ''));

	const options = $derived([
		{ value: '', label: 'No group' },
		...[...groups].sort((a, b) => a.order - b.order).map((g) => ({ value: g.id, label: g.name })),
		{ value: NEW_GROUP, label: 'New group…' }
	]);
</script>

<TextField
	label="Name"
	name="name"
	required
	maxlength={120}
	hint="What's done, e.g. “Engine oil – renew” or “Chain – clean and lube”"
	value={values.name ?? ''}
	error={errors.name}
/>

<div class="fields">
	<SelectField
		label="Group"
		name="group"
		{options}
		bind:value={group}
		hint="Groups make the systems view, e.g. Engine, Brakes"
	/>
	{#if group === NEW_GROUP}
		<TextField
			label="New group name"
			name="newGroup"
			maxlength={80}
			value={values.newGroup ?? ''}
			error={errors.newGroup}
		/>
	{/if}
</div>

<fieldset class="group-box">
	<legend>Interval</legend>
	<p class="muted small">Fill in one or both. With both, whichever comes first.</p>
	<div class="fields">
		<TextField
			label="Every"
			name="intervalKm"
			inputmode="numeric"
			unit={distance}
			value={values.intervalKm ?? ''}
			error={errors.intervalKm}
		/>
		<TextField
			label="Or every"
			name="intervalMonths"
			inputmode="numeric"
			unit="months"
			hint="12 = once a year"
			value={values.intervalMonths ?? ''}
			error={errors.intervalMonths}
		/>
	</div>
</fieldset>

<fieldset class="group-box">
	<legend>Last done</legend>
	<p class="muted small">
		{edit
			? 'Before the services logged here. Logged services count on top of this.'
			: 'If you know it. Services you log later update it automatically.'}
	</p>
	<div class="fields">
		<TextField
			label="Date"
			name="baselineDate"
			type="date"
			max={today}
			value={values.baselineDate ?? ''}
			error={errors.baselineDate}
		/>
		<TextField
			label="Odometer"
			name="baselineKm"
			inputmode="numeric"
			unit={distance}
			value={values.baselineKm ?? ''}
			error={errors.baselineKm}
		/>
	</div>
</fieldset>

<TextAreaField
	label="Notes"
	name="notes"
	rows={3}
	hint="Oil type, part numbers, capacities…"
	value={values.notes ?? ''}
	error={errors.notes}
/>

{#if edit}
	<label class="check">
		<input type="checkbox" name="active" checked={values.active === 'on'} />
		<span>
			Active
			<span class="muted small">Paused tasks are kept but never show as due</span>
		</span>
	</label>
{/if}

<style>
	.group-box {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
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

	.check {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		min-height: var(--touch);
		cursor: pointer;
	}

	.check input {
		width: 22px;
		height: 22px;
		margin-top: 1px;
		accent-color: var(--accent);
	}

	.check span span {
		display: block;
	}
</style>
