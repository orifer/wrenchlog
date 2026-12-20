<script lang="ts">
	import type { HTMLSelectAttributes } from 'svelte/elements';

	type Option = { value: string; label: string };

	type Props = {
		label: string;
		options: Option[];
		hint?: string;
		error?: string;
		value?: string;
	} & Omit<HTMLSelectAttributes, 'value'>;

	let { label, options, hint, error, value = $bindable(), id, ...rest }: Props = $props();

	const uid = $props.id();
	const selectId = $derived(id ?? `select-${uid}`);
	const hintId = $derived(`${selectId}-hint`);
</script>

<div class="field" class:invalid={!!error}>
	<label for={selectId}>{label}</label>
	<select
		id={selectId}
		bind:value
		aria-invalid={error ? true : undefined}
		aria-describedby={hint || error ? hintId : undefined}
		{...rest}
	>
		{#each options as option (option.value)}
			<option value={option.value}>{option.label}</option>
		{/each}
	</select>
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

	select {
		min-height: var(--touch);
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1.5px solid var(--field-line);
		font-size: var(--text-md);
	}

	select:focus-visible {
		outline: none;
		border-color: var(--focus);
	}

	.message {
		font-size: var(--text-sm);
		color: var(--muted);
	}

	.invalid select {
		border-color: var(--overdue-marker);
	}

	.error {
		color: var(--overdue-ink);
	}
</style>
