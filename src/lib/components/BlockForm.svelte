<script lang="ts">
	import { MAX_IMAGE_BYTES } from '#lib/limits.js';
	import { blockTitle, valueReference, valueSummary } from '../domain/notebook';
	import type { Block, NotebookSection, VehicleDocument } from '../schemas/notebook';
	import { pageLabel } from '../domain/page-labels';
	import type { Task, TaskGroup } from '../schemas/vehicle';
	import { shrinkImage } from '../shrink-image';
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
		self,
		currentImage,
		presetImage,
		documents = []
	}: {
		type: 'value' | 'table' | 'steps' | 'note' | 'checklist' | 'link' | 'image' | 'manualPage';
		documents?: VehicleDocument[];
		sections: NotebookSection[];
		blocks: Block[];
		tasks: Task[];
		groups: TaskGroup[];
		values?: Record<string, string>;
		errors?: Record<string, string>;
		taskIds?: string[];
		/** The block being edited: it can't refer to itself. */
		self?: string;
		/** Address of the current picture, when editing an image block. */
		currentImage?: string;
		/** A picture made in the app (a crop of a manual page), sent instead of choosing one. */
		presetImage?: File;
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
	// svelte-ignore state_referenced_locally
	let documentId = $state(values.document || (documents.length === 1 ? documents[0].id : ''));
	const chosenDocument = $derived(documents.find((d) => d.id === documentId));
	/** e.g. "1.1–15.12, or PDF pages 1–379". */
	const pageHint = $derived.by(() => {
		const d = chosenDocument;
		if (!d) return 'Choose the document first';
		if (!d.pageLabels.length) return `PDF page, 1 to ${d.pageCount}`;
		const first = d.pageLabels[0];
		const last = d.pageLabels[d.pageLabels.length - 1];
		return `As printed, e.g. ${pageLabel(first.fromPage, d.pageLabels)} to ${pageLabel(last.toPage, d.pageLabels)}, or a PDF page number`;
	});
	let preview = $state<string>();
	let imageInput = $state<HTMLInputElement>();

	// Puts the preset picture in the file field, so it's sent with the form.
	$effect(() => {
		if (!presetImage || !imageInput) return;
		const list = new DataTransfer();
		list.items.add(presetImage);
		imageInput.files = list.files;
		const shown = URL.createObjectURL(presetImage);
		preview = shown;
		note = `${Math.max(1, Math.round(presetImage.size / 1024))} KB`;
		return () => URL.revokeObjectURL(shown);
	});
	let shrinking = $state(false);
	let note = $state('');

	/** Shows the chosen picture and swaps it for a smaller copy before it's sent. */
	async function choose(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const original = input.files?.[0];
		if (preview) URL.revokeObjectURL(preview);
		preview = undefined;
		note = '';
		if (!original) return;
		shrinking = true;
		try {
			const smaller = await shrinkImage(original);
			if (smaller !== original && typeof DataTransfer !== 'undefined') {
				const list = new DataTransfer();
				list.items.add(smaller);
				input.files = list.files;
			}
			const sent = input.files?.[0] ?? original;
			note = `${Math.max(1, Math.round(sent.size / 1024))} KB`;
			preview = URL.createObjectURL(sent);
		} finally {
			shrinking = false;
		}
	}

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
	label={type === 'note' || type === 'link' || type === 'image' || type === 'manualPage'
		? 'Title (optional)'
		: 'Title'}
	name="title"
	required={type !== 'note' && type !== 'link' && type !== 'image' && type !== 'manualPage'}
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
{:else if type === 'image'}
	<div class="field" class:visually-hidden={!!presetImage}>
		<label for="image-file">{currentImage ? 'Replace the picture (optional)' : 'Picture'}</label>
		<input
			bind:this={imageInput}
			id="image-file"
			class="file"
			type="file"
			name="image"
			data-max-bytes={MAX_IMAGE_BYTES}
			accept="image/jpeg,image/png,image/webp"
			required={!currentImage && !presetImage}
			onchange={choose}
			aria-invalid={errors.image ? true : undefined}
			aria-describedby="image-hint"
		/>
		<p id="image-hint" class="message" class:error={!!errors.image}>
			{errors.image ??
				(shrinking
					? 'Making it smaller…'
					: note
						? `Ready to save: ${note}`
						: 'A photo or a diagram. Photos are made smaller before they’re sent.')}
		</p>
	</div>
	{#if preview || currentImage}
		<img class="preview" src={preview ?? currentImage} alt="" />
	{/if}
	<TextAreaField
		label="Caption (optional)"
		name="caption"
		rows={2}
		value={values.caption ?? ''}
		error={errors.caption}
	/>
{:else if type === 'manualPage'}
	<div class="fields">
		<SelectField
			label="Document"
			name="document"
			bind:value={documentId}
			error={errors.document}
			options={[
				...(documents.length === 1 ? [] : [{ value: '', label: 'Choose…' }]),
				...documents.map((d) => ({ value: d.id, label: d.title }))
			]}
		/>
		<TextField
			label="Page"
			name="page"
			required
			maxlength={40}
			inputmode="decimal"
			hint={pageHint}
			value={values.page ?? ''}
			error={errors.page}
		/>
	</div>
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

	label[for='steps-area'],
	label[for='image-file'] {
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

	.file {
		min-height: var(--touch);
		font: inherit;
	}

	.preview {
		display: block;
		max-width: 100%;
		max-height: 320px;
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
		object-fit: contain;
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
