<script lang="ts">
	import { blockTitle, valueReference, valueSummary } from '../domain/notebook';
	import type { Block, NotebookSection } from '../schemas/notebook';
	import type { Task, TaskGroup } from '../schemas/vehicle';
	import SelectField from './SelectField.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/** Fields of the add and edit block forms. The type is fixed by the page. */
	let {
		type,
		sections,
		blocks,
		tasks,
		groups,
		values = {},
		errors = {},
		taskIds = [],
		self
	}: {
		type: 'value' | 'table' | 'steps' | 'note' | 'checklist' | 'link';
		sections: NotebookSection[];
		blocks: Block[];
		tasks: Task[];
		groups: TaskGroup[];
		values?: Record<string, string>;
		errors?: Record<string, string>;
		taskIds?: string[];
		/** The block being edited: it can't refer to itself. */
		self?: string;
	} = $props();

	const NEW_SECTION = '__new';
	const TABLE_EXAMPLE = ['Season | Front | Rear', 'Summer | 2.3 | 2.6', 'Winter | 2.4 | 2.7'].join(
		'\n'
	);
	// svelte-ignore state_referenced_locally
	let section = $state(values.section ?? '');
	// svelte-ignore state_referenced_locally
	let steps = $state(values.steps ?? '');
	let stepsArea = $state<HTMLTextAreaElement>();
	let pick = $state('');

	const sectionOptions = $derived([
		{ value: '', label: 'No section' },
		...[...sections].sort((a, b) => a.order - b.order).map((s) => ({ value: s.id, label: s.name })),
		{ value: NEW_SECTION, label: 'New section…' }
	]);

	const valueBlocks = $derived(
		blocks.filter((b) => b.type === 'value' && b.id !== self) as Extract<Block, { type: 'value' }>[]
	);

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

	/** Puts a reference to the picked value where the cursor is in the steps. */
	function insertValue() {
		if (!pick || !stepsArea) return;
		const token = valueReference(pick);
		const start = stepsArea.selectionStart ?? steps.length;
		const end = stepsArea.selectionEnd ?? start;
		steps = steps.slice(0, start) + token + steps.slice(end);
		const at = start + token.length;
		requestAnimationFrame(() => {
			stepsArea?.focus();
			stepsArea?.setSelectionRange(at, at);
		});
		pick = '';
	}
</script>

<TextField
	label={type === 'note' || type === 'link' ? 'Title (optional)' : 'Title'}
	name="title"
	required={type !== 'note' && type !== 'link'}
	maxlength={160}
	hint={type === 'value'
		? 'What it is, e.g. “Rear spindle nut torque”'
		: type === 'table'
			? 'e.g. “Tyre pressure (bar, cold)”'
			: type === 'steps'
				? 'e.g. “Rear wheel – remove and refit”'
				: undefined}
	value={values.title ?? ''}
	error={errors.title}
/>

