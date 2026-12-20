<script lang="ts">
	import type { DistanceUnit } from '../units';
	import { resolve } from '$app/paths';
	import { enhance } from '#lib/enhance.js';
	import { formatBytes, MAX_ATTACHMENT_BYTES } from '../limits';
	import type { Attachment, Part, TaskGroup, Tool } from '../schemas/vehicle';
	import { shoppingList } from '../domain/parts';
	import { shrinkImage } from '../shrink-image';
	import type { ScheduledTask } from '../domain/schedule';
	import { statusLine } from '../status';
	import Button from './Button.svelte';
	import ChoiceField from './ChoiceField.svelte';
	import FormMessage from './FormMessage.svelte';
	import KmCheck from './KmCheck.svelte';
	import ShoppingList from './ShoppingList.svelte';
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
		savedLabel = 'Saved',
		distance = 'km',
		kmEntry,
		confirmKm = false,
		slug,
		attachments = [],
		removing = [],
		parts = [],
		tools = [],
		groups = []
	}: {
		items: ScheduledTask[];
		/** The task groups, to list the other tasks under them as the part form does. */
		groups?: TaskGroup[];
		values: Record<string, string>;
		ticked: string[];
		errors?: Record<string, string>;
		today: string;
		currency: string;
		/** Form action, e.g. "?/save"; the page's default action when not given. */
		action?: string;
		submitLabel?: string;
		/** The confirmation shown once it is saved. */
		savedLabel?: string;
		distance?: DistanceUnit;
		/** From the server's odometer check: the clashing entry, or a value to confirm. */
		kmEntry?: string;
		confirmKm?: boolean;
		/** The vehicle, for links to the files already on the record. */
		slug: string;
		/** Receipts and photos already on the record, when editing it. */
		attachments?: Attachment[];
		/** Ids of those ticked for removal, when the form comes back. */
		removing?: string[];
		/** The vehicle's parts and tools, for what the ticked tasks need. */
		parts?: Part[];
		tools?: Tool[];
	} = $props();

	let shrinking = $state(false);
	let chosen = $state('');

	/** Swaps chosen photos for smaller copies before they're sent; PDFs go as they are. */
	async function choose(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const originals = [...(input.files ?? [])];
		chosen = '';
		if (!originals.length) return;
		shrinking = true;
		try {
			const smaller = await Promise.all(originals.map((file) => shrinkImage(file)));
			if (smaller.some((f, i) => f !== originals[i]) && typeof DataTransfer !== 'undefined') {
				const list = new DataTransfer();
				for (const file of smaller) list.items.add(file);
				input.files = list.files;
			}
			const sent = [...(input.files ?? [])];
			const total = sent.reduce((sum, f) => sum + f.size, 0);
			chosen = `Ready to save: ${sent.length} file${sent.length === 1 ? '' : 's'}, ${formatBytes(total)}`;
		} finally {
			shrinking = false;
		}
	}

	// Files chosen again replace the message that asked for them.
	const refused = $derived(!!errors.attachment && !chosen && !shrinking);
	const kind = (a: Attachment) => (a.mediaType === 'application/pdf' ? 'PDF' : 'Photo');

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
	/** The other tasks under their groups, in the schedule's order; tasks without a group last. */
	const otherGroups = $derived.by(() => {
		const known = new Set(groups.map((g) => g.id));
		const sorted = [...others].sort((a, b) => a.task.order - b.task.order);
		return [
			...[...groups]
				.sort((a, b) => a.order - b.order)
				.map((g) => ({ name: g.name, items: sorted.filter((i) => i.task.groupId === g.id) })),
			{
				name: 'Other',
				items: sorted.filter((i) => i.task.groupId === null || !known.has(i.task.groupId))
			}
		].filter((g) => g.items.length);
	});
	// Keep other tasks visible when one of them is ticked.
	// svelte-ignore state_referenced_locally
	const othersOpen = others.some((i) => ticked.includes(i.task.id)) || due.length === 0;

	const shopping = $derived(shoppingList({ parts, tools }, selected));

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
	enctype="multipart/form-data"
	class="stack"
	data-saved={savedLabel}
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
		<legend class="label">Work done&nbsp;· {selected.length} ticked</legend>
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
				<summary>{due.length ? 'Other tasks' : 'Tasks'}&nbsp;· {others.length}</summary>
				{#each otherGroups as g (g.name)}
					{#if groups.length}<h3 class="label group">{g.name}</h3>{/if}
					<ul class="tasks">
						{#each g.items as item (item.task.id)}{@render taskRow(item)}{/each}
					</ul>
				{/each}
			</details>
		{/if}
		<ShoppingList list={shopping} {currency} />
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

	<fieldset class="files">
		<legend class="label">
			Receipts and photos{attachments.length ? `\u00a0· ${attachments.length}` : ''}
		</legend>
		{#if attachments.length}
			<ul class="attached">
				{#each attachments as a (a.id)}
					<li>
						<a
							class="file-link"
							href={resolve('/v/[slug]/attachments/[id]', { slug, id: a.id })}
							target="_blank"
							rel="noopener"
						>
							<span class="file-name">{a.name}</span>
							<span class="muted small">{kind(a)}&nbsp;· {formatBytes(a.bytes)}</span>
						</a>
						<label class="remove-file">
							<input
								type="checkbox"
								name="removeAttachment"
								value={a.id}
								checked={removing.includes(a.id)}
							/>
							Remove
						</label>
					</li>
				{/each}
			</ul>
		{/if}
		<label class="add-label" for="attachment-files">
			{attachments.length ? 'Add more' : 'Add receipts, invoices or photos'}
		</label>
		<input
			id="attachment-files"
			type="file"
			name="attachment"
			multiple
			data-max-bytes={MAX_ATTACHMENT_BYTES}
			accept="image/jpeg,image/png,image/webp,application/pdf"
			onchange={choose}
			aria-invalid={refused ? true : undefined}
			aria-describedby="attachment-hint"
		/>
		<p id="attachment-hint" class="message small" class:error={refused}>
			{shrinking
				? 'Making the photos smaller…'
				: chosen ||
					errors.attachment ||
					'Photos or PDFs, 15 MB each. Photos are made smaller before they’re sent. They travel with the vehicle’s Wrenchlog file.'}
		</p>
	</fieldset>

	<FormMessage error={Object.keys(errors).length ? 'Check the highlighted fields' : null} />

	<Button type="submit" variant="primary" block>
		{submitLabel}{selected.length
			? `\u00a0· updates ${selected.length} task${selected.length === 1 ? '' : 's'}`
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

	.files {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	.attached {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.attached li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		border-bottom: 1px solid var(--line);
	}

	.file-link {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		min-height: 48px;
		color: inherit;
		text-decoration: none;
	}

	.file-name {
		color: var(--accent-text);
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.remove-file {
		flex: none;
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 48px;
		font-size: var(--text-sm);
		cursor: pointer;
	}

	.remove-file input {
		width: 22px;
		height: 22px;
		accent-color: var(--accent);
	}

	.add-label {
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.message {
		color: var(--muted);
		margin: 0;
	}

	.message.error {
		color: var(--overdue-ink);
		margin: 0;
	}

	.group {
		margin-top: var(--space-3);
	}
</style>
