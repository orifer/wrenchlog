<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	type Props = {
		label: string;
		hint?: string;
		error?: string;
		value?: string;
	} & Omit<HTMLTextareaAttributes, 'value'>;

	let { label, hint, error, value = $bindable(), id, rows = 3, ...rest }: Props = $props();

	const uid = $props.id();
	const areaId = $derived(id ?? `area-${uid}`);
	const hintId = $derived(`${areaId}-hint`);
</script>

<div class="field" class:invalid={!!error}>
	<label for={areaId}>{label}</label>
	<textarea
		id={areaId}
		bind:value
		{rows}
		aria-invalid={error ? true : undefined}
		aria-describedby={hint || error ? hintId : undefined}
		{...rest}></textarea>
	{#if error}
		<p id={hintId} class="message error">{error}</p>
	{:else if hint}
		<p id={hintId} class="message">{hint}</p>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	label {
		font-size: var(--text-sm);
		font-weight: 600;
	}

	textarea {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1.5px solid var(--field-line);
		font-size: var(--text-md);
		resize: vertical;
	}

	textarea:focus-visible {
		outline: none;
		border-color: var(--focus);
	}

	.message {
		font-size: var(--text-sm);
		color: var(--muted);
	}

	.invalid textarea {
		border-color: var(--overdue-marker);
	}

	.error {
		color: var(--overdue-ink);
	}
</style>