{#if type === 'value'}
	<TextAreaField
		label="Value"
		name="values"
		rows={3}
		required
		hint="One per line. Conditions go before a colon: “IN: 0.10–0.20” or “winter, solo: 2.4”"
		value={values.values ?? ''}
		error={errors.values}
	/>
	<TextField
		label="Unit (optional)"
		name="unit"
		maxlength={20}
		hint="e.g. Nm, bar, mm, L"
		value={values.unit ?? ''}
		error={errors.unit}
	/>
{:else if type === 'table'}
	<TextAreaField
		label="Table"
		name="table"
		rows={6}
		required
		class="mono"
		hint="Column names on the first line, then one row per line. Separate cells with | or paste from a spreadsheet."
		placeholder={TABLE_EXAMPLE}
		value={values.table ?? ''}
		error={errors.table}
	/>
{:else if type === 'steps'}
	<div class="field">
		<label for="steps-area">Steps</label>
		<textarea
			id="steps-area"
			name="steps"
			rows="8"
			required
			bind:this={stepsArea}
			bind:value={steps}
			aria-invalid={errors.steps ? true : undefined}
			aria-describedby="steps-hint"></textarea>
		<p id="steps-hint" class="message" class:error={!!errors.steps}>
			{errors.steps ?? 'One step per line; they’re numbered for you.'}
		</p>
	</div>
	{#if valueBlocks.length}
		<div class="insert">
			<SelectField
				label="Insert a value"
				name="pick"
				bind:value={pick}
				hint="Shown with its current value, so fixing the value fixes every step"
				options={[
					{ value: '', label: 'Choose…' },
					...valueBlocks.map((b) => ({
						value: b.id,
						label: `${blockTitle(b)} (${valueSummary(b)})`
					}))
				]}
			/>
			<button type="button" class="insert-button" onclick={insertValue} disabled={!pick}>
				Insert
			</button>
		</div>
	{/if}
	<div class="fields">
		<TextField
			label="Time (optional)"
			name="timeMinutes"
			inputmode="numeric"
			unit="min"
			value={values.timeMinutes ?? ''}
			error={errors.timeMinutes}
		/>
		<SelectField
			label="Difficulty (optional)"
			name="difficulty"
			value={values.difficulty ?? ''}
			options={[
				{ value: '', label: 'Not set' },
				{ value: 'easy', label: 'Easy' },
				{ value: 'medium', label: 'Medium' },
				{ value: 'hard', label: 'Hard' }
			]}
		/>
	</div>
{:else if type === 'note'}
	<TextAreaField
		label="Note"
		name="text"
		rows={6}
		required
		value={values.text ?? ''}
		error={errors.text}
	/>
{:else if type === 'checklist'}
	<TextAreaField
		label="Items"
		name="items"
		rows={6}
		required
		hint="One per line"
		value={values.items ?? ''}
		error={errors.items}
	/>
{:else if type === 'link'}
	<TextField
		label="Web address"
		name="url"
		type="url"
		inputmode="url"
		required
		maxlength={2000}
		placeholder="https://"
		value={values.url ?? ''}
		error={errors.url}
	/>
	<TextAreaField
		label="Note (optional)"
		name="note"
		rows={2}
		value={values.note ?? ''}
		error={errors.note}
	/>
{/if}

<div class="fields">
	<SelectField label="Section" name="section" options={sectionOptions} bind:value={section} />
	{#if section === NEW_SECTION}
		<TextField
			label="New section name"
			name="newSection"
			maxlength={80}
			hint="e.g. Wheels, Engine, My notes"
			value={values.newSection ?? ''}
			error={errors.newSection}
		/>
	{/if}
</div>

<TextField
	label="Tags (optional)"
	name="tags"
	hint="Separated by commas, e.g. torque, rear wheel"
	value={values.tags ?? ''}
	error={errors.tags}
/>

<label class="check">
	<input type="checkbox" name="pinned" checked={values.pinned === 'on'} />
	Pin it: pinned blocks show first
</label>

{#if tasks.length}
	<details class="links" open={linked.size > 0}>
		<summary>Linked tasks · {linked.size}</summary>
		<p class="muted small">The block shows on these tasks, where you need it.</p>
		{#each taskGroups as g (g.name)}
			<fieldset>
				<legend>{g.name}</legend>
				{#each g.tasks as t (t.id)}
					<label class="check task">
						<input type="checkbox" name="tasks" value={t.id} checked={linked.has(t.id)} />
						{t.name}
					</label>
				{/each}
			</fieldset>
		{/each}
	</details>
{/if}

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	label[for='steps-area'] {
		font-size: var(--text-sm);
		font-weight: 600;
	}

	textarea {
		width: 100%;
		padding: var(--space-3);
		border-radius: var(--radius-sm);
		border: 1.5px solid var(--line);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		line-height: 1.5;
		resize: vertical;
	}

	textarea[aria-invalid='true'] {
		border-color: var(--overdue-ink);
	}

	.message {
		font-size: var(--text-xs);
		color: var(--muted);
	}

	.message.error {
		color: var(--overdue-ink);
	}

	:global(textarea.mono) {
		font-family: var(--font-num);
		font-size: var(--text-sm);
	}

	.insert {
		display: flex;
		align-items: flex-start;
		gap: var(--space-2);
	}

	.insert :global(.field) {
		flex: 1;
		min-width: 0;
	}

	.insert-button {
		margin-top: 1.6rem;
		min-height: var(--touch);
		padding: 0 var(--space-4);
		border-radius: var(--radius-sm);
		border: 1.5px solid var(--accent);
		background: transparent;
		color: var(--accent-text);
		font-weight: 600;
		cursor: pointer;
	}

	.insert-button:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.check {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 44px;
	}

	.check input {
		flex: none;
		width: 22px;
		height: 22px;
		accent-color: var(--accent);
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

	.task {
		border-bottom: 1px solid var(--line);
	}
</style>
